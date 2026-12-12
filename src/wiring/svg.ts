import type { Board, WiringPlan } from '../types.js';
import { sensorById } from '../catalog/sensors.js';

/** Deterministic wiring diagram: board on the left, sensors on the right,
 * one labelled wire per assignment. Pure string building — renders in any
 * browser, diffs cleanly in git. */
export function wiringSvg(board: Board, plan: WiringPlan): string {
  const sensorIds = [...new Set(plan.assignments.map((a) => a.sensorId))];
  const rowH = 26;
  const headerH = 40;
  const boardH = Math.max(120, (plan.assignments.length + 1) * rowH);
  const height = Math.max(boardH + 80, sensorIds.length * 90 + 80);
  const width = 760;

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="monospace" font-size="12">`,
    `<rect width="${width}" height="${height}" fill="#fafaf7"/>`,
    `<text x="20" y="24" font-size="16" font-weight="bold">${esc(board.name)} wiring</text>`,
    `<rect x="20" y="${headerH}" width="220" height="${boardH}" rx="8" fill="#2d3440" />`,
    `<text x="130" y="${headerH + 20}" fill="#fff" text-anchor="middle">${esc(board.id)}</text>`,
  );

  // sensor boxes
  const sensorY = new Map<string, number>();
  sensorIds.forEach((id, i) => {
    const y = headerH + i * 90;
    sensorY.set(id, y);
    lines.push(
      `<rect x="520" y="${y}" width="220" height="70" rx="8" fill="#eef1f6" stroke="#2d3440"/>`,
      `<text x="630" y="${y + 20}" text-anchor="middle" font-weight="bold">${esc(id)}</text>`,
      `<text x="630" y="${y + 38}" text-anchor="middle" fill="#555">${esc(short(sensorById(id).name))}</text>`,
    );
  });

  // wires
  plan.assignments.forEach((a, i) => {
    if (a.role === 'ADDR') return; // metadata, not a wire
    const y1 = headerH + 32 + i * (boardH - 40) / Math.max(plan.assignments.length, 1);
    const y2 = (sensorY.get(a.sensorId) ?? headerH) + 52;
    const color = wireColor(a.role);
    lines.push(
      `<text x="246" y="${y1 + 4}" fill="#2d3440">${esc(a.boardPin)}</text>`,
      `<path d="M 240 ${y1} C 380 ${y1}, 400 ${y2}, 520 ${y2}" fill="none" stroke="${color}" stroke-width="2"/>`,
      `<text x="390" y="${(y1 + y2) / 2 - 4}" fill="${color}" text-anchor="middle">${esc(a.role)}</text>`,
    );
  });

  // power legend
  lines.push(
    `<text x="20" y="${height - 16}" fill="#a33">— VCC</text>`,
    `<text x="90" y="${height - 16}" fill="#333">— GND (wire every module to a common ground)</text>`,
  );
  lines.push('</svg>');
  return lines.join('\n');
}

function wireColor(role: string): string {
  if (role === 'SDA') return '#1a7f37';
  if (role === 'SCL') return '#9a6700';
  if (role.startsWith('TX')) return '#8250df';
  if (role === 'TRIG' || role === 'ECHO') return '#0969da';
  return '#57606a';
}

function short(s: string): string {
  return s.length > 30 ? s.slice(0, 27) + '…' : s;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
