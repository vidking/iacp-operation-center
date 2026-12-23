import { flushSync } from 'react-dom';

/** Cambia el tema con un círculo que se abre desde el control pulsado, como en hPanel. */
export function switchTheme(next: 'light' | 'graphite', origin: Element, commit: () => void) {
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = next;
    flushSync(commit);
  };
  const still =
    root.dataset.reducedMotion === 'true' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (still || typeof document.startViewTransition !== 'function') {
    apply();
    return;
  }
  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  // Sin transiciones propias: los textos cambian de color a la vez que su fondo.
  root.dataset.themeSwitch = '';
  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 500, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => undefined);
  void transition.finished
    .catch(() => undefined)
    .finally(() => {
      delete root.dataset.themeSwitch;
    });
}
