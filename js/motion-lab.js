import { animate, scroll, inView, stagger } from 'https://cdn.jsdelivr.net/npm/motion@11.11.17/+esm';
import { createPrismStage } from './prism-stage.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// =========================================
// 1. OPTIONAL PROCEDURAL WEB AUDIO HARMONICS
// =========================================
let audioEnabled = false;
let audioCtx = null;
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

function playHarmonicNote(index = 0, intensity = 0.08) {
  if (!audioEnabled) return;
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    const freq = PENTATONIC[Math.abs(index) % PENTATONIC.length];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.005, now + 0.65);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(intensity, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.78);
  } catch (_) {
    // Ignore audio restrictions silently
  }
}

const audioToggleBtn = document.getElementById('btn-audio-toggle');
audioToggleBtn?.addEventListener('click', () => {
  audioEnabled = !audioEnabled;
  audioToggleBtn.setAttribute('aria-pressed', String(audioEnabled));
  const label = audioToggleBtn.querySelector('.audio-label');
  if (label) label.textContent = audioEnabled ? 'Harmonics: On' : 'Harmonics: Off';
  if (audioEnabled) playHarmonicNote(4, 0.1);
});

// =========================================
// 2. THREE.JS DICHROIC SHADER STAGE
// =========================================
let prismStage = null;
try {
  prismStage = createPrismStage({ canvas: document.getElementById('prism-canvas') });
} catch (err) {
  console.warn('WebGL stage unavailable:', err);
}

// =========================================
// 3. MOTION.DEV MASKED KINETIC HEADLINE
// =========================================
function initHeadlineReveal() {
  const headline = document.querySelector('[data-motion-headline]');
  if (!headline || reducedMotion) return;

  const wrapWords = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parts = node.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const clip = document.createElement('span');
          clip.className = 'word-clip';
          const inner = document.createElement('span');
          inner.className = 'word-inner';
          inner.textContent = part;
          clip.appendChild(inner);
          frag.appendChild(clip);
        }
      });
      node.replaceWith(frag);
      return;
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      Array.from(node.childNodes).forEach(wrapWords);
    }
  };

  wrapWords(headline);

  const words = headline.querySelectorAll('.word-inner');
  if (!words.length) return;

  animate(
    words,
    { y: ['115%', '0%'], opacity: [0, 1] },
    { duration: 0.85, delay: stagger(0.08, { start: 0.1 }), ease: [0.22, 1, 0.36, 1] }
  );
}

// =========================================
// 4. CHROMATIC SPECTRUM TUNER INSTRUMENT
// =========================================
function initSpectrumInstrument() {
  const rail = document.getElementById('spectrum-rail');
  const thumb = document.getElementById('spectrum-thumb');
  const readout = document.getElementById('spectrum-readout');
  if (!rail || !thumb) return;

  const states = [
    { label: 'Frequency · Dichroic Indigo', p: '#6D7CFF', s: '#2EE6D6' },
    { label: 'Frequency · Aurora Mint', p: '#2EE6D6', s: '#70FFBA' },
    { label: 'Frequency · Solar Plasma', p: '#FF9F43', s: '#FFE066' },
    { label: 'Frequency · Rose Ultraviolet', p: '#FF4D8D', s: '#845EF7' }
  ];

  let lastStep = -1;

  const applySpectrum = (t, triggerSound = false) => {
    const clamped = Math.max(0, Math.min(1, t));
    thumb.style.left = `${clamped * 100}%`;
    rail.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));

    const step = Math.min(states.length - 1, Math.floor(clamped * states.length));
    const theme = states[step];

    document.documentElement.style.setProperty('--accent-primary', theme.p);
    document.documentElement.style.setProperty('--accent-secondary', theme.s);
    if (readout) readout.textContent = theme.label;

    prismStage?.setSpectrum(clamped);

    if (triggerSound && step !== lastStep) {
      lastStep = step;
      playHarmonicNote(step + 2, 0.08);
    }
  };

  let scrubbing = false;

  const updateFromPointer = (clientX) => {
    const rect = rail.getBoundingClientRect();
    const t = (clientX - rect.left) / Math.max(1, rect.width);
    applySpectrum(t, true);
  };

  rail.addEventListener('pointerdown', (e) => {
    scrubbing = true;
    rail.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX);
  });

  rail.addEventListener('pointermove', (e) => {
    if (scrubbing) updateFromPointer(e.clientX);
  });

  rail.addEventListener('pointerup', () => {
    scrubbing = false;
  });

  rail.addEventListener('keydown', (e) => {
    const current = Number(rail.getAttribute('aria-valuenow') || 18) / 100;
    if (e.key === 'ArrowRight') applySpectrum(current + 0.08, true);
    if (e.key === 'ArrowLeft') applySpectrum(current - 0.08, true);
  });

  applySpectrum(0.18, false);
}

// =========================================
// 5. MOTION.DEV SPRING SYNTHESIZER & SLINGSHOT
// =========================================
function initSpringSynthesizer() {
  const field = document.getElementById('slingshot-field');
  const constellation = document.getElementById('shard-constellation');
  const orb = document.getElementById('slingshot-orb');
  const inputBounce = document.getElementById('input-bounce');
  const inputStiffness = document.getElementById('input-stiffness');
  const inputWarp = document.getElementById('input-warp');
  const valBounce = document.getElementById('val-bounce');
  const valStiffness = document.getElementById('val-stiffness');
  const valWarp = document.getElementById('val-warp');
  const btnCascade = document.getElementById('btn-cascade');

  if (!field || !constellation || !orb) return;

  // Build 12 radial glass blades
  const SHARD_COUNT = 12;
  const shards = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const shard = document.createElement('div');
    shard.className = 'glass-shard';
    const angleDeg = (i / SHARD_COUNT) * 360;
    const rad = (angleDeg * Math.PI) / 180;
    const radius = 128;
    const baseX = Math.cos(rad) * radius - 34;
    const baseY = Math.sin(rad) * radius - 9;

    shard.dataset.baseX = String(baseX);
    shard.dataset.baseY = String(baseY);
    shard.dataset.angle = String(angleDeg);
    shard.style.transform = `translate3d(${baseX}px, ${baseY}px, 0) rotate(${angleDeg}deg)`;
    constellation.appendChild(shard);
    shards.push(shard);
  }

  let springBounce = Number(inputBounce?.value || 0.62);
  let springStiffness = Number(inputStiffness?.value || 260);

  inputBounce?.addEventListener('input', () => {
    springBounce = Number(inputBounce.value);
    if (valBounce) valBounce.textContent = springBounce.toFixed(2);
  });

  inputStiffness?.addEventListener('input', () => {
    springStiffness = Number(inputStiffness.value);
    if (valStiffness) valStiffness.textContent = String(springStiffness);
  });

  inputWarp?.addEventListener('input', () => {
    const warp = Number(inputWarp.value);
    if (valWarp) valWarp.textContent = warp.toFixed(1);
    prismStage?.setWarp(warp);
  });

  function fireRadialCascade(power = 1.0) {
    prismStage?.triggerShockwave(power);
    playHarmonicNote(Math.floor(Math.random() * PENTATONIC.length), 0.11);

    if (reducedMotion) return;

    shards.forEach((shard, idx) => {
      const baseX = Number(shard.dataset.baseX);
      const baseY = Number(shard.dataset.baseY);
      const angle = Number(shard.dataset.angle);
      const rad = (angle * Math.PI) / 180;
      const push = 44 * power;

      animate(
        shard,
        {
          x: [baseX + Math.cos(rad) * push, baseX],
          y: [baseY + Math.sin(rad) * push, baseY],
          rotate: [angle + 28 * power, angle],
          scale: [1.35, 1]
        },
        {
          type: 'spring',
          bounce: springBounce,
          stiffness: springStiffness,
          delay: idx * 0.025
        }
      );
    });
  }

  btnCascade?.addEventListener('click', () => {
    fireRadialCascade(1.25);
  });

  // Slingshot drag & spring release powered by Motion.dev
  let pulling = false;
  let startX = 0;
  let startY = 0;
  let pullX = 0;
  let pullY = 0;

  orb.addEventListener('pointerdown', (e) => {
    pulling = true;
    startX = e.clientX;
    startY = e.clientY;
    orb.setPointerCapture(e.pointerId);
  });

  window.addEventListener('pointermove', (e) => {
    if (!pulling) return;
    const maxPull = 120;
    const rawX = e.clientX - startX;
    const rawY = e.clientY - startY;
    const dist = Math.hypot(rawX, rawY) || 1;
    const clampedDist = Math.min(maxPull, dist);

    pullX = (rawX / dist) * clampedDist;
    pullY = (rawY / dist) * clampedDist;

    orb.style.transform = `translate3d(${pullX}px, ${pullY}px, 0) scale(${1 + clampedDist / 500})`;

    // Pull glass blades magnetically toward tension vector
    shards.forEach((shard) => {
      const bx = Number(shard.dataset.baseX);
      const by = Number(shard.dataset.baseY);
      const ang = Number(shard.dataset.angle);
      shard.style.transform = `translate3d(${bx + pullX * 0.28}px, ${by + pullY * 0.28}px, 0) rotate(${ang}deg)`;
    });
  });

  window.addEventListener('pointerup', () => {
    if (!pulling) return;
    pulling = false;

    const tension = Math.min(1.5, Math.hypot(pullX, pullY) / 75);

    animate(
      orb,
      { x: [pullX, 0], y: [pullY, 0], scale: [1.12, 1] },
      { type: 'spring', bounce: springBounce, stiffness: springStiffness }
    );

    fireRadialCascade(Math.max(0.55, tension));
    pullX = 0;
    pullY = 0;
  });
}

// =========================================
// 6. MOTION.DEV SCROLL() & INVIEW() CHOREOGRAPHY
// =========================================
function initScrollOrchestration() {
  // Link overall page scroll directly to WebGL camera dolly
  scroll((progress) => {
    prismStage?.setScrollProgress(progress);
  });

  if (reducedMotion) return;

  const velocitySection = document.getElementById('stage-velocity');
  const scrubLeft = document.getElementById('scrub-left');
  const scrubRight = document.getElementById('scrub-right');

  if (velocitySection && scrubLeft && scrubRight) {
    scroll(
      animate(scrubLeft, { x: ['14vw', '-24vw'] }),
      { target: velocitySection, offset: ['start end', 'end start'] }
    );

    scroll(
      animate(scrubRight, { x: ['-24vw', '14vw'] }),
      { target: velocitySection, offset: ['start end', 'end start'] }
    );
  }

  // Horizon finale arrival bloom
  const horizonCard = document.getElementById('horizon-content');
  if (horizonCard) {
    inView(
      horizonCard,
      () => {
        animate(
          horizonCard,
          { scale: [0.94, 1], opacity: [0.4, 1] },
          { type: 'spring', bounce: 0.45, stiffness: 200 }
        );
        prismStage?.triggerShockwave(0.8);
      },
      { amount: 0.35 }
    );
  }

  document.getElementById('btn-bloom')?.addEventListener('click', () => {
    prismStage?.triggerShockwave(1.5);
    playHarmonicNote(5, 0.12);
    animate(
      horizonCard,
      { scale: [0.97, 1.02, 1] },
      { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
    );
  });
}

// =========================================
// BOOTSTRAP CONSERVATORY
// =========================================
initHeadlineReveal();
initSpectrumInstrument();
initSpringSynthesizer();
initScrollOrchestration();
