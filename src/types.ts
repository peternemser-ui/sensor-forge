/** Core data model. Everything downstream (wiring, BOM, codegen, guides) is a
 * pure function of these types — no network, no randomness, no model calls. */

export type Iface =
  | 'i2c'
  | 'spi'
  | 'uart'
  | 'onewire'
  | 'gpio-digital'
  | 'gpio-analog'
  | 'pwm';

export type Radio = 'wifi' | 'ble' | 'ethernet';
export type Runtime = 'linux-python' | 'arduino-cpp';

export interface Board {
  id: string;
  name: string;
  family: 'raspberry-pi' | 'arduino' | 'esp32';
  runtime: Runtime;
  /** Logic-level voltage of GPIO. */
  logicLevel: 3.3 | 5;
  /** Rails the board can source for peripherals. */
  rails: Array<3.3 | 5>;
  radios: Radio[];
  /** Named digital pins free for sensor use (buses excluded). */
  digitalPins: string[];
  /** Named analog-capable pins; empty = no ADC on board. */
  analogPins: string[];
  /** Hardware UARTs available to sensors. */
  uartCount: number;
  /** Pin names of the shared I2C bus, e.g. ['SDA','SCL']; empty = none. */
  i2cBus: string[];
  /** SPI bus pins (without CS), e.g. ['MOSI','MISO','SCLK']. */
  spiBus: string[];
  /** Designated one-wire data pin. */
  onewirePin: string;
  /** Rough current available to peripherals in mA before an external supply is needed. */
  peripheralBudgetmA: number;
}

export interface ExtraPart {
  part: string;
  qty: number;
  note: string;
}

export interface Sensor {
  id: string;
  name: string;
  /** What it measures — matched against wizard answers. */
  measures: string[];
  iface: Iface;
  /** Supply voltage(s) the module accepts. */
  supply: Array<3.3 | 5>;
  /** Worst-case draw in mA. */
  currentmA: number;
  /** Digital pins consumed when iface is gpio-digital (default 1). */
  gpioCount?: number;
  /** Possible I2C addresses, first is default. */
  i2cAddresses?: number[];
  /** Companion parts always needed (pull-ups, dividers…). */
  extras?: ExtraPart[];
  /** True if the module's output pin is 5V-level (needs care on 3.3V boards). */
  fiveVoltOutput?: boolean;
  drivers: { python?: string; arduino?: string };
  outdoorRated?: boolean;
}

export interface NodeSpec {
  id: string;
  boardId: string;
  sensorIds: string[];
  link: 'wifi' | 'ethernet';
}

export interface ProjectSpec {
  name: string;
  useCase: string;
  environment: 'indoor' | 'outdoor';
  nodes: NodeSpec[];
  network: {
    transport: 'mqtt' | 'http';
    /** Base /24 network, e.g. '192.168.50'. */
    subnet: string;
  };
}

export interface PinAssignment {
  sensorId: string;
  role: string; // e.g. 'SDA', 'TRIG', 'CS', 'DATA', 'A0 (ADS1115)'
  boardPin: string;
}

export interface WiringPlan {
  boardId: string;
  assignments: PinAssignment[];
  /** Sensors added automatically (e.g. ADS1115 for analog on a Pi). */
  autoAdded: string[];
  warnings: string[];
  errors: string[];
  totalCurrentmA: number;
}

export interface BomLine {
  part: string;
  qty: number;
  note: string;
}
