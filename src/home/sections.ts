// The sections of the home page below its headline, in the order of copy/order.json. One that is not there is not shown.
import order from '../../copy/order.json' with { type: 'json' };

export const names = { scenarios: 'Scenarios', dial: 'The dial', engine: 'The engine', capture: 'The capture loops', catalog: 'The projects' };
export type Section = keyof typeof names;

export const inOrder = (sections: string[]) => [...new Set(sections)].filter((name): name is Section => name in names);
export const sections = inOrder(order.sections);
