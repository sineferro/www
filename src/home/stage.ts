// Of the drawings that move by themselves only one does at a time: of those in view, the one nearest to the middle of the screen.
const acts = new Map<Element, (on: boolean) => void>();
const seen = new Set<Element>();
let now: Element | undefined;

function away(el: Element): number {
  const { top, bottom } = el.getBoundingClientRect();
  return Math.abs(top + bottom - innerHeight);
}

function pick() {
  const next = [...seen].sort((a, b) => away(a) - away(b))[0];
  if (next === now) return;
  if (now) acts.get(now)!(false);
  now = next;
  if (now) acts.get(now)!(true);
}

let watch: IntersectionObserver | undefined;

export function stage(el: Element, act: (on: boolean) => void) {
  watch ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) isIntersecting ? seen.add(target) : seen.delete(target);
    pick();
  }, { threshold: 0.3 });
  if (!acts.size) addEventListener('scroll', pick, { passive: true });
  acts.set(el, act);
  watch.observe(el);
}
