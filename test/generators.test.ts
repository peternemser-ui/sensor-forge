import { describe, expect, it } from 'vitest';
import type { ProjectSpec } from '../src/types.js';
import { boardById } from '../src/catalog/boards.js';
import { planWiring } from '../src/wiring/assign.js';
import { wiringSvg } from '../src/wiring/svg.js';
import { buildBom } from '../src/generators/bom.js';
import { planNetwork } from '../src/generators/network.js';
import { generateCode } from '../src/generators/code.js';
import { buildGuide } from '../src/generators/guide.js';
import { nextStep, suggestBoards, suggestSensors, validateSpec } from '../src/planner/wizard.js';

const spec: ProjectSpec = {
  name: 'Backyard Weather',
  useCase: 'home weather logging',
  environment: 'outdoor',
  nodes: [
    { id: 'garden', boardId: 'rpizero2w', sensorIds: ['bme280', 'rain-tipping', 'anemometer-pulse'], link: 'wifi' },
    { id: 'pond', boardId: 'esp32-devkit', sensorIds: ['ds18b20'], link: 'wifi' },
  ],
  network: { transport: 'mqtt', subnet: '192.168.50' },
};

describe('generators', () => {
  const plans = spec.nodes.map((n) => planWiring(boardById(n.boardId), n.sensorIds));

  it('BOM consolidates duplicate parts and adds outdoor sundries', () => {
    const bom = buildBom(spec, plans);
    expect(bom.find((l) => l.part === 'IP65 enclosure')?.qty).toBe(2);
    expect(bom.find((l) => l.part.includes('DS18B20'))).toBeTruthy();
    expect(bom.find((l) => l.part === 'Resistor 4.7 kΩ')).toBeTruthy();
  });

  it('network plan gives unique IPs and puts the broker on the Linux node', () => {
    const net = planNetwork(spec);
    expect(new Set(net.hosts.map((h) => h.ip)).size).toBe(2);
    expect(net.brokerHost).toBe('backyard-weather-garden');
    expect(net.topics).toContain('backyard-weather/garden/bme280');
    expect(net.mosquittoConf).toContain('listener 1883');
  });

  it('python node code has a reader per sensor and publishes over MQTT', () => {
    const [file] = generateCode(spec, spec.nodes[0]!);
    expect(file!.path.endsWith('collector.py')).toBe(true);
    expect(file!.content).toContain('def read_bme280');
    expect(file!.content).toContain('paho.mqtt');
  });

  it('arduino node code targets the ESP32 with WiFi + MQTT', () => {
    const [file] = generateCode(spec, spec.nodes[1]!);
    expect(file!.path.endsWith('.ino')).toBe(true);
    expect(file!.content).toContain('#include <WiFi.h>');
    expect(file!.content).toContain('read_ds18b20');
  });

  it('wiring SVG is well-formed and shows each sensor', () => {
    const svg = wiringSvg(boardById('rpizero2w'), plans[0]!);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('bme280');
    expect((svg.match(/<svg/g) ?? []).length).toBe(1);
  });

  it('build guide follows the assembly-atlas convention', () => {
    const guide = buildGuide(spec, spec.nodes[0]!, plans[0]!);
    expect(guide).toMatch(/^# Backyard Weather/);
    expect(guide).toContain('## Parts');
    expect(guide).toContain('## Steps');
    expect(guide).toMatch(/\{parts: P2\}/);
  });

  it('wizard flags gaps, suggests sensors and boards', () => {
    expect(validateSpec(spec)).toEqual([]);
    expect(nextStep(spec)).toBe('review');
    const bad = { ...spec, nodes: [{ ...spec.nodes[0]!, boardId: 'arduino-uno-r3' }] };
    expect(validateSpec(bad).some((i) => i.message.includes('no WiFi'))).toBe(true);
    expect(suggestSensors(['humidity']).get('humidity')).toContain('bme280');
    expect(suggestBoards(['bme280'], 'wifi')).toContain('rpizero2w');
  });
});
