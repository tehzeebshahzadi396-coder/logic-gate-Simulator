/**
 * @file SequentialElement.ts
 * @brief Abstract base class for rising-edge-triggered sequential storage elements (flip-flops).
 *
 * OOP Concepts Demonstrated: ABSTRACTION, ENCAPSULATION, & TEMPLATE METHOD PATTERN
 * Kept distinct from combinational `Gate` while exposing the same clean OOP design:
 * - Private `#state`, `#prevClock`, and `#pendingState` encapsulate internal memory.
 * - Subclasses override pure `nextState(inputStates)` to define D, T, JK, or SR behavior.
 * - Two-phase `prepareEdge()` -> `commitEdge()` ensures synchronous flip-flops sharing a
 *   clock edge sample pre-edge wire values before any output mutates.
 */

import { LogicState, logicNot } from './LogicState';
import type { Wire } from './Wire';

export type FlipFlopTypeName = 'DFF' | 'TFF' | 'JKFF' | 'SRFF';

export interface CharacteristicRow {
  readonly inputs: readonly string[];
  readonly nextQ: string;
  readonly description: string;
}

export interface SequentialEvaluationResult {
  readonly id: string;
  readonly type: FlipFlopTypeName;
  readonly previousState: LogicState;
  readonly nextState: LogicState;
  readonly changed: boolean;
  readonly warning?: string;
}

export abstract class SequentialElement {
  readonly #id: string;
  readonly #dataInputs: readonly Wire[];
  readonly #clockWire: Wire;
  readonly #qWire: Wire;
  readonly #qnWire: Wire;
  readonly #lineNumber: number;

  #initialState: LogicState = LogicState.UNKNOWN;
  #state: LogicState = LogicState.UNKNOWN;
  #prevClock: LogicState = LogicState.UNKNOWN;
  #pendingState: LogicState | null = null;
  #pendingWarning: string | undefined = undefined;
  #lastWarning: string | undefined = undefined;

  public constructor(
    id: string,
    dataInputs: readonly Wire[],
    clockWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    lineNumber = 0
  ) {
    const trimmedId = id.trim();
    if (trimmedId.length === 0) {
      throw new Error('SequentialElement ID cannot be empty.');
    }
    this.#id = trimmedId;
    this.#dataInputs = [...dataInputs];
    this.#clockWire = clockWire;
    this.#qWire = qWire;
    this.#qnWire = qnWire;
    this.#lineNumber = lineNumber;
  }

  /** Canonical flip-flop type token ('DFF', 'TFF', 'JKFF', 'SRFF'). */
  public abstract getTypeName(): FlipFlopTypeName;

  /** Labels for data input pins in netlist order (e.g., ['J', 'K']). */
  public abstract getInputPinNames(): readonly string[];

  /** Standard textbook characteristic table for display in the State Table tab. */
  public abstract getCharacteristicTable(): readonly CharacteristicRow[];

  /**
   * Computes the next stored state from the sampled data input states and current state.
   * May optionally return a warning (e.g., SR flip-flop invalid S=1, R=1).
   */
  public abstract nextState(inputStates: readonly LogicState[]): LogicState;

  /** Optional hook allowing subclasses (like SRFlipFlop) to emit a diagnostic warning. */
  protected getEdgeWarning(_inputStates: readonly LogicState[]): string | undefined {
    return undefined;
  }

  public getId(): string {
    return this.#id;
  }

  public getDataInputs(): readonly Wire[] {
    return this.#dataInputs;
  }

  public getClockWire(): Wire {
    return this.#clockWire;
  }

  public getQWire(): Wire {
    return this.#qWire;
  }

  public getQnWire(): Wire {
    return this.#qnWire;
  }

  public getLineNumber(): number {
    return this.#lineNumber;
  }

  public getState(): LogicState {
    return this.#state;
  }

  public getInitialState(): LogicState {
    return this.#initialState;
  }

  public getPrevClock(): LogicState {
    return this.#prevClock;
  }

  public getLastWarning(): string | undefined {
    return this.#lastWarning;
  }

  /** Sets the explicit INIT state (0 or 1) used on creation and reset. */
  public setInitialState(state: LogicState): void {
    this.#initialState = state;
    this.#state = state;
    this.#pendingState = null;
    this.#pendingWarning = undefined;
    this.#lastWarning = undefined;
    this.applyOutputs();
  }

  /** Directly forces internal state (used by State Table enumeration). */
  public loadStateForAnalysis(state: LogicState): void {
    this.#state = state;
    this.#pendingState = null;
    this.#pendingWarning = undefined;
    this.#lastWarning = undefined;
    this.applyOutputs();
  }

  /** Drives Q and Qn output wires from internal `#state`. */
  public applyOutputs(): boolean {
    const qChanged = this.#qWire.setState(this.#state);
    const qnChanged = this.#qnWire.setState(logicNot(this.#state));
    return qChanged || qnChanged;
  }

  /** Synchronizes `#prevClock` to the current clock wire value without triggering an edge. */
  public syncClockBaseline(): void {
    this.#prevClock = this.#clockWire.getState();
  }

  /**
   * Detects whether the clock wire currently presents a rising edge (LOW -> HIGH).
   */
  public hasRisingEdge(): boolean {
    return this.#prevClock === LogicState.LOW && this.#clockWire.getState() === LogicState.HIGH;
  }

  /**
   * Phase 1 of two-phase synchronous update:
   * Samples data inputs just BEFORE any flip-flop output changes.
   * @returns true if this element saw a rising edge and staged a transition.
   */
  public prepareEdge(): boolean {
    if (!this.hasRisingEdge()) {
      return false;
    }
    const sampled = this.#dataInputs.map((w) => w.getState());
    this.#pendingState = this.nextState(sampled);
    this.#pendingWarning = this.getEdgeWarning(sampled);
    return true;
  }

  /**
   * Phase 2 of two-phase synchronous update:
   * Commits any staged transition and updates `#prevClock` to the current clock level.
   * Does nothing if no transition was staged when `onlyIfPending` is true.
   * @returns evaluation event if a rising edge occurred, otherwise null.
   */
  public commitEdge(onlyIfPending = false): SequentialEvaluationResult | null {
    if (this.#pendingState === null) {
      if (!onlyIfPending) {
        this.#prevClock = this.#clockWire.getState();
      }
      return null;
    }

    this.#prevClock = this.#clockWire.getState();
    const previousState = this.#state;
    const next = this.#pendingState;
    const warning = this.#pendingWarning;
    this.#pendingState = null;
    this.#pendingWarning = undefined;
    this.#lastWarning = warning;

    this.#state = next;
    this.applyOutputs();

    return {
      id: this.#id,
      type: this.getTypeName(),
      previousState,
      nextState: next,
      changed: previousState !== next,
      warning,
    };
  }

  /** Resets stored state back to its configured INIT value (UNKNOWN by default). */
  public reset(): void {
    this.#state = this.#initialState;
    this.#pendingState = null;
    this.#pendingWarning = undefined;
    this.#lastWarning = undefined;
    this.#prevClock = LogicState.UNKNOWN;
    this.applyOutputs();
  }
}
