import { describe, expect, it } from 'vitest';
import { boardById } from '../src/catalog/boards.js';
import { planWiring } from '../src/wiring/assign.js';

describe('planWiring', () => {
  it('shares the I2C bus and resolves address conflicts via alternates', () => {
    const plan = planWiring(boardById('rpi4b'), ['bme280', 'bme280']);
    expect(plan.errors).toEqual([]);
    const addrs = plan.assignments.filter((a) => a.role === 'ADDR').map((a) => a.boardPin.split(' ')[0]);
    expect(addrs.sort()).toEqual(['0x76', '0x77']);
    expect(plan.warnings.some((w) => w.includes('strap'))).toBe(true);
  });

  it('a third bme280 is rescued by an auto-added multiplexer', () => {
    const plan = planWiring(boardById('rpi4b'), ['bme280', 'bme280', 'bme280']);
    expect(plan.errors).toEqual([]);
    expect(plan.autoAdded).toContain('tca9548a');
  });

  it('auto-adds an ADS1115 for analog sensors on a Pi', () => {
    const plan = planWiring(boardById('rpizero2w'), ['soil-cap']);
    expect(plan.errors).toEqual([]);
    expect(plan.autoAdded).toEqual(['ads1115']);
    expect(plan.assignments.find((a) => a.sensorId === 'soil-cap')?.boardPin).toContain('ADS1115');
  });

  it('uses real analog pins when the board has them', () => {
    const plan = planWiring(boardById('arduino-uno-r3'), ['soil-cap']);
    expect(plan.autoAdded).toEqual([]);
    expect(plan.assignments.find((a) => a.sensorId === 'soil-cap')?.boardPin).toBe('A0');
  });

  it('gives every one-wire probe the same shared pin', () => {
    const plan = planWiring(boardById('rpi4b'), ['ds18b20', 'ds18b20']);
    const pins = plan.assignments.filter((a) => a.sensorId === 'ds18b20').map((a) => a.boardPin);
    expect(new Set(pins).size).toBe(1);
  });

  it('errors when UART demand exceeds the board', () => {
    const plan = planWiring(boardById('rpi4b'), ['sds011', 'neo6m']);
    expect(plan.errors.some((e) => e.includes('UART'))).toBe(true);
  });

  it('warns about 5V outputs into 3.3V boards and allocates TRIG/ECHO', () => {
    const plan = planWiring(boardById('rpi4b'), ['hcsr04']);
    expect(plan.assignments.map((a) => a.role)).toEqual(expect.arrayContaining(['TRIG', 'ECHO']));
    expect(plan.warnings.some((w) => w.includes('voltage divider'))).toBe(true);
  });

  it('warns when draw exceeds the peripheral budget', () => {
    const plan = planWiring(boardById('esp32-devkit'), ['sds011', 'sds011', 'sds011', 'sds011']);
    expect(plan.warnings.some((w) => w.includes('budget'))).toBe(true);
  });
});
