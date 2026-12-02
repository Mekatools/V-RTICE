import { animate, createDraggable, spring, stagger } from 'https://cdn.jsdelivr.net/npm/animejs@4.3.6/+esm';
import { createPrismStage } from './prism-stage.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// =========================================
// 1. MONUMENTAL KINETIC WORD REVEAL
// =========================================
function initKineticHeadline() {
  const title = document.querySelector('[data-kinetic-title]');
  if (!title || reducedMotion) return;

  const wrapWordsInNode = (node) => {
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
      Array.from(node.childNodes).forEach(wrapWordsInNode);
    }
  };

  wrapWordsInNode(title);

  const words = title.querySelectorAll('.word-inner');
  if (!words.length) return;

  words.forEach((w) => {
    w.style.transform = 'translateY(115%)';
  });

  animate(words, {
    y: ['115%', '0%'],
    duration: 850,
    delay: stagger(75, { start: 120 }),
    ease: 'out(4)'
  });
}

// =========================================
// 2. THREE.JS PRISM STAGE & EXHIBIT SWITCHER
// =========================================
let prismStage = null;
const canvas = document.getElementById('prism-canvas');
const exhibitReadout = document.getElementById('exhibit-readout');
const exhibitButtons = document.querySelectorAll('.exhibit-btn');

try {
  prismStage = createPrismStage({
    canvas,
    onExhibitChange: (_idx, readoutText) => {
      if (exhibitReadout) exhibitReadout.textContent = readoutText;
    }
  });
} catch (err) {
  console.warn('WebGL stage unavailable on this device:', err);
}

exhibitButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const index = Number(btn.dataset.exhibit || 0);
    exhibitButtons.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    prismStage?.setExhibit(index);
  });
});

// =========================================
// 3. LENIS SMOOTH SCROLL + OPPOSING VELOCITY MARQUEES
// =========================================
let lenis = null;
let scrollVelocity = 0;
let lastNativeScrollY = window.scrollY;

function handleScrollTelemetry(scrollPos, velocity) {
  scrollVelocity = velocity;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = scrollPos / maxScroll;

  prismStage?.setScrollProgress(progress);
  document.body.classList.toggle('is-amber-finale', progress > 0.72);
}

async function initLenis() {
  if (reducedMotion) return;
  try {
    const { default: Lenis } = await import('https://cdn.jsdelivr.net/npm/lenis@1.3.26/+esm');
    lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
      lerp: 0.09
    });

    lenis.on('scroll', (e) => {
      handleScrollTelemetry(e.scroll, e.velocity);
    });
  } catch (err) {
    console.warn('Lenis CDN fallback to native scroll:', err);
    window.addEventListener(
      'scroll',
      () => {
        const currentY = window.scrollY;
        const delta = currentY - lastNativeScrollY;
        lastNativeScrollY = currentY;
        handleScrollTelemetry(currentY, delta * 0.4);
      },
      { passive: true }
    );
  }
}

// Smooth jump navigation
document.querySelectorAll('[data-scroll-to]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const targetSelector = link.getAttribute('data-scroll-to');
    const targetEl = targetSelector ? document.querySelector(targetSelector) : null;
    if (!targetEl) return;

    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(targetEl, { offset: -36 });
    } else {
      targetEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  });
});

// Velocity-driven dual marquees
const marqueeTracks = Array.from(document.querySelectorAll('.marquee-track[data-marquee]')).map(
  (el) => ({
    el,
    direction: Number(el.dataset.marquee || 1),
    offsetPct: 0
  })
);

let motionLoopId = null;
let lastFrameTime = performance.now();

function tickMotionLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (lenis && !document.hidden) {
    lenis.raf(now);
  }

  // Smoothly decay native fallback velocity
  scrollVelocity *= 0.92;

  if (!reducedMotion && !document.hidden) {
    const velocityBoost = Math.max(-18, Math.min(18, scrollVelocity * 0.35));

    marqueeTracks.forEach((track) => {
      const baseSpeed = 4.5; // % per second
      const step = (baseSpeed + Math.abs(velocityBoost) * 1.4) * dt;
      const sign = Math.abs(velocityBoost) > 0.6 ? Math.sign(velocityBoost) * track.direction : track.direction;

      track.offsetPct += step * sign;
      if (track.offsetPct <= -50) track.offsetPct += 50;
      if (track.offsetPct >= 0) track.offsetPct -= 50;

      track.el.style.transform = `translate3d(${track.offsetPct}%, 0, 0)`;
    });
  }

  motionLoopId = requestAnimationFrame(tickMotionLoop);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lastFrameTime = performance.now();
  }
});

// =========================================
// 4. ROOM III: GRAVITY & 3D TILT WORKBENCH
// =========================================
function initGravityWorkbench() {
  const tray = document.getElementById('gravity-tray');
  const slabs = Array.from(document.querySelectorAll('.specimen-slab'));
  const btnCalm = document.getElementById('btn-mode-calm');
  const btnDrop = document.getElementById('btn-mode-drop');
  const btnReset = document.getElementById('btn-tray-reset');

  if (!tray || !slabs.length) return;

  let isDraggingAny = false;

  const draggables = slabs.map((slab) => {
    const instance = createDraggable(slab, {
      container: '#gravity-tray',
      containerPadding: [16, 16, 16, 16],
      containerFriction: 0.72,
      releaseContainerFriction: 0.22,
      velocityMultiplier: 1.35,
      releaseEase: spring({ bounce: 0.5, duration: 560 }),
      onGrab: () => {
        isDraggingAny = true;
        animate(slab, {
          rotateX: 0,
          rotateY: 0,
          scale: 1.03,
          duration: 180,
          ease: 'out(3)'
        });
      },
      onRelease: () => {
        isDraggingAny = false;
        animate(slab, {
          scale: 1,
          duration: 240,
          ease: spring({ bounce: 0.4 })
        });
      }
    });

    // Tactile 3D perspective tilt on hover
    if (!reducedMotion) {
      slab.addEventListener('pointermove', (e) => {
        if (isDraggingAny) return;
        const rect = slab.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;

        animate(slab, {
          rotateY: nx * 10,
          rotateX: -ny * 10,
          duration: 200,
          ease: 'out(3)'
        });
      });

      slab.addEventListener('pointerleave', () => {
        if (isDraggingAny) return;
        animate(slab, {
          rotateX: 0,
          rotateY: 0,
          duration: 380,
          ease: spring({ bounce: 0.35 })
        });
      });
    }

    return instance;
  });

  function setModeButton(activeBtn) {
    [btnCalm, btnDrop].forEach((b) => b?.classList.toggle('is-selected', b === activeBtn));
  }

  btnDrop?.addEventListener('click', () => {
    setModeButton(btnDrop);
    const trayRect = tray.getBoundingClientRect();
    const tiltAngles = [-2.5, 1.8, -1.6, 2.4];

    slabs.forEach((slab, idx) => {
      const slabRect = slab.getBoundingClientRect();
      const currentY = Number(draggables[idx].y || 0);
      const distanceToFloor = Math.max(0, trayRect.bottom - slabRect.bottom - 18);
      const targetY = currentY + distanceToFloor;

      animate(slab, {
        y: targetY,
        rotate: tiltAngles[idx % tiltAngles.length],
        rotateX: 0,
        rotateY: 0,
        duration: 760,
        delay: idx * 55,
        ease: spring({ bounce: 0.55 }),
        onComplete: () => {
          draggables[idx].setY(targetY);
        }
      });
    });
  });

  btnCalm?.addEventListener('click', () => {
    setModeButton(btnCalm);
    const suspensionOffsets = [12, 46, 20, 54];

    slabs.forEach((slab, idx) => {
      const targetY = suspensionOffsets[idx % suspensionOffsets.length];
      animate(slab, {
        y: targetY,
        rotate: 0,
        rotateX: 0,
        rotateY: 0,
        duration: 720,
        delay: idx * 45,
        ease: spring({ bounce: 0.38 }),
        onComplete: () => {
          draggables[idx].setY(targetY);
        }
      });
    });
  });

  btnReset?.addEventListener('click', () => {
    setModeButton(btnCalm);
    slabs.forEach((slab, idx) => {
      animate(slab, {
        x: 0,
        y: 0,
        rotate: 0,
        rotateX: 0,
        rotateY: 0,
        scale: 1,
        duration: 650,
        delay: idx * 40,
        ease: spring({ bounce: 0.42 }),
        onComplete: () => {
          draggables[idx].reset();
        }
      });
    });
  });
}

// =========================================
// BOOTSTRAP CONSERVATORY
// =========================================
initKineticHeadline();
initLenis();
initGravityWorkbench();
motionLoopId = requestAnimationFrame(tickMotionLoop);
