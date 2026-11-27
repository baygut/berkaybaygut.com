// Three.js scene for the painted statue. Loaded lazily by StatueStage, never on first paint.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DROP_STRIDE, GRAVITY, MAX_DROPS, type FromWorker, type ToWorker } from './protocol';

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
  camera.position.set(0.75, 1.0, 3.3);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.62, 0);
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

  // Falling paint, one instance per drop.
  const dropMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }),
    MAX_DROPS
  );
  dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropMesh.frustumCulled = false;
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
        '#include <common>\nattribute vec4 paint;\nvarying vec4 vPaint;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPaint = paint;\ntransformed += normal * min(paint.w, 0.045) * 0.9;'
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
  let paintAttr: THREE.BufferAttribute | undefined;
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
      paintAttr = new THREE.BufferAttribute(new Float32Array((msg.positions.length / 3) * 4), 4);
      paintAttr.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('paint', paintAttr);
      const statue = new THREE.Mesh(geometry, material);
      statue.castShadow = true;
      statue.receiveShadow = true;
      scene.add(statue);
      return;
    }
    if (!paintAttr) return;
    // Swap in the new buffers and hand the old ones back to the worker.
    const oldPaint = paintAttr.array as Float32Array;
    paintAttr.array = msg.paint;
    paintAttr.needsUpdate = true;
    const oldDrops = drops;
    drops = msg.drops;
    dropCount = msg.dropCount;
    dropsAt = performance.now();
    send(
      { type: 'return', paint: oldPaint, drops: oldDrops },
      oldDrops ? [oldPaint.buffer, oldDrops.buffer] : [oldPaint.buffer]
    );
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
  const color = new THREE.Color();

  function drawDrops() {
    if (!drops) return;
    // The worker ticks at 30 Hz. Extrapolate along each drop's fall for smooth 60 fps motion.
    const dt = running ? Math.min((performance.now() - dropsAt) / 1000, 0.05) : 0;
    for (let d = 0; d < dropCount; d++) {
      const b = d * DROP_STRIDE;
      const vy = drops[b + 3] + GRAVITY * dt;
      p.set(drops[b], drops[b + 1] + drops[b + 3] * dt + 0.5 * GRAVITY * dt * dt, drops[b + 2]);
      const r = 0.01 + Math.cbrt(drops[b + 7]) * 0.075;
      scale.set(r, r * (1 + Math.min(Math.abs(vy), 5) * 3.2), r);
      m.compose(p, q, scale);
      dropMesh.setMatrixAt(d, m);
      color.setRGB(
        Math.exp(drops[b + 4]),
        Math.exp(drops[b + 5]),
        Math.exp(drops[b + 6]),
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
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
