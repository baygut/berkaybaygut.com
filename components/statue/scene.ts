// Three.js scene for the painted statue. Loaded lazily by StatueStage, never on first paint.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DROP_STRIDE,
  GRAVITY,
  MAX_DROPS,
  PAINT_STRIDE,
  PIGMENTS,
  STREAM_COUNT,
  STREAM_POINTS,
  STREAM_STRIDE,
  type FromWorker,
  type ToWorker,
} from './protocol';

const RADIAL = 16;

export type StatueScene = {
  setRunning: (running: boolean) => void;
  dispose: () => void;
};

type Options = { modelUrl: string; onReady: () => void; onError: (e: unknown) => void };

export function createStatueScene(
  canvas: HTMLCanvasElement,
  { modelUrl, onReady, onError }: Options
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

  // Splashes and drips, one instance per drop.
  const dropMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshPhysicalMaterial({ roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 }),
    MAX_DROPS
  );
  dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropMesh.frustumCulled = false;
  dropMesh.count = 0;
  scene.add(dropMesh);

  // The pour: one continuous tube per colour, rebuilt every frame from the worker's stream curve.
  const tubeIndex: number[] = [];
  for (let i = 0; i < STREAM_POINTS - 1; i++)
    for (let r = 0; r < RADIAL; r++) {
      const a = i * RADIAL + r,
        b = i * RADIAL + ((r + 1) % RADIAL),
        c = a + RADIAL,
        d = b + RADIAL;
      tubeIndex.push(a, b, c, b, d, c);
    }
  const tubes = PIGMENTS.map(([r, g, b]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(STREAM_POINTS * RADIAL * 3), 3)
    );
    geo.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(STREAM_POINTS * RADIAL * 3), 3)
    );
    geo.setIndex(tubeIndex);
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace),
      roughness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.visible = false;
    // A bulge where the stream lands, like paint piling up at the impact.
    const pool = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mat);
    pool.castShadow = true;
    pool.visible = false;
    scene.add(mesh, pool);
    return { geo, mat, mesh, pool };
  });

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

  const worker = new Worker(new URL('./paint.worker.ts', import.meta.url), { type: 'module' });
  const send = (msg: ToWorker, transfer: Transferable[] = []) => worker.postMessage(msg, transfer);

  let geometry: THREE.BufferGeometry | undefined;
  let paintBuf: THREE.InterleavedBuffer | undefined;
  let drops: Float32Array | undefined;
  let streams: Float32Array | undefined;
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
    const oldStreams = streams;
    drops = msg.drops;
    streams = msg.streams;
    dropCount = msg.dropCount;
    dropsAt = performance.now();
    const back: Transferable[] = [oldPaint.buffer];
    if (oldDrops) back.push(oldDrops.buffer);
    if (oldStreams) back.push(oldStreams.buffer);
    send({ type: 'return', paint: oldPaint, drops: oldDrops, streams: oldStreams }, back);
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
      send({ type: 'init', positions, index, warmSeconds: 14 }, [positions.buffer, index.buffer]);
    },
    undefined,
    onError
  );

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const T = new THREE.Vector3();
  const Nv = new THREE.Vector3();
  const Bv = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);

  function drawStreams() {
    if (!streams) return;
    const time = performance.now() / 1000;
    for (let k = 0; k < STREAM_COUNT; k++) {
      const { geo, mesh, pool } = tubes[k];
      const posArr = geo.attributes.position.array as Float32Array;
      const nArr = geo.attributes.normal.array as Float32Array;
      const base = k * STREAM_POINTS * STREAM_STRIDE;
      for (let i = 0; i < STREAM_POINTS; i++) {
        const b = base + i * STREAM_STRIDE;
        const j = Math.min(i + 1, STREAM_POINTS - 1),
          h = Math.max(i - 1, 0);
        const bj = base + j * STREAM_STRIDE,
          bh = base + h * STREAM_STRIDE;
        T.set(
          streams[bj] - streams[bh],
          streams[bj + 1] - streams[bh + 1],
          streams[bj + 2] - streams[bh + 2]
        );
        if (T.lengthSq() < 1e-12) T.set(0, -1, 0);
        T.normalize();
        Bv.crossVectors(T, X).normalize();
        Nv.crossVectors(Bv, T);
        for (let r = 0; r < RADIAL; r++) {
          const th = (r / RADIAL) * Math.PI * 2;
          // Ripples travelling down the surface keep the stream looking liquid.
          const ripple =
            1 +
            0.09 * Math.sin(i * 0.7 - time * 9 + k * 2 + th * 2) +
            0.05 * Math.sin(i * 1.9 + time * 5 + th);
          const rad = streams[b + 3] * ripple;
          const c = Math.cos(th),
            s = Math.sin(th);
          const nx = c * Nv.x + s * Bv.x,
            ny = c * Nv.y + s * Bv.y,
            nz = c * Nv.z + s * Bv.z;
          const o = (i * RADIAL + r) * 3;
          posArr[o] = streams[b] + nx * rad;
          posArr[o + 1] = streams[b + 1] + ny * rad;
          posArr[o + 2] = streams[b + 2] + nz * rad;
          nArr[o] = nx;
          nArr[o + 1] = ny;
          nArr[o + 2] = nz;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
      mesh.visible = true;
      const end = base + (STREAM_POINTS - 1) * STREAM_STRIDE;
      const r0 = streams[end + 3];
      const landed = streams[end + 1] > 0.02;
      pool.visible = landed;
      if (landed) {
        const wob = 1 + 0.12 * Math.sin(time * 11 + k);
        pool.position.set(streams[end], streams[end + 1], streams[end + 2]);
        pool.scale.set(r0 * 1.9 * wob, r0 * 0.75, (r0 * 1.9) / wob);
      }
    }
  }

  function drawDrops() {
    if (!drops) return;
    // The worker ticks at 30 Hz. Extrapolate each drop's flight for smooth 60 fps motion.
    const dt = running ? Math.min((performance.now() - dropsAt) / 1000, 0.05) : 0;
    for (let d = 0; d < dropCount; d++) {
      const b = d * DROP_STRIDE;
      v.set(drops[b + 3], drops[b + 4] + GRAVITY * dt, drops[b + 5]);
      p.set(
        drops[b] + drops[b + 3] * dt,
        drops[b + 1] + drops[b + 4] * dt + 0.5 * GRAVITY * dt * dt,
        drops[b + 2] + drops[b + 5] * dt
      );
      const speed = v.length();
      // Real proportions: spray is a few millimetres, drips about half a centimetre on a 30 cm bust.
      const r = 0.002 + Math.cbrt(drops[b + 9]) * 0.045;
      // Big drips stretch into a trickle that breaks into drops; fine spray stays round.
      const stretch = 0.25 + 1.4 * Math.min(1, drops[b + 9] / 0.01);
      scale.set(r * 0.85, r * (1 + Math.min(speed, 4) * stretch), r * 0.85);
      if (speed > 1e-4) q.setFromUnitVectors(up, v.multiplyScalar(1 / speed));
      else q.identity();
      m.compose(p, q, scale);
      dropMesh.setMatrixAt(d, m);
      color.setRGB(
        Math.exp(drops[b + 6]),
        Math.exp(drops[b + 7]),
        Math.exp(drops[b + 8]),
        THREE.SRGBColorSpace
      );
      dropMesh.setColorAt(d, color);
    }
    dropMesh.count = dropCount;
    dropMesh.instanceMatrix.needsUpdate = true;
    if (dropMesh.instanceColor) dropMesh.instanceColor.needsUpdate = true;
  }

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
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
    drawStreams();
    drawDrops();
    renderer.render(scene, camera);
  }

  // Render continuously only while the paint runs and the stage is on screen.
  // When paused, render on demand (dragging still works).
  function tick() {
    controls.update();
    render();
  }
  function syncLoop() {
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
      geometry?.dispose();
      material.dispose();
      for (const t of tubes) {
        t.geo.dispose();
        t.mat.dispose();
      }
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
