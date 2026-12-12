import type { Sensor } from '../types.js';

export const SENSORS: Sensor[] = [
  {
    id: 'bme280',
    name: 'BME280 environment sensor',
    measures: ['temperature', 'humidity', 'pressure'],
    iface: 'i2c',
    supply: [3.3],
    currentmA: 1,
    i2cAddresses: [0x76, 0x77],
    drivers: { python: 'bme280', arduino: 'Adafruit_BME280' },
  },
  {
    id: 'ds18b20',
    name: 'DS18B20 waterproof temperature probe',
    measures: ['temperature'],
    iface: 'onewire',
    supply: [3.3, 5],
    currentmA: 2,
    extras: [{ part: 'Resistor 4.7 kΩ', qty: 1, note: 'one-wire bus pull-up (one per bus)' }],
    drivers: { python: 'w1thermsensor', arduino: 'DallasTemperature' },
    outdoorRated: true,
  },
  {
    id: 'dht22',
    name: 'DHT22 temperature/humidity sensor',
    measures: ['temperature', 'humidity'],
    iface: 'gpio-digital',
    supply: [3.3, 5],
    currentmA: 3,
    extras: [{ part: 'Resistor 10 kΩ', qty: 1, note: 'data-line pull-up' }],
    drivers: { python: 'adafruit-circuitpython-dht', arduino: 'DHT sensor library' },
  },
  {
    id: 'sds011',
    name: 'SDS011 particulate matter sensor',
    measures: ['pm2.5', 'pm10', 'air quality'],
    iface: 'uart',
    supply: [5],
    currentmA: 80,
    drivers: { python: 'py-sds011', arduino: 'SdsDustSensor' },
  },
  {
    id: 'neo6m',
    name: 'NEO-6M GPS module',
    measures: ['position', 'time'],
    iface: 'uart',
    supply: [3.3, 5],
    currentmA: 45,
    drivers: { python: 'pynmea2', arduino: 'TinyGPSPlus' },
  },
  {
    id: 'hcsr04',
    name: 'HC-SR04 ultrasonic distance sensor',
    measures: ['distance', 'presence', 'traffic count'],
    iface: 'gpio-digital',
    supply: [5],
    currentmA: 15,
    gpioCount: 2,
    fiveVoltOutput: true,
    drivers: { python: 'gpiozero', arduino: 'NewPing' },
  },
  {
    id: 'tsl2561',
    name: 'TSL2561 light sensor',
    measures: ['light', 'illuminance'],
    iface: 'i2c',
    supply: [3.3],
    currentmA: 1,
    i2cAddresses: [0x39, 0x29, 0x49],
    drivers: { python: 'adafruit-circuitpython-tsl2561', arduino: 'Adafruit_TSL2561' },
  },
  {
    id: 'rm3100',
    name: 'RM3100 magnetometer',
    measures: ['magnetic field'],
    iface: 'i2c',
    supply: [3.3],
    currentmA: 5,
    i2cAddresses: [0x20, 0x21, 0x22, 0x23],
    drivers: { python: 'smbus2', arduino: 'RM3100 (SPI/I2C template)' },
  },
  {
    id: 'anemometer-pulse',
    name: 'Cup anemometer (pulse output)',
    measures: ['wind speed'],
    iface: 'gpio-digital',
    supply: [3.3, 5],
    currentmA: 1,
    drivers: { python: 'gpiozero', arduino: 'attachInterrupt template' },
    outdoorRated: true,
  },
  {
    id: 'rain-tipping',
    name: 'Tipping-bucket rain gauge',
    measures: ['rainfall'],
    iface: 'gpio-digital',
    supply: [3.3, 5],
    currentmA: 1,
    drivers: { python: 'gpiozero', arduino: 'attachInterrupt template' },
    outdoorRated: true,
  },
  {
    id: 'soil-cap',
    name: 'Capacitive soil moisture probe',
    measures: ['soil moisture'],
    iface: 'gpio-analog',
    supply: [3.3],
    currentmA: 5,
    drivers: { python: 'ads1115 channel read', arduino: 'analogRead template' },
    outdoorRated: true,
  },
  {
    id: 'ky038',
    name: 'KY-038 sound level module',
    measures: ['sound level', 'loudness'],
    iface: 'gpio-analog',
    supply: [3.3, 5],
    currentmA: 1,
    drivers: { python: 'ads1115 channel read', arduino: 'analogRead template' },
  },
  {
    id: 'ads1115',
    name: 'ADS1115 16-bit ADC (I2C)',
    measures: ['analog conversion'],
    iface: 'i2c',
    supply: [3.3, 5],
    currentmA: 1,
    i2cAddresses: [0x48, 0x49, 0x4a, 0x4b],
    drivers: { python: 'adafruit-circuitpython-ads1x15', arduino: 'Adafruit_ADS1X15' },
  },
];

export function sensorById(id: string): Sensor {
  const s = SENSORS.find((x) => x.id === id);
  if (!s) throw new Error(`unknown sensor: ${id}`);
  return s;
}

/** Wizard helper: which catalog sensors cover a requested measurement? */
export function sensorsForMeasure(measure: string): Sensor[] {
  const m = measure.trim().toLowerCase();
  return SENSORS.filter((s) => s.id !== 'ads1115' && s.measures.some((x) => x.includes(m) || m.includes(x)));
}
