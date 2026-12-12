# sensor-forge

A deterministic planning studio for small-computer sensor projects. Describe
what you want to measure, and it walks the design step by step and generates
the build artifacts: parts list, wiring diagram, node firmware scaffolding,
network plan, and an assembly guide.

No model calls, no network access at plan time — every output is a pure
function of the project spec and the parts catalog, so plans are reproducible
and diff cleanly in git.

## What it does today

- **Catalog** — Raspberry Pi 5/4/Zero 2 W, Arduino Uno, ESP32 DevKit, and a
  starter set of sensors (environment, temperature probes, particulate,
  GPS, magnetometer, rain/wind, soil, sound, ultrasonic ranging).
- **Guided planning** (`src/planner/wizard.ts`) — ordered steps
  (goal → environment → measurements → nodes → network → review), each
  validating the spec and pointing at what is missing; sensor and board
  suggestions driven by the catalog, not guesswork.
- **Pin-assignment solver** (`src/wiring/assign.ts`) — shared I2C/one-wire/SPI
  buses, I2C address-conflict resolution via alternate addresses, UART
  capacity checks, automatic ADS1115 insertion for analog sensors on
  ADC-less boards, voltage-level and power-budget warnings.
- **Generators** — consolidated BOM (`bom.md`), wiring diagram (`wiring.svg`),
  per-node Python collector or Arduino sketch, static-IP/MQTT network plan
  with `mosquitto.conf`, and a per-node build guide in a strict
  parts/tools/warnings/steps markdown convention.

## Try it

```bash
npm install
npm test
npx tsx src/cli.ts plan examples/backyard-weather.json -o out/
npx tsx src/cli.ts check examples/driveway-traffic.json
npx tsx src/cli.ts catalog
```

## Roadmap

- Web UI for the wizard with live wiring preview
- Parametric enclosure generation (OpenSCAD) sized from the parts on a node
- Breadboard-level diagram fidelity (module pinouts, not just board pins)
- Data-side scaffolding: collector service, retention, CSV export
- Catalog growth and a contribution format for new boards/sensors

MIT licensed.
