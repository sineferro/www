// The deck of scenarios on the page. What it shows and when it goes on is the player's.
import { Player } from './player.ts';

const beatTime = 4000;

// The way of the light on the line in one beat, which it ends where it began, so that the next one goes on from there. The way from
// real machines is short, so it goes there and back twice. A lost request stops at the BMC, swells and is gone: by `transform`,
// as `scale` would grow its way along the line too.
const there = { offsetDistance: '100%' };
const back = { offsetDistance: '0%' };
const trips = {
  round: () => [back, there],
  real: () => [back, there, back, there, back],
  lost: (bmc: string) => [
    { offsetDistance: '0%', opacity: 1, transform: 'scale(1)' },
    { offsetDistance: bmc, opacity: 1, transform: 'scale(1)', offset: 0.35 },
    { offsetDistance: bmc, opacity: 1, transform: 'scale(1)', offset: 0.45 },
    { offsetDistance: bmc, opacity: 0, transform: 'scale(3)', offset: 0.62 },
    { offsetDistance: bmc, opacity: 0, transform: 'scale(3)' },
  ],
};

class ScenarioDeck extends HTMLElement {
  player!: Player;
  sights = new Map<Element, boolean>();
  trips: Animation[] = [];
  drawn = '';
  tabs: HTMLAnchorElement[] = [];
  panels: HTMLElement[] = [];
  button!: HTMLButtonElement;

  connectedCallback() {
    this.tabs = [...this.querySelectorAll<HTMLAnchorElement>('.tabs a')];
    this.panels = [...this.querySelectorAll<HTMLElement>('.panel')];
    this.button = this.querySelector('.pause')!;
    const list = this.querySelector<HTMLElement>('.tabs')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const beats = this.panels[0].querySelectorAll('.beats li').length;
    this.player = new Player(this.panels.map((panel) => Number(panel.dataset.beat)), beats, still);

    list.setAttribute('role', 'tablist');
    this.tabs.forEach((tab, i) => {
      const panel = this.panels[i];
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', (event) => {
        event.preventDefault();
        this.does(() => this.player.show(i));
      });
      panel.querySelectorAll('.beats button').forEach((button, beat) => {
        button.addEventListener('click', () => this.does(() => this.player.pick(beat)));
      });
    });
    list.addEventListener('keydown', (event) => {
      if (event.key === ' ') {
        event.preventDefault();
        (event.target as HTMLElement).click();
      } else if (this.player.key(event.key)) {
        event.preventDefault();
        this.draw();
        this.tabs[this.player.at].focus({ preventScroll: true });
      }
    });
    this.button.addEventListener('click', () => this.does(() => this.player.toggle()));
    this.holds();
    this.swipes();

    this.draw();
    // It plays only while the words of its beats can be read. All panels share one place, and the hidden ones have theirs too.
    const sight = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) this.sights.set(target, isIntersecting);
      this.draw();
    }, { threshold: 0.6 });
    this.querySelectorAll('.beats').forEach((beats) => sight.observe(beats));
  }

  does(act: () => void) {
    act();
    this.draw();
  }

  // A finger leaves nothing behind to end a hold, and neither does a click, whose focus stays: those only end the flipping.
  holds() {
    let over = false;
    const hold = () => this.does(() => this.player.hold(over || this.querySelector(':focus-visible') !== null));
    for (const type of ['pointerenter', 'pointerleave'] as const) {
      this.addEventListener(type, ({ pointerType }) => {
        over = type === 'pointerenter' && pointerType !== 'touch';
        hold();
      });
    }
    this.addEventListener('focusin', hold);
    this.addEventListener('focusout', () => setTimeout(hold));
    for (const type of ['pointerdown', 'focusin']) this.addEventListener(type, () => this.does(() => this.player.touch()));
  }

  swipes() {
    const stack = this.querySelector<HTMLElement>('.stack')!;
    let from = { x: 0, y: 0 };
    stack.addEventListener('touchstart', ({ touches: [{ clientX: x, clientY: y }] }) => (from = { x, y }), { passive: true });
    stack.addEventListener('touchend', ({ changedTouches: [{ clientX, clientY }] }) => {
      this.does(() => this.player.swipe(clientX - from.x, clientY - from.y));
    }, { passive: true });
  }

  draw() {
    const { at, beat, moving } = this.player;
    const now = this.panels[at];
    const { depth, skips, real } = now.dataset;
    const runs = moving && this.sights.get(now.querySelector('.beats')!) === true;
    const state = `${at} ${beat} ${runs}`;
    Object.assign(this.dataset, { at, beat, depth });
    this.toggleAttribute('data-skips', skips !== undefined);
    if (real) this.dataset.real = real;
    else delete this.dataset.real;
    this.toggleAttribute('data-moving', runs);
    this.tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === at));
      tab.tabIndex = i === at ? 0 : -1;
      this.panels[i].inert = i !== at;
      this.panels[i].toggleAttribute('data-now', i === at);
      if (i !== at) this.panels[i].dataset.beat = '0';
    });
    now.dataset.beat = String(beat);
    now.querySelectorAll('.beats li').forEach((li, i) => {
      li.classList.toggle('now', i === beat);
      if (i === beat) li.firstElementChild!.setAttribute('aria-current', 'step');
      else li.firstElementChild!.removeAttribute('aria-current');
    });
    this.toggleAttribute('data-lost', now.querySelector('.beats .now[data-lost]') !== null);
    this.button.dataset.does = moving ? 'pause' : 'play';
    this.button.setAttribute('aria-label', this.button.dataset[moving ? 'pause' : 'play']!);
    if (state === this.drawn) return;
    this.drawn = state;
    this.trips.forEach((trip) => trip.cancel());
    this.trips = runs ? this.travel() : [];
  }

  // The light is the clock of the beats too, so none ends before it is back. While somebody holds the beat it goes round again.
  travel() {
    const { real, depth } = this.dataset;
    const lost = this.hasAttribute('data-lost');
    const way = lost ? trips.lost(depth === '3' ? '25%' : '34%') : real ? trips.real() : trips.round();
    const lights = [...this.querySelectorAll('.pulse')].map((light) => light.animate(way.map((at) => ({ opacity: 1, ...at })), beatTime));
    lights[0].onfinish = () => {
      if (this.player.runs) this.player.next();
      this.drawn = '';
      this.draw();
    };
    return lights;
  }
}
customElements.define('scenario-deck', ScenarioDeck);
