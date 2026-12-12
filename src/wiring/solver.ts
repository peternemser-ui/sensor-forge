/** Backtracking constraint solver for I2C address placement.
 *
 * The problem: every I2C device on a node must hold a unique address within
 * its bus segment. Devices offer limited alternate addresses; when a node
 * carries more devices than the root bus can address, TCA9548A multiplexers
 * open up to eight further segments each — but muxes consume root-bus
 * addresses themselves, and their address range can collide with sensor
 * alternates. First-fit breaks on those interactions; this solver searches
 * placements exhaustively (deterministic order, bounded nodes) and either
 * returns a valid placement or proves none exists.
 *
 * Scale target: a node of 32+ I2C devices across a mux tree solves in
 * milliseconds; infeasible designs fail with a reason, not a wrong plan.
 */

export interface I2cDevice {
  /** Stable key for assignments, e.g. 'bme280#3'. */
  key: string;
  sensorId: string;
  /** Candidate addresses, preferred first. */
  domain: number[];
}

export interface Placement {
  key: string;
  sensorId: string;
  addr: number;
  /** null = root bus, otherwise mux index (0-based) and channel. */
  mux: { index: number; channel: number } | null;
}

export interface I2cSolution {
  placements: Placement[];
  muxAddrs: number[];
}

export interface I2cFailure {
  reason: string;
}

const MUX_DOMAIN = [0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76, 0x77];
const MUX_CHANNELS = 8;
const NODE_BUDGET = 200_000;

export function solveI2c(devices: I2cDevice[], maxMuxes = 4): I2cSolution | I2cFailure {
  if (devices.length === 0) return { placements: [], muxAddrs: [] };

  // Most-constrained-first: fewer alternates = placed earlier. Stable order
  // keeps the search (and therefore every generated plan) deterministic.
  const order = [...devices].sort((a, b) => a.domain.length - b.domain.length || a.key.localeCompare(b.key));

  const rootUsed = new Set<number>();
  const muxes: Array<{ addr: number; channels: Array<Set<number>> }> = [];
  const placements: Placement[] = [];
  let nodes = 0;

  const place = (i: number): boolean => {
    if (++nodes > NODE_BUDGET) throw new Error('solver node budget exceeded');
    if (i === order.length) return true;
    const dev = order[i]!;

    for (const addr of dev.domain) {
      // 1) root bus
      if (!rootUsed.has(addr)) {
        rootUsed.add(addr);
        placements.push({ key: dev.key, sensorId: dev.sensorId, addr, mux: null });
        if (place(i + 1)) return true;
        placements.pop();
        rootUsed.delete(addr);
      }
      // 2) existing mux segments — symmetric empty channels pruned: only the
      //    first channel where this address is free is worth trying per mux.
      for (let m = 0; m < muxes.length; m++) {
        const ch = muxes[m]!.channels.findIndex((used) => !used.has(addr));
        if (ch === -1) continue;
        muxes[m]!.channels[ch]!.add(addr);
        placements.push({ key: dev.key, sensorId: dev.sensorId, addr, mux: { index: m, channel: ch } });
        if (place(i + 1)) return true;
        placements.pop();
        muxes[m]!.channels[ch]!.delete(addr);
      }
    }
    // 3) spawn a new mux, then retry this device inside it
    if (muxes.length < maxMuxes) {
      const muxAddr = MUX_DOMAIN.find((a) => !rootUsed.has(a));
      if (muxAddr !== undefined) {
        rootUsed.add(muxAddr);
        muxes.push({ addr: muxAddr, channels: Array.from({ length: MUX_CHANNELS }, () => new Set<number>()) });
        if (place(i)) return true;
        muxes.pop();
        rootUsed.delete(muxAddr);
      }
    }
    return false;
  };

  try {
    if (place(0)) return { placements, muxAddrs: muxes.map((m) => m.addr) };
  } catch {
    return { reason: `address search exceeded ${NODE_BUDGET} nodes — simplify the sensor set` };
  }
  return {
    reason:
      `no conflict-free I2C address arrangement exists for ${devices.length} device(s), ` +
      `even with up to ${maxMuxes} TCA9548A multiplexer(s)`,
  };
}

export function isFailure(r: I2cSolution | I2cFailure): r is I2cFailure {
  return 'reason' in r;
}

/** Independent invariant checker — run against any solution (including the
 * known-valid design corpus in the tests): unique address per bus segment,
 * mux addresses clear of root devices, channel indices in range. */
export function verifySolution(devices: I2cDevice[], sol: I2cSolution): string[] {
  const problems: string[] = [];
  if (sol.placements.length !== devices.length) {
    problems.push(`placed ${sol.placements.length} of ${devices.length} devices`);
  }
  const segments = new Map<string, Set<number>>();
  const segKey = (p: Placement): string => (p.mux ? `mux${p.mux.index}:ch${p.mux.channel}` : 'root');
  for (const a of sol.muxAddrs) {
    if (!segments.has('root')) segments.set('root', new Set());
    if (segments.get('root')!.has(a)) problems.push(`mux address 0x${a.toString(16)} duplicated on root`);
    segments.get('root')!.add(a);
  }
  for (const p of sol.placements) {
    const dev = devices.find((d) => d.key === p.key);
    if (!dev) problems.push(`${p.key}: not in the device list`);
    else if (!dev.domain.includes(p.addr)) problems.push(`${p.key}: address 0x${p.addr.toString(16)} outside its domain`);
    if (p.mux && (p.mux.channel < 0 || p.mux.channel >= MUX_CHANNELS)) problems.push(`${p.key}: channel out of range`);
    if (p.mux && p.mux.index >= sol.muxAddrs.length) problems.push(`${p.key}: refers to a mux that was not placed`);
    const k = segKey(p);
    if (!segments.has(k)) segments.set(k, new Set());
    if (segments.get(k)!.has(p.addr)) problems.push(`${k}: address 0x${p.addr.toString(16)} used twice`);
    segments.get(k)!.add(p.addr);
  }
  return problems;
}
