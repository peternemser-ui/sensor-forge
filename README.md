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
- **Constraint solver — the core** (`src/wiring/solver.ts`) — I2C address
  placement is a real constraint-satisfaction problem: every device needs a
  unique address per bus segment, devices offer limited alternates, and
  TCA9548A multiplexers add segments while consuming root addresses that can
  collide with sensor alternates. The solver searches placements by
  deterministic backtracking (most-constrained-first, bounded at 200k nodes)
  and either returns a valid placement or proves the design infeasible with a
  reason. Scale target: 32+ I2C devices across an auto-built mux tree solve
  in milliseconds. An independent invariant verifier (`verifySolution`)
  checks any placement — solver output or hand-written — and the test suite
  runs it against a corpus of known-valid and known-infeasible designs
  (`test/solver.test.ts`), including the mux-range collision case that
  defeats first-fit allocation.
- **Node planner** (`src/wiring/assign.ts`) — wraps the solver with the rest
  of the electrical rules: shared one-wire buses, UART capacity, SPI
  chip-selects, automatic ADS1115 insertion for analog sensors on ADC-less
  boards, supply-rail checks, voltage-level and power-budget warnings.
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
