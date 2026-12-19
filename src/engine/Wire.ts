/**
 * @file Wire.ts
 * @brief Represents an electrical net carrying a digital logic signal.
 *
 * OOP Concept Demonstrated: ENCAPSULATION
 * All internal state members use ECMAScript private fields (`#`), matching C++
 * `private:` members (`m_name`, `m_state`, `m_isPrimaryInput`, `m_isPrimaryOutput`,
 * `m_hasDriver`). Mutation happens exclusively through controlled methods;
 * `setState()` returns a boolean dirty-flag used by Circuit's convergence loop.
 */

import { LogicState } from './LogicState';

export class Wire {
  readonly #name: string;
  #state: LogicState = LogicState.UNKNOWN;
  #isPrimaryInput = false;
  #isPrimaryOutput = false;
  #hasDriver = false;
  #declarationLine = 0;

  public constructor(name: string, declarationLine = 0) {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      throw new Error('Wire name cannot be empty.');
    }
    this.#name = trimmed;
    this.#declarationLine = declarationLine;
  }

  public getName(): string {
    return this.#name;
  }

  public getState(): LogicState {
    return this.#state;
  }

  /**
   * Updates the wire state.
   * @returns true if the state actually changed (dirty flag), false otherwise.
   */
  public setState(newState: LogicState): boolean {
    if (this.#state === newState) {
      return false;
    }
    this.#state = newState;
    return true;
  }

  public isPrimaryInput(): boolean {
    return this.#isPrimaryInput;
  }

  public setPrimaryInput(isInput: boolean): void {
    this.#isPrimaryInput = isInput;
    if (isInput) {
      this.#hasDriver = true;
    }
  }

  public isPrimaryOutput(): boolean {
    return this.#isPrimaryOutput;
  }

  public setPrimaryOutput(isOutput: boolean): void {
    this.#isPrimaryOutput = isOutput;
  }

  public hasDriver(): boolean {
    return this.#hasDriver;
  }

  public setDriver(driven = true): void {
    this.#hasDriver = driven;
  }

  public getDeclarationLine(): number {
    return this.#declarationLine;
  }

  public setDeclarationLine(lineNumber: number): void {
    this.#declarationLine = lineNumber;
  }

  /** Resets the wire back to UNKNOWN ('X'). */
  public reset(): void {
    this.#state = LogicState.UNKNOWN;
  }
}
