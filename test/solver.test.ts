import { describe, expect, it } from 'vitest';
import { isFailure, solveI2c, verifySolution, type I2cDevice } from '../src/wiring/solver.js';
import { boardById } from '../src/catalog/boards.js';
import { planWiring } from '../src/wiring/assign.js';

function fleet(id: string, n: number, domain: number[]): I2cDevice[] {
  return Array.from({ length: n }, (_, i) => ({ key: `${id}#${i + 1}`, sensorId: id, domain }));
}

/** Known-valid design corpus: the solver must find a placement AND the
 * independent verifier must confirm every invariant on it. */
const VALID_DESIGNS: Array<{ name: string; devices: I2cDevice[]; maxMuxes?: number }> = [
  { name: 'two bme280 on alternates', devices: fleet('bme280', 2, [0x76, 0x77]) },
  { name: 'mixed bench', devices: [...fleet('bme280', 1, [0x76, 0x77]), ...fleet('tsl2561', 2, [0x39, 0x29, 0x49]), ...fleet('rm3100', 4, [0x20, 0x21, 0x22, 0x23])] },
  { name: '8x bme280 needs a mux', devices: fleet('bme280', 8, [0x76, 0x77]) },
  { name: '32x bme280 across a mux tree', devices: fleet('bme280', 32, [0x76, 0x77]) },
  // The nasty interaction case first-fit gets wrong: sensors whose only
  // addresses sit inside the mux range compete with the muxes themselves.
  { name: 'sensors living in the mux address range', devices: [...fleet('muxrange', 10, [0x70, 0x71]), ...fleet('bme280', 3, [0x76, 0x77])] },
];

describe('solveI2c against the known-valid corpus', () => {
  for (const d of VALID_DESIGNS) {
    it(d.name, () => {
      const sol = solveI2c(d.devices, d.maxMuxes ?? 4);
      expect(isFailure(sol)).toBe(false);
      if (!isFailure(sol)) expect(verifySolution(d.devices, sol)).toEqual([]);
    });
  }

  it('32-device solve is deterministic and fast', () => {
    const devices = fleet('bme280', 32, [0x76, 0x77]);
    const t0 = performance.now();
    const a = solveI2c(devices);
    const ms = performance.now() - t0;
    const b = solveI2c(devices);
    expect(a).toEqual(b);
    expect(ms).toBeLessThan(200);
    if (!isFailure(a)) expect(a.muxAddrs.length).toBeGreaterThanOrEqual(2);
  });
});

describe('known-infeasible designs fail with a reason, never a wrong plan', () => {
  it('three devices on a single fixed address, no muxes allowed', () => {
    const sol = solveI2c(fleet('x', 3, [0x40]), 0);
    expect(isFailure(sol)).toBe(true);
  });

  it('more devices than the whole mux tree can address', () => {
    // one address, 1 mux => root 1 + 8 channels x 1 = 9 max; ask for 10
    const sol = solveI2c(fleet('x', 10, [0x40]), 1);
    expect(isFailure(sol)).toBe(true);
    if (isFailure(sol)) expect(sol.reason).toContain('no conflict-free');
  });

  it('planWiring surfaces solver infeasibility as an error', () => {
    const plan = planWiring(boardById('rpi4b'), Array(200).fill('bme280'));
    expect(plan.errors.length).toBeGreaterThan(0);
  });
});

describe('planWiring integration with the solver', () => {
  it('a 12-sensor node auto-adds muxes and stays error-free', () => {
    const plan = planWiring(boardById('rpi4b'), Array(12).fill('bme280'));
    expect(plan.errors).toEqual([]);
    expect(plan.autoAdded.filter((x) => x === 'tca9548a').length).toBeGreaterThanOrEqual(1);
    const addrLines = plan.assignments.filter((a) => a.role === 'ADDR');
    expect(addrLines.length).toBe(12);
    // no duplicate address within any segment
    const seen = new Set(addrLines.map((a) => a.boardPin));
    expect(seen.size).toBe(12);
  });
});
