import type { Board, PinAssignment, Sensor, WiringPlan } from '../types.js';
import { sensorById } from '../catalog/sensors.js';
import { isFailure, solveI2c, type I2cDevice } from './solver.js';

/** Node-level wiring planner. I2C placement is delegated to the backtracking
 * constraint solver (shared buses, alternate addresses, TCA9548A mux trees);
 * the rest — one-wire sharing, UART capacity, SPI chip-selects, digital and
 * analog pins, supply rails, power budget — is validated here. Problems the
 * planner cannot fix become errors; judgment calls become warnings. */
export function planWiring(board: Board, sensorIds: string[]): WiringPlan {
  const sensors = sensorIds.map(sensorById);
  const assignments: PinAssignment[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const autoAdded: string[] = [];

  const freeDigital = [...board.digitalPins];
  const freeAnalog = [...board.analogPins];
  const takeDigital = (sensorId: string, role: string): void => {
    const pin = freeDigital.shift();
    if (!pin) {
      errors.push(`${sensorId}: no free digital pin for ${role}`);
      return;
    }
    assignments.push({ sensorId, role, boardPin: pin });
  };

  // --- analog sensors: direct pins, or auto-added ADS1115 channels
  const analogSensors = sensors.filter((s) => s.iface === 'gpio-analog');
  let adsChannels = 0;
  for (const s of analogSensors) {
    if (freeAnalog.length > 0) {
      assignments.push({ sensorId: s.id, role: 'AOUT', boardPin: freeAnalog.shift()! });
    } else {
      if (adsChannels % 4 === 0) autoAdded.push('ads1115');
      assignments.push({
        sensorId: s.id,
        role: 'AOUT',
        boardPin: `ADS1115 #${Math.floor(adsChannels / 4) + 1} ch A${adsChannels % 4}`,
      });
      adsChannels++;
    }
  }

  // --- I2C: hand the whole placement problem to the solver
  const i2cSensors = sensors.filter((s) => s.iface === 'i2c');
  const devices: I2cDevice[] = [];
  const counts = new Map<string, number>();
  const devKey = (id: string): string => {
    const n = (counts.get(id) ?? 0) + 1;
    counts.set(id, n);
    return `${id}#${n}`;
  };
  for (const s of i2cSensors) devices.push({ key: devKey(s.id), sensorId: s.id, domain: s.i2cAddresses ?? [] });
  for (const auto of autoAdded) {
    const s = sensorById(auto);
    devices.push({ key: devKey(s.id), sensorId: s.id, domain: s.i2cAddresses ?? [] });
  }

  if (devices.length > 0 && board.i2cBus.length === 0) {
    errors.push('board has no I2C bus');
  } else if (devices.length > 0) {
    const sol = solveI2c(devices);
    if (isFailure(sol)) {
      errors.push(sol.reason);
    } else {
      for (const addr of sol.muxAddrs) autoAdded.push('tca9548a');
      if (sol.muxAddrs.length > 0) {
        warnings.push(
          `I2C address space needed ${sol.muxAddrs.length} TCA9548A multiplexer(s) at ` +
            sol.muxAddrs.map(hex).join(', '),
        );
      }
      for (const p of sol.placements) {
        const seg = p.mux ? `MUX${p.mux.index + 1} ch${p.mux.channel}` : 'root bus';
        for (const pin of board.i2cBus) {
          assignments.push({
            sensorId: p.sensorId,
            role: pin.includes('SDA') ? 'SDA' : 'SCL',
            boardPin: p.mux ? `${seg} (via ${pin})` : pin,
          });
        }
        assignments.push({ sensorId: p.sensorId, role: 'ADDR', boardPin: `${hex(p.addr)} @ ${seg}` });
        const preferred = devices.find((d) => d.key === p.key)?.domain[0];
        if (preferred !== undefined && p.addr !== preferred) {
          warnings.push(`${p.key}: default address taken — strap it to ${hex(p.addr)}`);
        }
      }
    }
  }

  // --- one-wire: one shared data pin for every probe
  for (const s of sensors.filter((x) => x.iface === 'onewire')) {
    assignments.push({ sensorId: s.id, role: 'DATA', boardPin: board.onewirePin });
  }

  // --- UART
  const uart = sensors.filter((s) => s.iface === 'uart');
  if (uart.length > board.uartCount) {
    errors.push(`${uart.length} UART sensors but only ${board.uartCount} hardware UART(s)`);
  }
  if (board.family === 'arduino' && uart.length > 0) {
    warnings.push('Uno UART is shared with USB — disconnect the sensor while uploading sketches');
  }
  uart.slice(0, board.uartCount).forEach((s, i) => {
    assignments.push({ sensorId: s.id, role: 'TX→RX', boardPin: `UART${i}` });
  });

  // --- SPI: bus + one CS each
  for (const s of sensors.filter((x) => x.iface === 'spi')) {
    if (board.spiBus.length === 0) {
      errors.push(`${s.id}: board has no SPI bus`);
      continue;
    }
    for (const pin of board.spiBus) assignments.push({ sensorId: s.id, role: 'SPI', boardPin: pin });
    takeDigital(s.id, 'CS');
  }

  // --- plain digital
  for (const s of sensors.filter((x) => x.iface === 'gpio-digital' || x.iface === 'pwm')) {
    const n = s.gpioCount ?? 1;
    const roles = n === 2 ? ['TRIG', 'ECHO'] : ['DATA'];
    for (let i = 0; i < n; i++) takeDigital(s.id, roles[i] ?? `IO${i}`);
    if (s.fiveVoltOutput && board.logicLevel === 3.3) {
      warnings.push(`${s.id}: 5V output into a 3.3V board — add the voltage divider from the parts list`);
    }
  }

  // --- supply and power budget
  for (const s of sensors) {
    if (!s.supply.some((v) => board.rails.includes(v))) {
      errors.push(`${s.id}: needs ${s.supply.join('/')}V, board rails are ${board.rails.join('/')}V`);
    }
  }
  const totalCurrentmA =
    sensors.reduce((a, s) => a + s.currentmA, 0) +
    autoAdded.reduce((a, id) => a + sensorById(id).currentmA, 0);
  if (totalCurrentmA > board.peripheralBudgetmA) {
    warnings.push(
      `sensor draw ~${totalCurrentmA} mA exceeds the ~${board.peripheralBudgetmA} mA peripheral budget — power heavy sensors from a separate 5V supply (common ground)`,
    );
  }

  return { boardId: board.id, assignments, autoAdded, warnings, errors, totalCurrentmA };
}

function hex(n: number): string {
  return '0x' + n.toString(16);
}
