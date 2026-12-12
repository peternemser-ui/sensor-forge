import type { NodeSpec, ProjectSpec, WiringPlan } from '../types.js';
import { boardById } from '../catalog/boards.js';
import { sensorById } from '../catalog/sensors.js';

/** Per-node build guide in the assembly-atlas markdown convention
 * (# title, ## Parts / ## Tools / ## Warnings / ## Steps with {tags}) —
 * so guides can be imported straight into an instruction-manual pipeline. */
export function buildGuide(spec: ProjectSpec, node: NodeSpec, plan: WiringPlan): string {
  const board = boardById(node.boardId);
  const sensors = node.sensorIds.map(sensorById);
  const l: string[] = [];

  l.push(`# ${spec.name} — ${node.id} node`);
  l.push(`> difficulty: 2 | duration: ${30 + sensors.length * 15}min | people: 1`);
  l.push('', `${board.name} sensor node for ${spec.useCase}.`, '');

  l.push('## Parts');
  l.push(`- 1x ${board.name} (P1) [circuit-board]`);
  sensors.forEach((s, i) => l.push(`- 1x ${s.name} (P${i + 2}) [chip]`));
  l.push('');

  l.push('## Tools');
  l.push('- Small screwdriver set (T1) [screwdriver]');
  l.push('- optional: Multimeter (T2) [meter]');
  l.push('');

  l.push('## Warnings');
  l.push('- caution: Disconnect power before wiring. Double-check VCC and GND at every module. (W1)');
  plan.warnings.forEach((w, i) => l.push(`- note: ${w} (W${i + 2})`));
  l.push('');

  l.push('## Steps');
  let n = 1;
  l.push(`${n++}. Mount the ${board.name} in the enclosure or on the baseplate. {parts: P1} {warn: W1}`);
  sensors.forEach((s, i) => {
    const pins = plan.assignments
      .filter((a) => a.sensorId === s.id && a.role !== 'ADDR')
      .map((a) => `${a.role}→${a.boardPin}`)
      .join(', ');
    l.push(`${n++}. Connect the ${s.name} to the board. {parts: P${i + 2}} {tools: T1}`);
    if (pins) l.push(`   - zoom: ${pins}`);
  });
  l.push(`${n++}. Power up and run the generated node code; confirm every sensor reports.`);
  if (spec.network.transport === 'mqtt') {
    l.push(`${n++}. Watch the node's MQTT topics on the broker and confirm readings arrive.`);
  }
  l.push('');
  return l.join('\n');
}
