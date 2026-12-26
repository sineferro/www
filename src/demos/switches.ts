// The buttons of a demo that each switch one thing on and off again. What is on is in the element's data-on, for its drawing.
import { tell } from './log.ts';

export type Turn = { button: string; test: string; tool: string };
export type Switches = Record<string, { on: Turn; off: Turn }>;

export function switches(demo: HTMLElement, all: Switches, turned?: (on: Set<string>) => void) {
  const on = new Set<string>();
  const log = demo.querySelector('ol');
  for (const button of demo.querySelectorAll<HTMLButtonElement>('button[data-switch]')) {
    const name = button.dataset.switch!;
    button.addEventListener('click', () => {
      const { test, tool } = all[name][on.has(name) ? 'off' : 'on'];
      if (!on.delete(name)) on.add(name);
      button.textContent = all[name][on.has(name) ? 'off' : 'on'].button;
      demo.dataset.on = [...on].join(' ');
      if (log) tell(log, [{ test, tool }]);
      turned?.(on);
    });
  }
}
