/**
 * @file Circuit.ts
 * @brief Composition container owning all Wire and Gate objects and driving simulation.
 *
 * OOP Concepts Demonstrated: COMPOSITION & POLYMORPHISM
 * `Circuit` owns every `Wire` and `Gate` in the graph (matching C++ `std::map`
 * and `std::vector<std::shared_ptr<Gate>>`). Signal propagation calls
 * `gate.evaluate()` polymorphically across all gates without branching on type.
 */

import {
  CircuitInstabilityException,
  IllegalSignalStateException,
  MultipleDriverException,
  SimulatorException,
  UnconnectedPinException,
} from './Exceptions';
import type { Gate, GateTypeName } from './Gate';
import { LogicState } from './LogicState';
import type {
  FlipFlopTypeName,
  SequentialElement,
  SequentialEvaluationResult,
} from './SequentialElement';
import { Wire } from './Wire';

export interface ValidationWarning {
  readonly code: 'FLOATING_INPUT' | 'FLOATING_OUTPUT' | 'UNUSED_WIRE' | 'UNKNOWN_INIT';
  readonly wireName: string;
  readonly gateId?: string;
  readonly lineNumber?: number;
  readonly message: string;
}

export interface ClockEdgeResult {
  readonly cycle: number;
  readonly events: readonly SequentialEvaluationResult[];
  readonly warnings: readonly string[];
  readonly passes: number;
  readonly trace: readonly PropagationPass[];
  readonly snapshot: Readonly<Record<string, LogicState>>;
}

export interface WireChangeEvent {
  readonly gateId: string;
  readonly gateType: GateTypeName;
  readonly wireName: string;
  readonly previousState: LogicState;
  readonly nextState: LogicState;
}

export interface PropagationPass {
  readonly passNumber: number;
  readonly changes: readonly WireChangeEvent[];
  readonly snapshot: Readonly<Record<string, LogicState>>;
}

export interface SimulationResult {
  readonly passes: number;
  readonly converged: boolean;
  readonly trace: readonly PropagationPass[];
  readonly outputs: ReadonlyArray<{ readonly name: string; readonly state: LogicState }>;
}

export interface ValidateOptions {
  /** When true, throws UnconnectedPinException on floating wires instead of returning warnings. */
  readonly strict?: boolean;
}

export interface SimulateOptions {
  /** Maximum propagation passes before throwing CircuitInstabilityException (default 100). */
  readonly maxPasses?: number;
  /** Whether to capture full pass-by-pass wire snapshots for UI step-through. */
  readonly captureTrace?: boolean;
}

export class Circuit {
  readonly #wires = new Map<string, Wire>();
  readonly #gates: Gate[] = [];
  readonly #sequentialElements: SequentialElement[] = [];
  readonly #primaryInputs: string[] = [];
  readonly #primaryOutputs: string[] = [];
  #lastPassCount = 0;
  #clockCycle = 0;

  public static readonly DEFAULT_MAX_PASSES = 100;

  public addWire(name: string, declarationLine = 0): Wire {
    const existing = this.#wires.get(name);
    if (existing) {
      return existing;
    }
    const wire = new Wire(name, declarationLine);
    this.#wires.set(name, wire);
    return wire;
  }

  public getWire(name: string): Wire {
    const wire = this.#wires.get(name);
    if (!wire) {
      throw new SimulatorException(`Wire '${name}' does not exist in the circuit.`);
    }
    return wire;
  }

  public hasWire(name: string): boolean {
    return this.#wires.has(name);
  }

  public addGate(gate: Gate): void {
    for (const existing of this.#gates) {
      if (existing.getId() === gate.getId()) {
        throw new SimulatorException(`Duplicate gate ID '${gate.getId()}' in circuit.`);
      }
    }
    for (const existingFf of this.#sequentialElements) {
      if (existingFf.getId() === gate.getId()) {
        throw new SimulatorException(`Duplicate element ID '${gate.getId()}' in circuit.`);
      }
    }
    gate.getOutput().setDriver(true);
    this.#gates.push(gate);
  }

  public addSequentialElement(element: SequentialElement): void {
    for (const existingFf of this.#sequentialElements) {
      if (existingFf.getId() === element.getId()) {
        throw new SimulatorException(`Duplicate flip-flop ID '${element.getId()}' in circuit.`);
      }
    }
    for (const existingGate of this.#gates) {
      if (existingGate.getId() === element.getId()) {
        throw new SimulatorException(`Duplicate element ID '${element.getId()}' in circuit.`);
      }
    }
    element.getQWire().setDriver(true);
    element.getQnWire().setDriver(true);
    element.applyOutputs();
    this.#sequentialElements.push(element);
  }

  public getSequentialElement(id: string): SequentialElement | undefined {
    return this.#sequentialElements.find((ff) => ff.getId() === id);
  }

  public declareInput(name: string, declarationLine = 0): Wire {
    const wire = this.addWire(name, declarationLine);
    wire.setPrimaryInput(true);
    if (!this.#primaryInputs.includes(name)) {
      this.#primaryInputs.push(name);
    }
    return wire;
  }

  public declareOutput(name: string, declarationLine = 0): Wire {
    const wire = this.addWire(name, declarationLine);
    wire.setPrimaryOutput(true);
    if (!this.#primaryOutputs.includes(name)) {
      this.#primaryOutputs.push(name);
    }
    return wire;
  }

  public setInput(name: string, state: LogicState): void {
    const wire = this.#wires.get(name);
    if (!wire || !wire.isPrimaryInput()) {
      throw new IllegalSignalStateException(
        `Cannot set input: '${name}' is not a primary input.`
      );
    }
    wire.setState(state);
  }

  /** Resets all internal and output wires to UNKNOWN (optionally keeping primary inputs). */
  public resetAll(preserveInputs = false): void {
    for (const wire of this.#wires.values()) {
      if (preserveInputs && wire.isPrimaryInput()) {
        continue;
      }
      wire.reset();
    }
    for (const ff of this.#sequentialElements) {
      ff.reset();
    }
    this.#lastPassCount = 0;
    this.#clockCycle = 0;
  }

  /** Synchronizes every flip-flop's previous clock level to its clock wire's current state. */
  public syncAllClockBaselines(): void {
    for (const ff of this.#sequentialElements) {
      ff.syncClockBaseline();
    }
  }

  /** Restores clock tracking metadata after non-destructive analysis sweeps. */
  public restoreClockMetadata(prevClocks: readonly LogicState[], cycle: number): void {
    this.#clockCycle = cycle;
    for (let i = 0; i < this.#sequentialElements.length; i += 1) {
      const ff = this.#sequentialElements[i];
      if (!ff) {
        continue;
      }
      // Re-sync baseline to live wire state so next real edge triggers accurately
      void prevClocks[i];
      ff.syncClockBaseline();
    }
  }

  /**
   * Validates circuit topology and electrical rules:
   * 1. No wire has multiple driving sources (MultipleDriverException).
   * 2. Floating inputs/outputs either throw UnconnectedPinException (strict)
   *    or emit non-fatal warnings so UNKNOWN ('X') propagation can be visualized.
   * 3. No combinational feedback loops exist (3-color DFS -> CircuitInstabilityException).
   */
  public validate(options: ValidateOptions = {}): ValidationWarning[] {
    const strict = options.strict ?? false;
    const warnings: ValidationWarning[] = [];
    const firstDriver = new Map<string, string>();
    const consumedWires = new Set<string>();

    // Primary inputs act as signal drivers
    for (const inputName of this.#primaryInputs) {
      firstDriver.set(inputName, `primary input '${inputName}'`);
    }

    // Gate outputs act as signal drivers; check bus contention
    for (const gate of this.#gates) {
      const outName = gate.getOutput().getName();
      const existingDriver = firstDriver.get(outName);
      if (existingDriver) {
        throw new MultipleDriverException(
          `Wire '${outName}' has multiple drivers (driven by ${existingDriver} and gate '${gate.getId()}').`,
          outName,
          gate.getLineNumber()
        );
      }
      firstDriver.set(outName, `gate '${gate.getId()}'`);
    }

    // Flip-flop Q and Qn outputs act as signal drivers (and cut points for cycle detection)
    for (const ff of this.#sequentialElements) {
      const qName = ff.getQWire().getName();
      const qnName = ff.getQnWire().getName();
      const existingQ = firstDriver.get(qName);
      if (existingQ) {
        throw new MultipleDriverException(
          `Wire '${qName}' has multiple drivers (driven by ${existingQ} and ${ff.getTypeName()} '${ff.getId()}' Q).`,
          qName,
          ff.getLineNumber()
        );
      }
      firstDriver.set(qName, `${ff.getTypeName()} '${ff.getId()}' Q`);

      const existingQn = firstDriver.get(qnName);
      if (existingQn) {
        throw new MultipleDriverException(
          `Wire '${qnName}' has multiple drivers (driven by ${existingQn} and ${ff.getTypeName()} '${ff.getId()}' Qn).`,
          qnName,
          ff.getLineNumber()
        );
      }
      firstDriver.set(qnName, `${ff.getTypeName()} '${ff.getId()}' Qn`);
    }

    // Check gate input wires for floating pins
    for (const gate of this.#gates) {
      for (const inWire of gate.getInputs()) {
        const wireName = inWire.getName();
        consumedWires.add(wireName);
        if (!firstDriver.has(wireName)) {
          const message = `Input wire '${wireName}' of gate '${gate.getId()}' is floating (no driver; evaluates as UNKNOWN).`;
          if (strict) {
            throw new UnconnectedPinException(message, wireName, gate.getLineNumber());
          }
          warnings.push({
            code: 'FLOATING_INPUT',
            wireName,
            gateId: gate.getId(),
            lineNumber: gate.getLineNumber(),
            message,
          });
        }
      }
    }

    // Check flip-flop input and clock wires for floating pins
    for (const ff of this.#sequentialElements) {
      const pins = [...ff.getDataInputs(), ff.getClockWire()];
      for (const inWire of pins) {
        const wireName = inWire.getName();
        consumedWires.add(wireName);
        if (!firstDriver.has(wireName)) {
          const message = `Input wire '${wireName}' of ${ff.getTypeName()} '${ff.getId()}' is floating (no driver; evaluates as UNKNOWN).`;
          if (strict) {
            throw new UnconnectedPinException(message, wireName, ff.getLineNumber());
          }
          warnings.push({
            code: 'FLOATING_INPUT',
            wireName,
            gateId: ff.getId(),
            lineNumber: ff.getLineNumber(),
            message,
          });
        }
      }

      if (ff.getInitialState() === LogicState.UNKNOWN) {
        warnings.push({
          code: 'UNKNOWN_INIT',
          wireName: ff.getQWire().getName(),
          gateId: ff.getId(),
          lineNumber: ff.getLineNumber(),
          message: `Flip-flop '${ff.getId()}' (${ff.getTypeName()}) starts in UNKNOWN (X) state. Add 'INIT ${ff.getId()} 0' or 'INIT ${ff.getId()} 1' to initialize it.`,
        });
      }
    }

    // Check primary output wires for drivers
    for (const outName of this.#primaryOutputs) {
      if (!firstDriver.has(outName)) {
        const wire = this.#wires.get(outName);
        const line = wire?.getDeclarationLine();
        const message = `Primary output wire '${outName}' has no driving signal (remains UNKNOWN).`;
        if (strict) {
          throw new UnconnectedPinException(message, outName, line);
        }
        warnings.push({
          code: 'FLOATING_OUTPUT',
          wireName: outName,
          lineNumber: line,
          message,
        });
      }
    }

    // Check declared internal wires that are never connected to any gate input
    for (const [wireName, wire] of this.#wires.entries()) {
      if (
        !wire.isPrimaryInput() &&
        !wire.isPrimaryOutput() &&
        !firstDriver.has(wireName) &&
        !consumedWires.has(wireName)
      ) {
        warnings.push({
          code: 'UNUSED_WIRE',
          wireName,
          lineNumber: wire.getDeclarationLine(),
          message: `Declared wire '${wireName}' is unused.`,
        });
      }
    }

    // Detect combinational feedback loops via three-color DFS
    this.#detectCycles();

    return warnings;
  }

  /**
   * Executes multi-pass combinational signal propagation until all wires stabilize.
   * Ensures flip-flop Q/Qn outputs remain applied before settling downstream gates.
   * Throws CircuitInstabilityException if the circuit fails to converge within maxPasses.
   */
  public simulate(options: SimulateOptions = {}): SimulationResult {
    const maxPasses = options.maxPasses ?? Circuit.DEFAULT_MAX_PASSES;
    const captureTrace = options.captureTrace ?? true;
    const trace: PropagationPass[] = [];

    for (const ff of this.#sequentialElements) {
      ff.applyOutputs();
    }

    if (this.#gates.length === 0) {
      this.#lastPassCount = 0;
      return {
        passes: 0,
        converged: true,
        trace,
        outputs: this.getOutputs(),
      };
    }

    let passes = 0;
    while (true) {
      passes += 1;
      const changes: WireChangeEvent[] = [];

      for (const gate of this.#gates) {
        const outWire = gate.getOutput();
        const previousState = outWire.getState();
        const changed = gate.evaluate();
        if (changed) {
          changes.push({
            gateId: gate.getId(),
            gateType: gate.getTypeName(),
            wireName: outWire.getName(),
            previousState,
            nextState: outWire.getState(),
          });
        }
      }

      if (captureTrace) {
        trace.push({
          passNumber: passes,
          changes,
          snapshot: this.snapshotWires(),
        });
      }

      if (changes.length === 0) {
        this.#lastPassCount = passes;
        return {
          passes,
          converged: true,
          trace,
          outputs: this.getOutputs(),
        };
      }

      if (passes >= maxPasses) {
        throw new CircuitInstabilityException(
          `Circuit did not converge after ${passes} passes (possible oscillation or feedback loop).`
        );
      }
    }
  }

  /**
   * Returns all primary input wire names that directly drive at least one flip-flop CLK pin.
   */
  public getClockWireNames(): readonly string[] {
    const names = new Set<string>();
    for (const ff of this.#sequentialElements) {
      const clk = ff.getClockWire();
      if (clk.isPrimaryInput()) {
        names.add(clk.getName());
      }
    }
    return [...names];
  }

  /**
   * Sets all primary clock inputs to `state`, settles gates, and triggers two-phase
   * rising-edge evaluation (including ripple-clocked downstream flip-flops).
   */
  public setClock(state: LogicState, captureTrace = true): ClockEdgeResult {
    const clkNames = this.getClockWireNames();
    for (const name of clkNames) {
      const wire = this.#wires.get(name);
      if (wire && wire.isPrimaryInput()) {
        wire.setState(state);
      }
    }
    return this.#propagateClockEdges(captureTrace, state === LogicState.HIGH);
  }

  /**
   * Generates a rising edge on all primary clock inputs (sets LOW baseline if currently
   * not LOW, then transitions to HIGH and settles all synchronous & ripple flip-flops).
   */
  public clockTick(captureTrace = true): ClockEdgeResult {
    const clkNames = this.getClockWireNames();
    let needsLowPrep = false;
    for (const name of clkNames) {
      const wire = this.#wires.get(name);
      if (wire && wire.getState() !== LogicState.LOW) {
        needsLowPrep = true;
      }
    }
    if (needsLowPrep) {
      for (const name of clkNames) {
        const wire = this.#wires.get(name);
        if (wire && wire.isPrimaryInput()) {
          wire.setState(LogicState.LOW);
        }
      }
      this.simulate({ captureTrace: false });
      this.syncAllClockBaselines();
    }
    for (const name of clkNames) {
      const wire = this.#wires.get(name);
      if (wire && wire.isPrimaryInput()) {
        wire.setState(LogicState.HIGH);
      }
    }
    return this.#propagateClockEdges(captureTrace, true);
  }

  /** Convenience helper performing one full 0 -> 1 -> 0 clock pulse. */
  public pulseClock(captureTrace = true): ClockEdgeResult {
    const rising = this.clockTick(captureTrace);
    const clkNames = this.getClockWireNames();
    for (const name of clkNames) {
      const wire = this.#wires.get(name);
      if (wire && wire.isPrimaryInput()) {
        wire.setState(LogicState.LOW);
      }
    }
    // Falling edge: update prevClock baselines and settle any combinational logic gated by CLK
    for (const ff of this.#sequentialElements) {
      ff.commitEdge();
    }
    const fallSim = this.simulate({ captureTrace });
    return {
      ...rising,
      passes: rising.passes + fallSim.passes,
      snapshot: this.snapshotWires(),
    };
  }

  /** Used internally by StateTableGenerator to apply one rising edge cleanly. */
  public settleRisingEdgeForAnalysis(clockNames: ReadonlySet<string>): void {
    for (const name of clockNames) {
      const wire = this.#wires.get(name);
      if (wire && wire.isPrimaryInput()) {
        wire.setState(LogicState.HIGH);
      }
    }
    this.#propagateClockEdges(false, true);
  }

  /**
   * Two-phase rising-edge propagation loop:
   * 1. Sample inputs for EVERY flip-flop currently observing LOW -> HIGH.
   * 2. Commit all staged next states simultaneously (shift registers & sync counters).
   * 3. Settle combinational gates.
   * 4. Repeat only if committing step 2+3 created a new rising edge on a downstream
   *    ripple-clocked flip-flop (bounded by DEFAULT_MAX_PASSES).
   */
  #propagateClockEdges(captureTrace: boolean, incrementCycleIfTriggered: boolean): ClockEdgeResult {
    const allEvents: SequentialEvaluationResult[] = [];
    const warnings: string[] = [];
    const allTrace: PropagationPass[] = [];
    let totalPasses = 0;

    // Ensure combinational logic driving data inputs is settled before sampling the edge
    const preSim = this.simulate({ captureTrace: false });
    totalPasses += preSim.passes;

    const maxEdgeRounds = Math.max(8, this.#sequentialElements.length * 2 + 2);
    let triggeredAny = false;

    for (let round = 0; round < maxEdgeRounds; round += 1) {
      // Phase 1: sample all flip-flops that currently see a rising edge
      let roundTriggered = false;
      for (const ff of this.#sequentialElements) {
        if (ff.prepareEdge()) {
          roundTriggered = true;
        }
      }

      // Phase 2: commit all staged updates together before syncing non-triggered baselines
      for (const ff of this.#sequentialElements) {
        const event = ff.commitEdge(true);
        if (event) {
          allEvents.push(event);
          if (event.warning) {
            warnings.push(event.warning);
          }
        }
      }

      if (!roundTriggered) {
        // No rising edges left: sync remaining clock baselines (records falling edges cleanly)
        for (const ff of this.#sequentialElements) {
          ff.syncClockBaseline();
        }
        break;
      }

      triggeredAny = true;

      // Phase 3: settle combinational logic fed by updated Q/Qn outputs
      const postSim = this.simulate({ captureTrace });
      totalPasses += postSim.passes;
      if (captureTrace) {
        for (const p of postSim.trace) {
          allTrace.push({
            ...p,
            passNumber: allTrace.length + 1,
          });
        }
      }
    }

    if (triggeredAny && incrementCycleIfTriggered) {
      this.#clockCycle += 1;
    }

    return {
      cycle: this.#clockCycle,
      events: allEvents,
      warnings,
      passes: totalPasses,
      trace: allTrace,
      snapshot: this.snapshotWires(),
    };
  }

  public getClockCycle(): number {
    return this.#clockCycle;
  }

  public hasSequentialElements(): boolean {
    return this.#sequentialElements.length > 0;
  }

  public getSequentialElements(): readonly SequentialElement[] {
    return this.#sequentialElements;
  }

  public getSequentialCounts(): Readonly<Record<FlipFlopTypeName, number>> {
    const counts: Record<FlipFlopTypeName, number> = {
      DFF: 0,
      TFF: 0,
      JKFF: 0,
      SRFF: 0,
    };
    for (const ff of this.#sequentialElements) {
      counts[ff.getTypeName()] += 1;
    }
    return counts;
  }

  /** Creates an immutable snapshot of all current wire states. */
  public snapshotWires(): Readonly<Record<string, LogicState>> {
    const snap: Record<string, LogicState> = {};
    for (const [name, wire] of this.#wires.entries()) {
      snap[name] = wire.getState();
    }
    return snap;
  }

  public getLastPassCount(): number {
    return this.#lastPassCount;
  }

  public getOutputs(): ReadonlyArray<{ readonly name: string; readonly state: LogicState }> {
    return this.#primaryOutputs.map((name) => ({
      name,
      state: this.#wires.get(name)?.getState() ?? LogicState.UNKNOWN,
    }));
  }

  public getPrimaryInputs(): readonly string[] {
    return this.#primaryInputs;
  }

  public getPrimaryOutputs(): readonly string[] {
    return this.#primaryOutputs;
  }

  public getWires(): ReadonlyMap<string, Wire> {
    return this.#wires;
  }

  public getGates(): readonly Gate[] {
    return this.#gates;
  }

  /** Returns the gate count grouped by GateTypeName. */
  public getGateCounts(): Readonly<Record<GateTypeName, number>> {
    const counts: Record<GateTypeName, number> = {
      AND: 0,
      OR: 0,
      NOT: 0,
      NAND: 0,
      NOR: 0,
      XOR: 0,
      XNOR: 0,
    };
    for (const gate of this.#gates) {
      counts[gate.getTypeName()] += 1;
    }
    return counts;
  }

  /** Three-color DFS (WHITE=0, GRAY=1, BLACK=2) over the gate dependency graph. */
  #detectCycles(): void {
    const numGates = this.#gates.length;
    if (numGates === 0) {
      return;
    }

    const wireProducer = new Map<string, number>();
    for (let i = 0; i < numGates; i += 1) {
      const gate = this.#gates[i];
      if (gate) {
        wireProducer.set(gate.getOutput().getName(), i);
      }
    }

    const adjacency: number[][] = Array.from({ length: numGates }, () => []);
    for (let consumerIdx = 0; consumerIdx < numGates; consumerIdx += 1) {
      const gate = this.#gates[consumerIdx];
      if (!gate) {
        continue;
      }
      for (const inWire of gate.getInputs()) {
        const producerIdx = wireProducer.get(inWire.getName());
        if (producerIdx !== undefined) {
          adjacency[producerIdx]?.push(consumerIdx);
        }
      }
    }

    const WHITE = 0;
    const GRAY = 1;
    const BLACK = 2;
    const colors = new Int8Array(numGates).fill(WHITE);
    const stack: number[] = [];

    const dfs = (u: number): void => {
      colors[u] = GRAY;
      stack.push(u);

      const neighbors = adjacency[u] ?? [];
      for (const v of neighbors) {
        if (colors[v] === GRAY) {
          const cycleStart = stack.indexOf(v);
          const cycleIds = stack
            .slice(cycleStart)
            .map((idx) => this.#gates[idx]?.getId() ?? `?`);
          const startGate = this.#gates[v];
          cycleIds.push(startGate?.getId() ?? `?`);
          throw new CircuitInstabilityException(
            `Combinational feedback loop detected: ${cycleIds.join(' -> ')}`,
            cycleIds,
            startGate?.getLineNumber()
          );
        }
        if (colors[v] === WHITE) {
          dfs(v);
        }
      }

      stack.pop();
      colors[u] = BLACK;
    };

    for (let i = 0; i < numGates; i += 1) {
      if (colors[i] === WHITE) {
        dfs(i);
      }
    }
  }
}
