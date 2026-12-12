import type { Board } from '../types.js';

/** Peripheral budgets are deliberately conservative estimates of what the
 * stock supply can spare after the board itself; the planner warns, a human
 * decides. */
export const BOARDS: Board[] = [
  {
    id: 'rpi5',
    name: 'Raspberry Pi 5',
    family: 'raspberry-pi',
    runtime: 'linux-python',
    logicLevel: 3.3,
    rails: [3.3, 5],
    radios: ['wifi', 'ble', 'ethernet'],
    digitalPins: ['GPIO5', 'GPIO6', 'GPIO13', 'GPIO16', 'GPIO17', 'GPIO22', 'GPIO23', 'GPIO24', 'GPIO25', 'GPIO26', 'GPIO27'],
    analogPins: [],
    uartCount: 1,
    i2cBus: ['GPIO2 (SDA1)', 'GPIO3 (SCL1)'],
    spiBus: ['GPIO10 (MOSI)', 'GPIO9 (MISO)', 'GPIO11 (SCLK)'],
    onewirePin: 'GPIO4',
    peripheralBudgetmA: 1000,
  },
  {
    id: 'rpi4b',
    name: 'Raspberry Pi 4 Model B',
    family: 'raspberry-pi',
    runtime: 'linux-python',
    logicLevel: 3.3,
    rails: [3.3, 5],
    radios: ['wifi', 'ble', 'ethernet'],
    digitalPins: ['GPIO5', 'GPIO6', 'GPIO13', 'GPIO16', 'GPIO17', 'GPIO22', 'GPIO23', 'GPIO24', 'GPIO25', 'GPIO26', 'GPIO27'],
    analogPins: [],
    uartCount: 1,
    i2cBus: ['GPIO2 (SDA1)', 'GPIO3 (SCL1)'],
    spiBus: ['GPIO10 (MOSI)', 'GPIO9 (MISO)', 'GPIO11 (SCLK)'],
    onewirePin: 'GPIO4',
    peripheralBudgetmA: 800,
  },
  {
    id: 'rpizero2w',
    name: 'Raspberry Pi Zero 2 W',
    family: 'raspberry-pi',
    runtime: 'linux-python',
    logicLevel: 3.3,
    rails: [3.3, 5],
    radios: ['wifi', 'ble'],
    digitalPins: ['GPIO5', 'GPIO6', 'GPIO13', 'GPIO16', 'GPIO17', 'GPIO22', 'GPIO23', 'GPIO24', 'GPIO25', 'GPIO26', 'GPIO27'],
    analogPins: [],
    uartCount: 1,
    i2cBus: ['GPIO2 (SDA1)', 'GPIO3 (SCL1)'],
    spiBus: ['GPIO10 (MOSI)', 'GPIO9 (MISO)', 'GPIO11 (SCLK)'],
    onewirePin: 'GPIO4',
    peripheralBudgetmA: 500,
  },
  {
    id: 'arduino-uno-r3',
    name: 'Arduino Uno R3',
    family: 'arduino',
    runtime: 'arduino-cpp',
    logicLevel: 5,
    rails: [3.3, 5],
    radios: [],
    digitalPins: ['D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9'],
    analogPins: ['A0', 'A1', 'A2', 'A3'],
    uartCount: 1, // shared with USB — the planner warns
    i2cBus: ['A4 (SDA)', 'A5 (SCL)'],
    spiBus: ['D11 (MOSI)', 'D12 (MISO)', 'D13 (SCK)'],
    onewirePin: 'D2',
    peripheralBudgetmA: 400,
  },
  {
    id: 'esp32-devkit',
    name: 'ESP32 DevKit V1',
    family: 'esp32',
    runtime: 'arduino-cpp',
    logicLevel: 3.3,
    rails: [3.3, 5],
    radios: ['wifi', 'ble'],
    digitalPins: ['GPIO4', 'GPIO5', 'GPIO13', 'GPIO14', 'GPIO16', 'GPIO17', 'GPIO18', 'GPIO19', 'GPIO23', 'GPIO25', 'GPIO26', 'GPIO27'],
    analogPins: ['GPIO32', 'GPIO33', 'GPIO34', 'GPIO35', 'GPIO36', 'GPIO39'],
    uartCount: 2,
    i2cBus: ['GPIO21 (SDA)', 'GPIO22 (SCL)'],
    spiBus: ['GPIO23 (MOSI)', 'GPIO19 (MISO)', 'GPIO18 (SCLK)'],
    onewirePin: 'GPIO15',
    peripheralBudgetmA: 300,
  },
];

export function boardById(id: string): Board {
  const b = BOARDS.find((x) => x.id === id);
  if (!b) throw new Error(`unknown board: ${id}`);
  return b;
}
