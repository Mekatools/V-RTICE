import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.min.js';

const EXHIBIT_META = [
  {
    readout: 'Exhibit I · Cobalt Studio Light',
    accentColor: 0x1b3bf5,
    baseScale: 1
  },
  {
    readout: 'Exhibit II · Kinetic Topology',
    accentColor: 0x3b5bff,
    baseScale: 1
  },
  {
    readout: 'Exhibit III · Architectural Monolith',
    accentColor: 0xf29f05,
    baseScale: 1
  },
  {
    readout: 'Exhibit IV · Molten Solar Alignment',
    accentColor: 0xf29f05,
    baseScale: 1
  }
];

export function createPrismStage({ canvas, onExhibitChange }) {
  if (!canvas) return null;

  const viewport = canvas.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0.15, 5.4);

  // Studio architectural lighting
  const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xb8afa2, 1.65);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff7ea, 2.3);
  keyLight.position.set(3.2, 4.2, 4.5);
  scene.add(keyLight);

  const accentLight = new THREE.PointLight(0x1b3bf5, 9, 14, 1.4);
  accentLight.position.set(-2.6, -1.2, 2.8);
  scene.add(accentLight);

  const rimLight = new THREE.PointLight(0xf29f05, 5.5, 14, 1.5);
  rimLight.position.set(2.8, 1.8, -1.8);
  scene.add(rimLight);

  // Shared tactile materials
  const travertineMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf6f3ee,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18
  });

  const cobaltMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x1b3bf5,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.85
  });

  const amberMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf29f05,
    roughness: 0.26,
    metalness: 0.45,
    clearcoat: 0.8
  });

  const obsidianMaterial = new THREE.MeshStandardMaterial({
    color: 0x1a1918,
    roughness: 0.38,
    metalness: 0.55
  });

  const wireMaterial = new THREE.MeshBasicMaterial({
    color: 0x141413,
    wireframe: true,
    transparent: true,
    opacity: 0.22
  });

  // Master sculpture pivot
  const sculpturePivot = new THREE.Group();
  scene.add(sculpturePivot);

  // Exhibit 0: Refraction Octahedron
  const exhibit0 = new THREE.Group();
  const outerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.18, 0), travertineMaterial);
  const crystalCage = new THREE.Mesh(new THREE.OctahedronGeometry(1.22, 0), wireMaterial);
  const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), cobaltMaterial);
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.018, 16, 120), amberMaterial);
  orbitRing.rotation.x = Math.PI * 0.38;
  exhibit0.add(outerCrystal, crystalCage, innerCore, orbitRing);

  // Exhibit 1: Kinetic Torus Knot
  const exhibit1 = new THREE.Group();
  const knotMesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.84, 0.25, 160, 28, 2, 3),
    travertineMaterial
  );
  const knotHalo = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.014, 12, 96), cobaltMaterial);
  knotHalo.rotation.y = Math.PI * 0.25;
  exhibit1.add(knotMesh, knotHalo);

  // Exhibit 2: Faceted Monolith Cluster
  const exhibit2 = new THREE.Group();
  const pillarA = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.35, 0.68), travertineMaterial);
  const pillarB = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.75, 0.48), obsidianMaterial);
  pillarB.position.set(0.66, -0.18, 0.24);
  pillarB.rotation.z = -0.18;
  const pillarC = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.36), cobaltMaterial);
  pillarC.position.set(-0.64, 0.26, -0.22);
  pillarC.rotation.z = 0.22;
  exhibit2.add(pillarA, pillarB, pillarC);

  // Exhibit 3: Solar Alignment Plates
  const exhibit3 = new THREE.Group();
  const plates = [];
  const plateMaterials = [travertineMaterial, amberMaterial, cobaltMaterial, travertineMaterial];
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.09, 1.18),
      plateMaterials[i]
    );
    plate.position.y = (i - 1.5) * 0.42;
    plate.rotation.y = (i - 1.5) * 0.24;
    plates.push(plate);
    exhibit3.add(plate);
  }

  const exhibits = [exhibit0, exhibit1, exhibit2, exhibit3];
  exhibits.forEach((group, index) => {
    group.visible = index === 0;
    group.scale.setScalar(index === 0 ? 1 : 0.001);
    sculpturePivot.add(group);
  });

  // Interaction & animation state
  let activeExhibit = 0;
  let targetAccent = new THREE.Color(EXHIBIT_META[0].accentColor);
  const amberFinaleColor = new THREE.Color(0xf29f05);

  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let rotVelX = 0;
  let rotVelY = 0.0032;
  let hoverX = 0;
  let hoverY = 0;
  let scrollProgress = 0;

  let isRunning = false;
  let isStageVisible = true;
  let rafId = null;

  function resize() {
    if (!viewport) return;
    const width = viewport.clientWidth || 400;
    const height = viewport.clientHeight || 400;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderFrame(performance.now() * 0.001, true);
  }

  const resizeObserver = new ResizeObserver(resize);
  if (viewport) resizeObserver.observe(viewport);

  // Pointer drag & studio light tracking
  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      hoverY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    }

    if (!isDragging) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    rotVelY = dx * 0.009;
    rotVelX = dy * 0.009;
    sculpturePivot.rotation.y += rotVelY;
    sculpturePivot.rotation.x += rotVelX;

    if (reducedMotion) {
      renderFrame(performance.now() * 0.001, true);
    }
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {
      // Ignore if pointer already released
    }
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function setExhibit(index) {
    const clamped = Math.max(0, Math.min(exhibits.length - 1, index));
    activeExhibit = clamped;
    const meta = EXHIBIT_META[clamped];
    targetAccent.setHex(meta.accentColor);

    exhibits.forEach((group, idx) => {
      if (idx === clamped) group.visible = true;
    });

    if (onExhibitChange) {
      onExhibitChange(clamped, meta.readout);
    }

    if (reducedMotion) {
      exhibits.forEach((group, idx) => {
        group.visible = idx === clamped;
        group.scale.setScalar(idx === clamped ? 1 : 0.001);
      });
      renderFrame(performance.now() * 0.001, true);
    }
  }

  function setScrollProgress(progress) {
    scrollProgress = Math.max(0, Math.min(1, progress));
  }

  function renderFrame(timeSec, forceStatic = false) {
    // Smooth scale transition between exhibits
    exhibits.forEach((group, idx) => {
      const targetScale = idx === activeExhibit ? 1 : 0.001;
      const nextScale = THREE.MathUtils.lerp(group.scale.x, targetScale, forceStatic ? 1 : 0.11);
      group.scale.setScalar(nextScale);
      if (idx !== activeExhibit && nextScale < 0.02) {
        group.visible = false;
      }
    });

    // Living internal micro-choreography
    if (!forceStatic) {
      if (!isDragging) {
        sculpturePivot.rotation.y += rotVelY;
        sculpturePivot.rotation.x += rotVelX;
        rotVelY = THREE.MathUtils.lerp(rotVelY, 0.0036, 0.04);
        rotVelX = THREE.MathUtils.lerp(rotVelX, 0, 0.06);
      }

      // Gentle breathing bob
      sculpturePivot.position.y = Math.sin(timeSec * 1.25) * 0.08;

      // Exhibit-specific kinetic details
      orbitRing.rotation.z = timeSec * 0.45;
      innerCore.rotation.y = -timeSec * 0.8;
      knotHalo.rotation.z = -timeSec * 0.35;
      plates.forEach((plate, i) => {
        const wave = Math.sin(timeSec * 1.4 + i * 0.7) * 0.12;
        plate.rotation.y = (i - 1.5) * (0.24 - scrollProgress * 0.18) + wave;
      });
    }

    // Track pointer with studio accent light + blend into warm molten amber at finale
    const lightGoalX = THREE.MathUtils.lerp(-2.6, hoverX * 2.8, 0.45);
    const lightGoalY = THREE.MathUtils.lerp(-1.0, hoverY * 2.4, 0.45);
    accentLight.position.x = THREE.MathUtils.lerp(accentLight.position.x, lightGoalX, 0.07);
    accentLight.position.y = THREE.MathUtils.lerp(accentLight.position.y, lightGoalY, 0.07);

    const finaleBlend = THREE.MathUtils.smoothstep(scrollProgress, 0.68, 0.96);
    accentLight.color.copy(targetAccent).lerp(amberFinaleColor, finaleBlend);

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!isRunning) return;
    renderFrame(now * 0.001, false);
    rafId = requestAnimationFrame(loop);
  }

  function updateRunState() {
    const shouldRun = !reducedMotion && isStageVisible && !document.hidden;
    if (shouldRun && !isRunning) {
      isRunning = true;
      rafId = requestAnimationFrame(loop);
    } else if (!shouldRun && isRunning) {
      isRunning = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // Pause GPU loop automatically when stage scrolls out of view or tab is hidden
  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      isStageVisible = entries[0]?.isIntersecting ?? true;
      updateRunState();
    },
    { threshold: 0.05 }
  );
  visibilityObserver.observe(viewport || canvas);

  document.addEventListener('visibilitychange', updateRunState);

  resize();
  updateRunState();
  if (reducedMotion) {
    renderFrame(0, true);
  }

  return {
    setExhibit,
    setScrollProgress
  };
}
