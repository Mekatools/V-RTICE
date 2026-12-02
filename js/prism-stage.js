import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.min.js';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWarp;
  uniform float uShockwave;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vDisplacement;

  float harmonicWave(vec3 p, float t) {
    float w1 = sin(p.x * 2.4 + t * 1.15) * cos(p.y * 2.1 - t * 0.9);
    float w2 = sin(p.z * 2.8 - t * 1.35) * cos(p.x * 1.9 + t * 0.75);
    float w3 = sin((p.x + p.y + p.z) * 1.7 + t * 0.85);
    return (w1 + w2 * 0.7 + w3 * 0.45) * 0.14;
  }

  void main() {
    vec3 pos = position;
    float wave = harmonicWave(pos, uTime) * uWarp;
    float pulse = sin(length(pos) * 5.0 - uTime * 7.0) * 0.12 * uShockwave;
    float disp = wave + pulse;

    pos += normal * disp;
    vDisplacement = disp;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpectrum;
  uniform float uShockwave;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vDisplacement;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.25);

    // Chromatic thin-film interference shift across user palette
    float film = fract(ndotv * 1.15 + vDisplacement * 2.8 + uSpectrum + uTime * 0.04);
    vec3 spectral = mix(uColorA, uColorB, smoothstep(0.0, 0.55, film));
    spectral = mix(spectral, uColorC, smoothstep(0.5, 1.0, film));

    // Deep sapphire #102E4A core blending into luminous rim
    vec3 abyssBase = vec3(0.063, 0.180, 0.290);
    vec3 core = mix(abyssBase, uColorA * 0.58, ndotv);
    vec3 lightDir = normalize(vec3(0.6, 0.8, 0.7));
    float spec = pow(max(dot(reflect(-lightDir, N), V), 0.0), 26.0);

    vec3 finalColor = core + spectral * (fresnel * 1.45 + 0.22) + vec3(0.95, 0.98, 1.0) * spec * 0.75;
    finalColor += uColorC * uShockwave * 0.45;

    gl_FragColor = vec4(finalColor, 0.94);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aScale;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float angle = uTime * 0.12 * aScale;
    float c = cos(angle);
    float s = sin(angle);
    p.xz = mat2(c, -s, s, c) * p.xz;
    p.y += sin(uTime * 0.7 + position.x * 2.0) * 0.15;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (22.0 * aScale) / max(1.0, -mvPos.z);
    vAlpha = 0.28 + 0.55 * abs(sin(uTime * 0.8 + aScale * 6.0));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  uniform vec3 uParticleColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float glow = smoothstep(0.5, 0.05, dist);
    gl_FragColor = vec4(uParticleColor, glow * vAlpha);
  }
`;

// Exact user palette: #A682FF, #715AFF, #5887FF, #55C1FF, #102E4A
const PALETTE_STOPS = [
  { a: 0xa682ff, b: 0x715aff, c: 0x55c1ff },
  { a: 0x715aff, b: 0x5887ff, c: 0xa682ff },
  { a: 0x5887ff, b: 0x55c1ff, c: 0x715aff },
  { a: 0x55c1ff, b: 0xa682ff, c: 0x5887ff }
];

export function createPrismStage({ canvas }) {
  if (!canvas) return null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 0, 5.2);

  // Sculptural liquid-crystal core
  const crystalGroup = new THREE.Group();
  scene.add(crystalGroup);

  const uniforms = {
    uTime: { value: 0 },
    uWarp: { value: 1.0 },
    uShockwave: { value: 0.0 },
    uSpectrum: { value: 0.18 },
    uColorA: { value: new THREE.Color(PALETTE_STOPS[0].a) },
    uColorB: { value: new THREE.Color(PALETTE_STOPS[0].b) },
    uColorC: { value: new THREE.Color(PALETTE_STOPS[0].c) }
  };

  const crystalGeo = new THREE.IcosahedronGeometry(1.52, 48);
  const crystalMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true
  });
  const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
  crystalGroup.add(crystalMesh);

  // Subtle geometric wireframe halo in luminous lavender
  const haloGeo = new THREE.IcosahedronGeometry(2.05, 1);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xa682ff,
    wireframe: true,
    transparent: true,
    opacity: 0.12
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  crystalGroup.add(haloMesh);

  // Orbiting photon constellation
  const count = 360;
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 2.4 + Math.random() * 4.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
    scales[i] = 0.5 + Math.random() * 1.4;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

  const particleUniforms = {
    uTime: uniforms.uTime,
    uParticleColor: { value: new THREE.Color(0x55c1ff) }
  };

  const particleMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  let spectrumT = 0.18;
  let scrollProgress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let velX = 0;
  let velY = 0.0025;

  const targetColorA = new THREE.Color(PALETTE_STOPS[0].a);
  const targetColorB = new THREE.Color(PALETTE_STOPS[0].b);
  const targetColorC = new THREE.Color(PALETTE_STOPS[0].c);

  let rafId = null;
  let running = false;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (reducedMotion) renderOnce(0);
  }

  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', (e) => {
    pointerX = (e.clientX / window.innerWidth) * 2 - 1;
    pointerY = -((e.clientY / window.innerHeight) * 2 - 1);

    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;
    velY = dx * 0.0065;
    velX = dy * 0.0065;
    crystalGroup.rotation.y += velY;
    crystalGroup.rotation.x += velX;
    if (reducedMotion) renderOnce(performance.now() * 0.001);
  });

  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  function updatePaletteFromSpectrum(t) {
    const scaled = Math.max(0, Math.min(1, t)) * (PALETTE_STOPS.length - 1);
    const idx = Math.floor(scaled);
    const nextIdx = Math.min(PALETTE_STOPS.length - 1, idx + 1);
    const frac = scaled - idx;

    const s0 = PALETTE_STOPS[idx];
    const s1 = PALETTE_STOPS[nextIdx];

    targetColorA.setHex(s0.a).lerp(new THREE.Color(s1.a), frac);
    targetColorB.setHex(s0.b).lerp(new THREE.Color(s1.b), frac);
    targetColorC.setHex(s0.c).lerp(new THREE.Color(s1.c), frac);
  }

  function setSpectrum(t) {
    spectrumT = Math.max(0, Math.min(1, t));
    uniforms.uSpectrum.value = spectrumT;
    updatePaletteFromSpectrum(spectrumT);
    if (reducedMotion) renderOnce(performance.now() * 0.001);
  }

  function setWarp(w) {
    uniforms.uWarp.value = w;
    if (reducedMotion) renderOnce(performance.now() * 0.001);
  }

  function setScrollProgress(p) {
    scrollProgress = Math.max(0, Math.min(1, p));
  }

  function triggerShockwave(strength = 1.0) {
    uniforms.uShockwave.value = Math.min(1.6, strength);
  }

  function renderOnce(timeSec) {
    uniforms.uTime.value = timeSec;
    uniforms.uShockwave.value *= 0.93;

    uniforms.uColorA.value.lerp(targetColorA, 0.08);
    uniforms.uColorB.value.lerp(targetColorB, 0.08);
    uniforms.uColorC.value.lerp(targetColorC, 0.08);
    particleUniforms.uParticleColor.value.copy(uniforms.uColorC.value);

    if (!isDragging && !reducedMotion) {
      crystalGroup.rotation.y += velY;
      crystalGroup.rotation.x += velX;
      velY = THREE.MathUtils.lerp(velY, 0.0022, 0.03);
      velX = THREE.MathUtils.lerp(velX, 0, 0.05);
    }

    const camZ = THREE.MathUtils.lerp(5.2, 2.55, Math.sin(scrollProgress * Math.PI * 0.82));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, camZ, 0.07);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointerX * 0.38, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, pointerY * 0.28, 0.05);
    camera.lookAt(0, 0, 0);

    haloMesh.rotation.y = -timeSec * 0.12;
    haloMesh.rotation.x = timeSec * 0.08;

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!running) return;
    renderOnce(now * 0.001);
    rafId = requestAnimationFrame(loop);
  }

  function syncRunState() {
    const shouldRun = !reducedMotion && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      rafId = requestAnimationFrame(loop);
    } else if (!shouldRun && running) {
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  document.addEventListener('visibilitychange', syncRunState);

  updatePaletteFromSpectrum(spectrumT);
  resize();
  syncRunState();
  if (reducedMotion) renderOnce(0);

  return {
    setSpectrum,
    setWarp,
    setScrollProgress,
    triggerShockwave
  };
}
