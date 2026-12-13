// Style « smooth » de L'Épicier avec anime.js 5 (base : Frontend Craft, assets/smooth.js).
// Volontairement discret : un bar caché, pas une démo. Le CSS de départ est dans global.css.
//
// Attributs :
//   data-split          titre qui arrive mot par mot
//   data-reveal         bloc qui apparaît au défilement (glissement + léger flou)
//   data-reveal-group   sur le parent : ses [data-reveal] arrivent en cascade
//   data-grow           filet doré qui se trace (data-grow="center" : depuis le milieu)
//   data-progress       barre de progression de lecture
//   data-magnetic       bouton aimanté, souris seulement
//   .hero-zoom          photo de l'accueil qui recule lentement

import { animate, createAnimatable, createScope, cubicBezier, onScroll, splitText, stagger, utils } from 'animejs';

const EASE = cubicBezier(0.23, 1, 0.32, 1);

// Déclenchement à l'entrée dans l'écran : un balayage à chaque défilement ou redimensionnement.
// Tout bloc dont le haut passe au-dessus de 90 % de la hauteur de l'écran (ou visible en bas de page)
// joue, même s'il a été sauté d'un coup (ancre, touche Fin, rechargement au milieu de la page),
// ce que rate onScroll(). L'animation est créée en pause (ses valeurs de départ sont posées tout de suite)
// et lancée une seule fois.
const pending = new Map();
let ticking = false;
const sweep = () => {
  ticking = false;
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const limit = atEnd ? innerHeight : innerHeight * 0.9;
  for (const [el, run] of pending) {
    if (el.getBoundingClientRect().top < limit) { pending.delete(el); run(); }
  }
};
const onViewportChange = () => { if (!ticking) { ticking = true; requestAnimationFrame(sweep); } };
const playOnEnter = (target, anim) => { pending.set(target, () => anim.play()); };
const cascade = (_, i) => Math.min(i, 8) * 90;

// Fin d'apparition : le CSS ne cache plus le bloc et on retire les styles en ligne (un `filter` laissé
// en place casserait le flou d'arrière-plan des cartes). cleanInlineStyles remet le style d'avant
// l'animation : on ne pose jamais de valeur de départ avec utils.set.
const settle = (targets) => (anim) => {
  targets.forEach((el) => el.classList.add('is-in'));
  utils.cleanInlineStyles(anim);
};

function reveal(targets, trigger) {
  playOnEnter(trigger, animate(targets, {
    opacity: [0, 1],
    y: [20, 0],
    filter: ['blur(6px)', 'blur(0px)'],
    duration: 900,
    ease: EASE,
    delay: cascade,
    autoplay: false,
    onComplete: settle(targets),
  }));
}

function setup(root) {
  const $ = (sel) => [...root.querySelectorAll(sel)];
  const cleanups = [];

  // Titres mot par mot. splitText garde une copie lisible pour les lecteurs d'écran.
  for (const el of $('[data-split]')) {
    const { words } = splitText(el, { words: true });
    playOnEnter(el, animate(words, {
      opacity: [0, 1],
      y: ['0.3em', '0em'],
      duration: 800,
      ease: EASE,
      delay: stagger(80),
      autoplay: false,
      onComplete: (anim) => { el.classList.add('is-done'); utils.cleanInlineStyles(anim); },
    }));
    // Les mots sont cachés par le CSS (.js [data-split]:not(.is-done) [data-word]) jusqu'à la fin :
    // anime.js n'écrit la valeur de départ d'un mot qu'à la fin de son délai de cascade.
    el.classList.add('is-in');
  }

  for (const group of $('[data-reveal-group]')) {
    reveal([...group.querySelectorAll('[data-reveal]')], group);
  }
  for (const el of $('[data-reveal]')) {
    if (!el.closest('[data-reveal-group]')) reveal([el], el);
  }

  for (const el of $('[data-grow]')) {
    playOnEnter(el, animate(el, {
      scaleX: [0, 1],
      duration: 1100,
      delay: 250,
      ease: EASE,
      autoplay: false,
      onComplete: settle([el]),
    }));
  }

  // Photo de l'accueil : recul très lent, comme une caméra qui s'installe.
  for (const el of $('.hero-zoom')) {
    animate(el, {
      scale: [1.12, 1],
      duration: 24000,
      ease: 'out(3)',
      onComplete: settle([el]),
    });
  }

  for (const el of $('[data-progress]')) {
    animate(el, {
      scaleX: [0, 1],
      ease: 'linear',
      autoplay: onScroll({ target: document.body, sync: true, enter: 'top top', leave: 'bottom bottom' }),
    });
  }

  // Boutons aimantés : seulement avec une vraie souris, et tout en retenue.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    for (const el of $('[data-magnetic]')) {
      const pull = createAnimatable(el, { x: 400, y: 400, ease: 'out(3)' });
      const move = (e) => {
        const r = el.getBoundingClientRect();
        pull.x((e.clientX - r.left - r.width / 2) * 0.15);
        pull.y((e.clientY - r.top - r.height / 2) * 0.25);
      };
      const leave = () => { pull.x(0); pull.y(0); };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      cleanups.push(() => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
      });
    }
  }

  addEventListener('scroll', onViewportChange, { passive: true });
  addEventListener('resize', onViewportChange);
  sweep();

  return () => {
    removeEventListener('scroll', onViewportChange);
    removeEventListener('resize', onViewportChange);
    pending.clear();
    cleanups.forEach((fn) => fn());
  };
}

export function initSmooth(root = document) {
  window.__smooth = true;
  try {
    return createScope(root === document ? {} : { root }).add(() => setup(root));
  } catch (err) {
    document.documentElement.classList.remove('js'); // en cas de panne, tout reste lisible
    console.error('[smooth]', err);
    return null;
  }
}
