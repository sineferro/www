// All words of the home page: copy/home.json, with a document for each scenario and one for the capture loops.
import home from '../../copy/home.json' with { type: 'json' };
import capture from '../../copy/home/capture.mdx?raw';
import bmc from '../../copy/home/scenarios/bmc.mdx?raw';
import cabling from '../../copy/home/scenarios/cabling.mdx?raw';
import find from '../../copy/home/scenarios/find.mdx?raw';
import firmware from '../../copy/home/scenarios/firmware.mdx?raw';
import rehearse from '../../copy/home/scenarios/rehearse.mdx?raw';
import runbook from '../../copy/home/scenarios/runbook.mdx?raw';
import * as loops from './capture.ts';
import * as scenario from './scenario.ts';

type Id = (typeof scenario.ids)[number];
const scenarios: Record<Id, string> = { rehearse, bmc, firmware, runbook, cabling, find };

/** The words, each document as `attempt` gives it. */
export const copyWith = <Broken>(attempt: <T>(read: () => T) => T | Broken) => ({
  ...home,
  scenarios: Object.fromEntries(scenario.ids.map((id) => [id, attempt(() => scenario.read(scenarios[id], `copy/home/scenarios/${id}.mdx`))])) as Record<Id, scenario.Words | Broken>,
  capture: attempt(() => loops.read(capture, 'copy/home/capture.mdx')),
});
