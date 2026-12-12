import type { Board, PinAssignment, Sensor, WiringPlan } from '../types.js';
import { sensorById } from '../catalog/sensors.js';

/** Deterministic pin allocation. Buses are shared, address conflicts resolved
 * from each sensor's alternative-address list, analog sensors on ADC-less
 * boards get an ADS1115 added automatically. Problems the solver cannot fix
 * become errors; judgment calls become warnings. */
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

  // --- analog sensors: direct pins, or an auto-added ADS1115 over I2C
  const analogSensors = sensors.filter((s) => s.iface === 'gpio-analog');
  let adsChannels = 0;
  for (const s of analogSensors) {
    if (freeAnalog.length > 0) {
      assignments.push({ sensorId: s.id, role: 'AOUT', boardPin: freeAnalog.shift()! });
    } else {
      if (adsChannels % 4 === 0) {
        autoAdded.push('ads1115');
        if (adsChannels > 0) warnings.push('second ADS1115 added at address 0x49');
      }
      assignments.push({
        sensorId: s.id,
        role: 'AOUT',
        boardPin: `ADS1115 #${Math.floor(adsChannels / 4) + 1} ch A${adsChannels % 4}`,
      });
      adsChannels++;
    }
  }

  // --- I2C: shared bus, address bookkeeping
  const i2cSensors = [...sensors.filter((s) => s.iface === 'i2c')];
  for (let i = 0; i < autoAdded.length; i++) i2cSensors.push(sensorById('ads1115'));
  if (i2cSensors.length > 0 && board.i2cBus.length === 0) {
    errors.push('board has no I2C bus');
  } else {
    const used = new Set<number>();
    for (const s of i2cSensors) {
      const addr = (s.i2cAddresses ?? []).find((a) => !used.has(a));
      if (addr === undefined && (s.i2cAddresses ?? []).length > 0) {
        errors.push(`${s.id}: all I2C addresses (${s.i2cAddresses!.map(hex).join(', ')}) already in use`);
        continue;
      }
      if (addr !== undefined) {
        used.add(addr);
        if (addr !== s.i2cAddresses![0]) {
          warnings.push(`${s.id}: default address taken — strap it to ${hex(addr)}`);
        }
      }
      for (const pin of board.i2cBus) {
        assignments.push({ sensorId: s.id, role: pin.includes('SDA') ? 'SDA' : 'SCL', boardPin: pin });
      }
      if (addr !== undefined) {
        assignments.push({ sensorId: s.id, role: 'ADDR', boardPin: hex(addr) });
      }
    }
  }

  // --- one-wire: one shared data pin for every probe
  const onewire = sensors.filter((s) => s.iface === 'onewire');
  for (const s of onewire) {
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
  const spi = sensors.filter((s) => s.iface === 'spi');
  for (const s of spi) {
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

  // --- supply sanity
  for (const s of sensors) {
    if (!s.supply.some((v) => board.rails.includes(v))) {
      errors.push(`${s.id}: needs ${s.supply.join('/')}V, board rails are ${board.rails.join('/')}V`);
    }
  }
  const totalCurrentmA =
    sensors.reduce((a, s) => a + s.currentmA, 0) + autoAdded.length * sensorById('ads1115').currentmA;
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
