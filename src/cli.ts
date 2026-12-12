#!/usr/bin/env node
/** sensor-forge CLI.
 *
 *   forge plan <spec.json> -o <outdir>   generate everything from a project spec
 *   forge check <spec.json>              validate a spec and print wizard guidance
 *   forge catalog                        list boards and sensors
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ProjectSpec } from './types.js';
import { BOARDS, boardById } from './catalog/boards.js';
import { SENSORS } from './catalog/sensors.js';
import { nextStep, validateSpec } from './planner/wizard.js';
import { planWiring } from './wiring/assign.js';
import { wiringSvg } from './wiring/svg.js';
import { bomMarkdown, buildBom } from './generators/bom.js';
import { planNetwork, slug } from './generators/network.js';
import { generateCode } from './generators/code.js';
import { buildGuide } from './generators/guide.js';

function main(argv: string[]): number {
  const [cmd, specPath] = argv;
  if (cmd === 'catalog') {
    console.log('Boards:');
    for (const b of BOARDS) console.log(`  ${b.id.padEnd(16)} ${b.name}`);
    console.log('Sensors:');
    for (const s of SENSORS) console.log(`  ${s.id.padEnd(16)} ${s.name} — ${s.measures.join(', ')}`);
    return 0;
  }
  if ((cmd !== 'plan' && cmd !== 'check') || !specPath) {
    console.error('usage: forge plan <spec.json> [-o outdir] | forge check <spec.json> | forge catalog');
    return 2;
  }
  const spec = JSON.parse(readFileSync(specPath, 'utf8')) as ProjectSpec;
  const issues = validateSpec(spec);
  if (issues.length > 0) {
    console.error(`spec incomplete — next step: ${nextStep(spec)}`);
    for (const i of issues) console.error(`  [${i.step}] ${i.message}`);
    return 1;
  }
  if (cmd === 'check') {
    console.log('spec complete — ready to plan');
    return 0;
  }

  const oFlag = argv.indexOf('-o');
  const outDir = oFlag >= 0 && argv[oFlag + 1] ? argv[oFlag + 1]! : join(dirname(specPath), slug(spec.name) + '-out');
  const write = (rel: string, content: string): void => {
    const p = join(outDir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content, 'utf8');
    console.log('wrote ' + p);
  };

  const plans = spec.nodes.map((n) => planWiring(boardById(n.boardId), n.sensorIds));
  let failed = false;
  spec.nodes.forEach((node, i) => {
    const plan = plans[i]!;
    if (plan.errors.length > 0) {
      failed = true;
      console.error(`node "${node.id}" cannot be wired:`);
      for (const e of plan.errors) console.error('  error: ' + e);
      return;
    }
    for (const w of plan.warnings) console.warn(`node "${node.id}" warning: ` + w);
    write(`nodes/${slug(node.id)}/wiring.svg`, wiringSvg(boardById(node.boardId), plan));
    write(`nodes/${slug(node.id)}/guide.md`, buildGuide(spec, node, plan));
    for (const f of generateCode(spec, node)) write(f.path, f.content);
  });
  if (failed) return 1;

  write('bom.md', bomMarkdown(buildBom(spec, plans)));
  const net = planNetwork(spec);
  write('network.md', net.markdown);
  if (net.mosquittoConf) write('mosquitto.conf', net.mosquittoConf);
  return 0;
}

process.exit(main(process.argv.slice(2)));
