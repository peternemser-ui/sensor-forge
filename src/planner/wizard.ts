import type { ProjectSpec } from '../types.js';
import { BOARDS, boardById } from '../catalog/boards.js';
import { SENSORS, sensorsForMeasure } from '../catalog/sensors.js';

/** The step-by-step planning flow. Each step validates the spec built so far
 * and says what is still missing — a deterministic guide, not a chatbot. */
export const STEPS = ['goal', 'environment', 'measurements', 'nodes', 'network', 'review'] as const;
export type Step = (typeof STEPS)[number];

export interface WizardIssue {
  step: Step;
  message: string;
}

export function validateSpec(spec: ProjectSpec): WizardIssue[] {
  const issues: WizardIssue[] = [];
  if (!spec.name?.trim()) issues.push({ step: 'goal', message: 'project needs a name' });
  if (!spec.useCase?.trim()) issues.push({ step: 'goal', message: 'describe the use case in a sentence' });
  if (spec.environment !== 'indoor' && spec.environment !== 'outdoor') {
    issues.push({ step: 'environment', message: 'environment must be indoor or outdoor' });
  }
  if (!spec.nodes?.length) issues.push({ step: 'nodes', message: 'add at least one node' });
  for (const node of spec.nodes ?? []) {
    try {
      const board = boardById(node.boardId);
      if (node.link === 'wifi' && !board.radios.includes('wifi')) {
        issues.push({ step: 'network', message: `node "${node.id}": ${board.name} has no WiFi — use ethernet or a WiFi-capable board` });
      }
      if (node.link === 'ethernet' && !board.radios.includes('ethernet')) {
        issues.push({ step: 'network', message: `node "${node.id}": ${board.name} has no ethernet port` });
      }
    } catch {
      issues.push({ step: 'nodes', message: `node "${node.id}": unknown board "${node.boardId}"` });
    }
    if (!node.sensorIds?.length) issues.push({ step: 'measurements', message: `node "${node.id}" has no sensors` });
  }
  if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(spec.network?.subnet ?? '')) {
    issues.push({ step: 'network', message: 'subnet must look like 192.168.50' });
  }
  return issues;
}

/** First step that still has problems; 'review' when the spec is complete. */
export function nextStep(spec: ProjectSpec): Step {
  const issues = validateSpec(spec);
  for (const step of STEPS) if (issues.some((i) => i.step === step)) return step;
  return 'review';
}

/** Catalog-driven suggestions for a list of desired measurements. */
export function suggestSensors(measurements: string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const m of measurements) out.set(m, sensorsForMeasure(m).map((s) => s.id));
  return out;
}

/** Boards that can host a sensor set and the requested link, smallest budget first. */
export function suggestBoards(sensorIds: string[], link: 'wifi' | 'ethernet'): string[] {
  const needsUart = sensorIds.filter((id) => SENSORS.find((s) => s.id === id)?.iface === 'uart').length;
  return BOARDS.filter((b) => b.radios.includes(link) && b.uartCount >= needsUart)
    .sort((a, b) => a.peripheralBudgetmA - b.peripheralBudgetmA)
    .map((b) => b.id);
}
