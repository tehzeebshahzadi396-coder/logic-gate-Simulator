# Digital Circuit & Logic Gate Simulator

Interactive visual frontend companion for the **Digital Circuit & Logic Gate Simulator** (**Object Oriented Programming Language – CSC241**).

The original C++17 / STL simulation engine lives in [`logic_simulator/`](logic_simulator/). This web frontend mirrors that exact object-oriented architecture in strict TypeScript (`src/engine/`) completely decoupled from the React/SVG UI, and extends it with **rising-edge sequential logic (flip-flops and clocks)**.

---

## Quick Start

```bash
npm install
npm run dev
```

### Additional Scripts

| Command | Description |
|---|---|
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the Vitest unit & integration test suite |
| `npm run typecheck` | Run strict TypeScript type-checking (`noEmit`) |

---

## Features

- **Live Netlist Editor**: Line-numbered, syntax-highlighted editor for `.netlist` files with debounced live parsing, error-line highlighting, `.netlist` file upload, and save/download support.
- **Interactive SVG Circuit Schematic**:
  - Automatic left-to-right topological layering with barycenter ordering and feedback return rails.
  - Standard ANSI/IEEE logic gate symbols (`AND`, `OR`, `NOT`, `NAND`, `NOR`, `XOR`, `XNOR`).
  - Flip-flop blocks (`DFF`, `TFF`, `JKFF`, `SRFF`) with labeled pins, IEEE clock edge triangle marker, live centered `Q` readout, and edge-capture flash highlights.
  - Orthogonal wire routing with junction dots, hover tooltips, zoom/pan controls, and automatic fit-to-view.
  - Clickable primary input toggle switches (`0` / `1`) and glowing primary output LED indicators.
  - Three-valued wire styling: **HIGH (1)** green glow, **LOW (0)** slate-blue, **UNKNOWN (X)** amber dashed.
- **Clock Controls (Sequential Circuits)**:
  - Manual **CLK** toggle switch (`0` / `1`)
  - **Pulse** button (`0 → 1 → 0` full cycle)
  - **Step** button (single rising edge `LOW → HIGH`)
  - **Auto** clock Play/Pause with adjustable speed slider (`0.5 Hz` – `4.0 Hz`)
  - Live clock **Cycle** counter
- **Inspector Tabs**:
  - **Truth / State Table**: Exhaustive $2^N$ truth table with CSV export and $N > 10$ safety guard for combinational circuits; **State Transition Table** (`Present | Inputs | Next`) plus standard flip-flop **Characteristic Tables** for sequential circuits.
  - **Signal Trace**: Multi-pass combinational propagation log with interactive step-through playback, plus **Clock Edge Log** listing cycle numbers, flip-flop state transitions, and SR warnings.
  - **Waveform**: Live SVG logic-analyzer timing diagram tracking `CLK`, inputs, and all `Q` outputs over recent clock cycles, with a clickable/hoverable time cursor.
  - **Circuit Info**: Gate and flip-flop counts by type, full element lists, wire roles, and live values.
  - **OOP Concepts**: Card-based viva reference mapping each OOP pillar (including `SequentialElement`) to the engine classes and code snippets.
- **Collapsible Diagnostics Console**: Color-coded terminal log (`error`, `warning`, `success`, `info`) with clickable line links, plus friendly warnings for sequential feedback loops, `UNKNOWN` flip-flop initial states, and invalid SR (`S=1, R=1`) inputs.
- **Themes & Shortcuts**: Dark (default) and light themes persisted locally; `Ctrl+Enter` runs simulation, `Ctrl+S` saves the `.netlist` file.

---

## Netlist Grammar

```text
# Comment lines start with '#'
INPUT <id1> [<id2> ...]
OUTPUT <id1> [<id2> ...]
WIRE <id1> [<id2> ...]

# Combinational gates (last token is always the output wire)
GATE <TYPE> <ID> <INPUT1> [<INPUT2> ...] <OUTPUT>

# Rising-edge-triggered flip-flops (CLK must be declared as INPUT or driven by a wire)
DFF  <id> <D> <CLK> <Q> <Qn>
TFF  <id> <T> <CLK> <Q> <Qn>
JKFF <id> <J> <K> <CLK> <Q> <Qn>
SRFF <id> <S> <R> <CLK> <Q> <Qn>

# Optional initial flip-flop state (defaults to UNKNOWN 'X' if omitted)
INIT <ffId> 0|1
```

- Supported gate types: `AND`, `OR`, `NOT`, `NAND`, `NOR`, `XOR`, `XNOR`. (`NOT` takes 1 input; others take 2+.)
- Supported flip-flop types: `DFF`, `TFF`, `JKFF`, `SRFF` (all rising-edge triggered, always two outputs `Q` then `Qn`).
- Feedback passing through a flip-flop is **valid** (flip-flop outputs act as topological cut points).
- Combinational feedback passing solely through gates throws `CircuitInstabilityException`.
- Identifiers must start with a letter or underscore and contain only letters, digits, or underscores.

### Flip-Flop Characteristic Behavior (Rising Edge ↑)

| Type | Inputs | `Q(next)` | Behavior |
|---|---|---|---|
| **DFF** | `D=0` / `D=1` / `D=X` | `0` / `1` / `X` | Captures `D` |
| **TFF** | `T=0` / `T=1` / `T=X` | `Q` / `Q'` / `X` | Holds / Toggles |
| **JKFF** | `00` / `01` / `10` / `11` | `Q` / `0` / `1` / `Q'` | Hold / Reset / Set / Toggle |
| **SRFF** | `00` / `01` / `10` / `11` | `Q` / `0` / `1` / `X` | Hold / Reset / Set / **Invalid** (warning) |

> Two-phase synchronous update: on each clock edge, the engine samples **all** flip-flop inputs before committing any output change, ensuring shift registers and synchronous counters update cleanly. Downstream ripple-clocked flip-flops then propagate in subsequent edge rounds.

---

## Sample Circuits (19 total)

All sample `.netlist` files live in `src/samples/` and are grouped in the top bar dropdown by category:

### Basic
1. **3-Bit Even Parity Checker** (`parity_checker.netlist`)
2. **Majority Voter (3 inputs)** (`majority_voter.netlist`)

### Arithmetic
3. **Half Adder** (`half_adder.netlist`)
4. **Full Adder** (`full_adder.netlist`)
5. **Half Subtractor** (`half_subtractor.netlist`)
6. **Full Subtractor** (`full_subtractor.netlist`)
7. **4-Bit Carry Adder** (`carry_adder_4bit.netlist`)

### Combinational
8. **2:1 Multiplexer** (`mux_2to1.netlist`)
9. **4-to-1 Multiplexer** (`mux_4to1.netlist`)
10. **2-to-4 Decoder** (`decoder_2to4.netlist`)
11. **2-Bit Comparator** (`comparator_2bit.netlist`)

### Sequential
12. **D Flip-Flop** (`dff.netlist`)
13. **T Flip-Flop** (`tff.netlist`)
14. **JK Flip-Flop** (`jkff.netlist`)
15. **4-Bit Shift Register** (`shift_register_4bit.netlist`) — SIPO using 4 `DFF`s
16. **2-Bit Sync Up Counter** (`counter_2bit_sync.netlist`) — counts `0→1→2→3→0`
17. **4-Bit Ripple Counter** (`counter_4bit_ripple.netlist`) — asynchronous counter `0..15→0`
18. **Frequency Divider (÷2 / ÷4)** (`freq_divider.netlist`)
19. **SR Latch (NOR)** (`sr_latch.netlist`) — unclocked feedback loop demo handled gracefully via `CircuitInstabilityException`

---

## OOP Concept Mapping

| OOP Concept | C++17 Engine | TypeScript Engine | Role |
|---|---|---|---|
| **Encapsulation** | `Wire.h` / `Wire.cpp` | `src/engine/Wire.ts` | Private fields (`#state`, `#name`, `#hasDriver`) with dirty-flag `setState()` |
| **Abstraction** | `Gate.h` | `src/engine/Gate.ts`, `src/engine/SequentialElement.ts` | Abstract base classes `Gate` (`compute()` / `evaluate()`) and `SequentialElement` (`nextState()` / two-phase edge update) |
| **Inheritance** | `Gates.h` / `Gates.cpp` | `src/engine/Gates.ts`, `src/engine/FlipFlops.ts` | 7 concrete `Gate` subclasses + 4 rising-edge flip-flop subclasses (`DFlipFlop`, `TFlipFlop`, `JKFlipFlop`, `SRFlipFlop`) |
| **Polymorphism** | `Circuit.cpp` | `src/engine/Circuit.ts` | Evaluates heterogeneous `Gate[]` and `SequentialElement[]` uniformly |
| **Composition** | `Circuit.h` | `src/engine/Circuit.ts` | Owns all `Wire`, `Gate`, and `SequentialElement` instances; drives validation, cut-point cycle detection, multi-pass settling, and clock edges |
| **Exception Handling** | `Exceptions.h` / `NetlistParser.cpp` | `src/engine/Exceptions.ts` | Custom error hierarchy (`NetlistParseException`, `UnknownGateTypeException`, `MultipleDriverException`, `UnconnectedPinException`, `CircuitInstabilityException`) |

---

## Project Structure

```text
src/
├── engine/       # Pure TypeScript OOP simulation engine (Gates, Flip-Flops, Parser, Truth/State tables)
├── components/   # React UI components, ANSI/IEEE SVG symbols, ClockControlsBar, WaveformTab, StateTableTab
├── hooks/        # Debounced simulator hook (clock, waveform, trace) & theme hook
├── samples/      # 19 bundled .netlist sample circuits (Basic, Arithmetic, Combinational, Sequential)
└── utils/        # Topological layout/router (gates + flip-flops + feedback rails), highlighter, file I/O, OOP cards
tests/
├── engine.test.ts     # 34 tests: gates, UNKNOWN logic, parser errors, all 12 combinational/latch samples
└── sequential.test.ts # 17 tests: D/T/JK/SR flip-flops, SR invalid warning, shift register, counters, divider, parser rules
```

---

## Screenshots

> *Add screenshots of the running simulator here (e.g., Full Adder schematic, Truth Table view, 4-Bit Ripple Counter with Clock Controls & Waveform diagram, and Light Mode).*
