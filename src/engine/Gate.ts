/**
 * @file Gate.ts
 * @brief Abstract base class for all digital logic gates.
 *
 * OOP Concepts Demonstrated: ABSTRACTION & TEMPLATE METHOD PATTERN
 * Maps directly to C++17 `class Gate` with pure virtual `compute() const = 0`.
 * `evaluate()` enforces the common simulation lifecycle (computing the next
 * LogicState and updating the output wire while returning the dirty flag),
 * delegating pure Boolean evaluation to subclasses via `compute()`.
 */

import { Wire } from './Wire';
import type { LogicState } from './LogicState';

export type GateTypeName = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';

export abstract class Gate {
  protected readonly id: string;
  protected readonly inputs: readonly Wire[];
  protected readonly output: Wire;
  protected readonly lineNumber: number;

  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    const trimmedId = id.trim();
    if (trimmedId.length === 0) {
      throw new Error('Gate ID cannot be empty.');
    }
    this.id = trimmedId;
    this.inputs = [...inputs];
    this.output = output;
    this.lineNumber = lineNumber;
  }

  /**
   * Pure abstract computation hook (equivalent to C++ `virtual LogicState compute() const = 0`).
   * Subclasses implement their gate-specific three-valued Kleene logic with no side effects.
   */
  public abstract compute(): LogicState;

  /**
   * Returns the canonical uppercase type identifier (e.g., 'AND', 'XOR').
   */
  public abstract getTypeName(): GateTypeName;

  /**
   * Template Method: computes the gate's next logic state and writes it to the output wire.
   * @returns true if the output wire changed state, false otherwise.
   */
  public evaluate(): boolean {
    const nextState = this.compute();
    return this.output.setState(nextState);
  }

  /** Minimum allowed input pin count (defaults to 2; overridden by NOTGate). */
  public minInputs(): number {
    return 2;
  }

  /** Maximum allowed input pin count (defaults to unbounded; overridden by NOTGate). */
  public maxInputs(): number {
    return Number.POSITIVE_INFINITY;
  }

  public getId(): string {
    return this.id;
  }

  public getInputs(): readonly Wire[] {
    return this.inputs;
  }

  public getOutput(): Wire {
    return this.output;
  }

  public getLineNumber(): number {
    return this.lineNumber;
  }
}
