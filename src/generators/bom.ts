import type { BomLine, ProjectSpec, WiringPlan } from '../types.js';
import { boardById } from '../catalog/boards.js';
import { sensorById } from '../catalog/sensors.js';

/** Consolidated bill of materials for the whole project: boards, sensors,
 * auto-added parts, per-sensor extras, and wiring sundries. Same part +
 * same note collapse into one line. */
export function buildBom(spec: ProjectSpec, plans: WiringPlan[]): BomLine[] {
  const acc = new Map<string, BomLine>();
  const add = (part: string, qty: number, note: string): void => {
    const key = `${part}|${note}`;
    const line = acc.get(key);
    if (line) line.qty += qty;
    else acc.set(key, { part, qty, note });
  };

  for (const node of spec.nodes) {
    const board = boardById(node.boardId);
    add(board.name, 1, `node "${node.id}"`);
    add('MicroSD card 32 GB', board.family === 'raspberry-pi' ? 1 : 0, 'OS storage');
    add(board.family === 'raspberry-pi' ? 'USB-C 5V/3A power supply' : 'USB power supply', 1, `node "${node.id}"`);
    for (const sid of node.sensorIds) {
      const s = sensorById(sid);
      add(s.name, 1, s.measures.slice(0, 3).join(', '));
      for (const e of s.extras ?? []) add(e.part, e.qty, e.note);
      if (s.fiveVoltOutput && board.logicLevel === 3.3) {
        add('Resistor 1 kΩ', 1, 'voltage divider (with 2 kΩ) for 5V output');
        add('Resistor 2 kΩ', 1, 'voltage divider (with 1 kΩ) for 5V output');
      }
    }
  }
  for (const plan of plans) {
    for (const auto of plan.autoAdded) {
      add(sensorById(auto).name, 1, auto === 'tca9548a' ? 'auto-added: I2C address fan-out' : 'auto-added: board has no ADC');
    }
  }
  add('Breadboard (half size)', spec.nodes.length, 'prototyping');
  add('Jumper wire set (M-F and M-M)', spec.nodes.length, 'wiring');
  if (spec.environment === 'outdoor') {
    add('IP65 enclosure', spec.nodes.length, 'weather protection');
    add('Cable glands PG7', spec.nodes.length * 2, 'sensor cable entry');
  }

  return [...acc.values()].filter((l) => l.qty > 0);
}

export function bomMarkdown(lines: BomLine[]): string {
  const rows = lines.map((l) => `| ${l.part} | ${l.qty} | ${l.note} |`);
  return ['| Part | Qty | Note |', '| --- | --- | --- |', ...rows].join('\n') + '\n';
}
