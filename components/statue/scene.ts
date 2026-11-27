// Three.js scene for the painted statue. Loaded lazily by StatueStage, never on first paint.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DROP_STRIDE,
  GRAVITY,
  KIND_GLOB,
  MAX_DROPS,
  PAINT_STRIDE,
  PIGMENTS,
  type FromWorker,
  type ToWorker,
} from './protocol';
import { ScreenSplats } from './screenSplats';

export type StatueScene = {
  setRunning: (running: boolean) => void;
  dispose: () => void;
};

type Options = {
  modelUrl: string;
  /** 2D canvas laid over the scene, for paint that hits the "glass". */
  overlay: HTMLCanvasElement;
  onReady: () => void;
  onError: (e: unknown) => void;
};

const SCREEN_GLOB_EVERY = [5, 10] as const; // seconds between globs thrown at the viewer

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

export function createStatueScene(
  canvas: HTMLCanvasElement,
  { modelUrl, overlay, onReady, onError }: Options
): StatueScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0E0E0E');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  camera.position.set(0.62, 0.95, 2.85);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.6, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false; // keep page scroll working over the canvas
  controls.minPolarAngle = 0.7;
  controls.maxPolarAngle = 1.75;

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.5, 3, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 2, bottom: -1 });
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2b0, 1.2);
  rim.position.set(-2, 1.5, -2);
  scene.add(rim);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.5, 1.0),
    new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.6 })
  );
  plinth.position.y = -0.25;
  plinth.receiveShadow = true;
  scene.add(plinth);

  // Globs, splashes and drips, one instance each.
  const dropGeo = new THREE.SphereGeometry(1, 16, 12);
  const dropMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, MAX_DROPS + 8);
  dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropMesh.frustumCulled = false;
  dropMesh.castShadow = true;
  dropMesh.count = 0;
  scene.add(dropMesh);

  // Statue material: grey metal under glossy paint. Paint thickness also displaces the surface.
  const material = new THREE.MeshPhysicalMaterial({
    color: '#6f6f6f',
    metalness: 0.6,
    roughness: 0.38,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 paint;\nattribute vec3 paintGrad;\nvarying vec4 vPaint;'
      )
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal - paintGrad);'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPaint = paint;\ntransformed += normal * paint.w * 0.9;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec4 vPaint;\nfloat paintCover() { return smoothstep(0.0007, 0.0013, vPaint.w); }'
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, pow(exp(vPaint.xyz), vec3(2.2)), paintCover());'
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, paintCover());'
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, paintCover());'
      );
  };

  const splats = new ScreenSplats(overlay);

  const worker = new Worker(new URL('./paint.worker.ts', import.meta.url), { type: 'module' });
  const send = (msg: ToWorker, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);

  let geometry: THREE.BufferGeometry | undefined;
  let paintBuf: THREE.InterleavedBuffer | undefined;
  let drops: Float32Array | undefined;
  let dropCount = 0;
  let dropsAt = 0;
  let running = false;
  let visible = true;
  let disposed = false;
  let readyFired = false;

  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const msg = e.data;
    if (msg.type === 'geometry') {
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(msg.positions, 3));
      geometry.setIndex(new THREE.BufferAttribute(msg.index, 1));
      geometry.computeVertexNormals();
      paintBuf = new THREE.InterleavedBuffer(
        new Float32Array((msg.positions.length / 3) * PAINT_STRIDE),
        PAINT_STRIDE
      );
      paintBuf.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('paint', new THREE.InterleavedBufferAttribute(paintBuf, 4, 0));
      geometry.setAttribute('paintGrad', new THREE.InterleavedBufferAttribute(paintBuf, 3, 4));
      const statue = new THREE.Mesh(geometry, material);
      statue.castShadow = true;
      statue.receiveShadow = true;
      scene.add(statue);
      return;
    }
    if (!paintBuf) return;
    // Swap in the new buffers and hand the old ones back to the worker.
    const oldPaint = paintBuf.array as Float32Array;
    paintBuf.array = msg.paint;
    paintBuf.needsUpdate = true;
    const oldDrops = drops;
    drops = msg.drops;
    dropCount = msg.dropCount;
    dropsAt = performance.now();
    const back: Transferable[] = [oldPaint.buffer];
    if (oldDrops) back.push(oldDrops.buffer);
    send({ type: 'return', paint: oldPaint, drops: oldDrops }, back);
    if (!readyFired) {
      readyFired = true;
      render();
      onReady();
    }
  };

  new GLTFLoader().load(
    modelUrl,
    (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      let src: THREE.BufferGeometry | undefined;
      gltf.scene.traverse((o) => {
        if (!src && (o as THREE.Mesh).isMesh) {
          const mesh = o as THREE.Mesh;
          src = mesh.geometry.clone();
          src.applyMatrix4(mesh.matrixWorld);
        }
      });
      if (!src) return onError(new Error('No mesh in model'));
      for (const name of Object.keys(src.attributes))
        if (name !== 'position') src.deleteAttribute(name);
      const merged = mergeVertices(src, 1e-5);
      merged.computeBoundingBox();
      const bb = merged.boundingBox;
      if (!bb || !merged.index) return onError(new Error('Model has no indexed geometry'));
      const s = 1 / (bb.max.y - bb.min.y);
      merged.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      merged.scale(s, s, s);
      const positions = new Float32Array(merged.attributes.position.array);
      const index = new Uint32Array(merged.index.array);
      send({ type: 'init', positions, index, warmSeconds: 25 }, [positions.buffer, index.buffer]);
    },
    undefined,
    onError
  );

  // Every so often a glob flies at the viewer and splats on the "glass".
  type ScreenGlob = {
    p: THREE.Vector3;
    v: THREE.Vector3;
    pigment: number;
    r: number;
    seed: number;
  };
  const screenGlobs: ScreenGlob[] = [];
  let nextScreenGlob = randomBetween(2, 4);
  const toCam = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();

  // The "glass" is a plane just in front of the camera. Globs are aimed at it and splat where they cross it.
  const GLASS = 0.5;
  const camFwd = new THREE.Vector3();
  const glassHit = new THREE.Vector3();

  function throwAtViewer() {
    const side = Math.random() < 0.5 ? -1 : 1;
    const from = new THREE.Vector3(
      side * randomBetween(1.3, 1.7),
      randomBetween(0.7, 1.3),
      randomBetween(0.4, 1.2)
    );
    camera.getWorldDirection(camFwd);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * GLASS;
    const halfW = halfH * camera.aspect;
    const target = camera.position
      .clone()
      .addScaledVector(camFwd, GLASS * 0.9)
      .addScaledVector(camRight, randomBetween(-0.6, 0.6) * halfW)
      .addScaledVector(camUp, randomBetween(-0.5, 0.6) * halfH);
    const T = 0.6;
    const v = target.clone().sub(from).divideScalar(T);
    v.y -= 0.5 * GRAVITY * T;
    screenGlobs.push({
      p: from,
      v,
      pigment: Math.floor(Math.random() * PIGMENTS.length),
      r: randomBetween(0.035, 0.05),
      seed: Math.random(),
    });
  }

  function updateScreenGlobs(dt: number) {
    nextScreenGlob -= dt;
    if (nextScreenGlob <= 0) {
      throwAtViewer();
      nextScreenGlob = randomBetween(SCREEN_GLOB_EVERY[0], SCREEN_GLOB_EVERY[1]);
    }
    camera.getWorldDirection(camFwd);
    for (let i = screenGlobs.length - 1; i >= 0; i--) {
      const g = screenGlobs[i];
      g.v.y += GRAVITY * dt;
      g.p.addScaledVector(g.v, dt);
      toCam.copy(g.p).sub(camera.position);
      const depth = toCam.dot(camFwd);
      if (depth <= GLASS) {
        // Splat where it crosses the glass, in front of the camera, so the projection is valid.
        glassHit
          .copy(g.p)
          .addScaledVector(camFwd, GLASS - depth)
          .project(camera);
        if (Math.abs(glassHit.x) < 1.2 && Math.abs(glassHit.y) < 1.2) {
          splats.add(
            (glassHit.x * 0.5 + 0.5) * overlay.clientWidth,
            (-glassHit.y * 0.5 + 0.5) * overlay.clientHeight,
            PIGMENTS[g.pigment]
          );
        }
        screenGlobs.splice(i, 1);
      } else if (g.p.y < -1) screenGlobs.splice(i, 1);
    }
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();

  /** Places one instance, stretched along its velocity and optionally wobbling. */
  function place(
    n: number,
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    stretch: number,
    wobble: number
  ) {
    p.set(px, py, pz);
    v.set(vx, vy, vz);
    const speed = v.length();
    if (speed > 1e-4) q.setFromUnitVectors(up, v.multiplyScalar(1 / speed));
    else q.identity();
    const s = 1 + wobble;
    scale.set(r * s, (r * (1 + Math.min(speed, 6) * stretch)) / s, r * s);
    m.compose(p, q, scale);
    dropMesh.setMatrixAt(n, m);
  }

  function draw() {
    const now = performance.now();
    const time = now / 1000;
    // The worker ticks at 30 Hz. Extrapolate each drop's flight for smooth 60 fps motion.
    const dt = running ? Math.min((now - dropsAt) / 1000, 0.05) : 0;
    let n = 0;
    if (drops) {
      for (let d = 0; d < dropCount; d++) {
        const b = d * DROP_STRIDE;
        const vy = drops[b + 4] + GRAVITY * dt;
        const x = drops[b] + drops[b + 3] * dt;
        const y = drops[b + 1] + drops[b + 4] * dt + 0.5 * GRAVITY * dt * dt;
        const z = drops[b + 2] + drops[b + 5] * dt;
        const size = drops[b + 9];
        if (drops[b + 10] === KIND_GLOB) {
          // A thrown glob: big, wobbling as it flies.
          const wob = 0.14 * Math.sin(time * 22 + drops[b + 11] * 40);
          place(n, x, y, z, drops[b + 3], vy, drops[b + 5], size * 0.42, 0.07, wob);
        } else {
          // Real proportions: spray is a few millimetres, drips about half a centimetre.
          const r = 0.002 + Math.cbrt(size) * 0.045;
          // A fed drip falls as a trickle; small spray stays round.
          const stretch = 0.08 + 1.6 * Math.min(1, size / 0.02);
          place(n, x, y, z, drops[b + 3], vy, drops[b + 5], r * 0.9, stretch, 0);
        }
        color.setRGB(
          Math.exp(drops[b + 6]),
          Math.exp(drops[b + 7]),
          Math.exp(drops[b + 8]),
          THREE.SRGBColorSpace
        );
        dropMesh.setColorAt(n, color);
        n++;
      }
    }
    for (const g of screenGlobs) {
      const wob = 0.14 * Math.sin(time * 22 + g.seed * 40);
      place(n, g.p.x, g.p.y, g.p.z, g.v.x, g.v.y, g.v.z, g.r, 0.06, wob);
      const [r, gr, b] = PIGMENTS[g.pigment];
      color.setRGB(r, gr, b, THREE.SRGBColorSpace);
      dropMesh.setColorAt(n, color);
      n++;
    }
    dropMesh.count = n;
    dropMesh.instanceMatrix.needsUpdate = true;
    if (dropMesh.instanceColor) dropMesh.instanceColor.needsUpdate = true;
  }

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    splats.resize();
    camera.aspect = w / h;
    // Keep the whole bust in frame on tall, narrow stages.
    camera.fov = camera.aspect < 0.7 ? 40 : camera.aspect < 1 ? 34 : 30;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => {
    resize();
    render();
  });
  ro.observe(canvas);
  resize();

  function render() {
    draw();
    renderer.render(scene, camera);
  }

  let last = performance.now();
  // Render continuously only while running and on screen. When paused, render on demand.
  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    controls.update();
    updateScreenGlobs(dt);
    splats.update(dt);
    render();
  }
  function syncLoop() {
    last = performance.now();
    renderer.setAnimationLoop(running && visible && !disposed ? tick : null);
  }
  controls.addEventListener('change', () => {
    if (!running) render();
  });

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    send({ type: 'run', running: running && visible && !document.hidden });
    syncLoop();
  });
  io.observe(canvas);
  const onVisibility = () => send({ type: 'run', running: running && visible && !document.hidden });
  document.addEventListener('visibilitychange', onVisibility);

  return {
    setRunning(next) {
      running = next;
      send({ type: 'run', running: running && visible && !document.hidden });
      syncLoop();
    },
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      worker.terminate();
      controls.dispose();
      splats.clear();
      geometry?.dispose();
      material.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
