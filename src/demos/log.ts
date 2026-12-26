// The log of a demo: what the test does, and what the tool then gets. The latest are kept, one after the other.
export type Step = { test: string; tool: string };

const kept = 3;

export function tell(log: HTMLOListElement, steps: Step[]) {
  for (const item of log.children) item.className = 'past';
  steps.forEach(({ test, tool }, i) => {
    const item = document.createElement('li');
    const did = document.createElement('span');
    const got = document.createElement('code');
    did.textContent = test;
    got.textContent = tool;
    item.className = 'new';
    item.style.setProperty('--step', String(i));
    item.append(did, ' ', got);
    log.append(item);
  });
  while (log.children.length > kept) log.firstElementChild!.remove();
}
