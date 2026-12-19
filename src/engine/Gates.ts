/**
 * @file Gates.ts
 * @brief Concrete logic gate subclasses and extensible GateFactory registry.
 *
 * OOP Concepts Demonstrated: INHERITANCE, POLYMORPHISM, FACTORY PATTERN
 * Each concrete gate inherits from abstract `Gate`, overrides `compute()` and
 * `getTypeName()`, and is instantiated polymorphically via `GateFactory`.
 */

import { Gate, type GateTypeName } from './Gate';
import { UnknownGateTypeException } from './Exceptions';
import {
  LogicState,
  logicAnd,
  logicNot,
  logicOr,
  logicXor,
} from './LogicState';
import type { Wire } from './Wire';

function assertMinInputs(gateType: string, id: string, inputs: readonly Wire[], min: number): void {
  if (inputs.length < min) {
    throw new Error(
      `${gateType} gate '${id}' requires at least ${min} inputs, but got ${inputs.length}.`
    );
  }
}

/** AND gate supporting 2 or more inputs (LOW dominates UNKNOWN). */
export class ANDGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('AND', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    let result = LogicState.HIGH;
    for (const wire of this.inputs) {
      result = logicAnd(result, wire.getState());
    }
    return result;
  }

  public override getTypeName(): GateTypeName {
    return 'AND';
  }
}

/** OR gate supporting 2 or more inputs (HIGH dominates UNKNOWN). */
export class ORGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('OR', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    let result = LogicState.LOW;
    for (const wire of this.inputs) {
      result = logicOr(result, wire.getState());
    }
    return result;
  }

  public override getTypeName(): GateTypeName {
    return 'OR';
  }
}

/** NOT gate (inverter) requiring exactly 1 input. */
export class NOTGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    if (this.inputs.length !== 1) {
      throw new Error(
        `NOT gate '${this.id}' requires exactly 1 input, but got ${this.inputs.length}.`
      );
    }
  }

  public override compute(): LogicState {
    const first = this.inputs[0];
    if (!first) {
      return LogicState.UNKNOWN;
    }
    return logicNot(first.getState());
  }

  public override getTypeName(): GateTypeName {
    return 'NOT';
  }

  public override minInputs(): number {
    return 1;
  }

  public override maxInputs(): number {
    return 1;
  }
}

/** NAND gate supporting 2 or more inputs (inverted AND). */
export class NANDGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('NAND', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    let result = LogicState.HIGH;
    for (const wire of this.inputs) {
      result = logicAnd(result, wire.getState());
    }
    return logicNot(result);
  }

  public override getTypeName(): GateTypeName {
    return 'NAND';
  }
}

/** NOR gate supporting 2 or more inputs (inverted OR). */
export class NORGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('NOR', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    let result = LogicState.LOW;
    for (const wire of this.inputs) {
      result = logicOr(result, wire.getState());
    }
    return logicNot(result);
  }

  public override getTypeName(): GateTypeName {
    return 'NOR';
  }
}

/** XOR gate (odd parity) supporting 2 or more inputs. */
export class XORGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('XOR', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    const first = this.inputs[0];
    if (!first) {
      return LogicState.UNKNOWN;
    }
    let result = first.getState();
    for (let i = 1; i < this.inputs.length; i += 1) {
      const wire = this.inputs[i];
      if (wire) {
        result = logicXor(result, wire.getState());
      }
    }
    return result;
  }

  public override getTypeName(): GateTypeName {
    return 'XOR';
  }
}

/** XNOR gate (even parity) supporting 2 or more inputs. */
export class XNORGate extends Gate {
  public constructor(id: string, inputs: readonly Wire[], output: Wire, lineNumber = 0) {
    super(id, inputs, output, lineNumber);
    assertMinInputs('XNOR', this.id, this.inputs, this.minInputs());
  }

  public override compute(): LogicState {
    const first = this.inputs[0];
    if (!first) {
      return LogicState.UNKNOWN;
    }
    let result = first.getState();
    for (let i = 1; i < this.inputs.length; i += 1) {
      const wire = this.inputs[i];
      if (wire) {
        result = logicXor(result, wire.getState());
      }
    }
    return logicNot(result);
  }

  public override getTypeName(): GateTypeName {
    return 'XNOR';
  }
}

export type GateCreator = (
  id: string,
  inputs: readonly Wire[],
  output: Wire,
  lineNumber?: number
) => Gate;

/**
 * Factory registry mapping uppercase gate type strings to concrete constructors.
 */
export class GateFactory {
  static readonly #registry = new Map<string, GateCreator>([
    ['AND', (id, inputs, output, line) => new ANDGate(id, inputs, output, line)],
    ['OR', (id, inputs, output, line) => new ORGate(id, inputs, output, line)],
    ['NOT', (id, inputs, output, line) => new NOTGate(id, inputs, output, line)],
    ['NAND', (id, inputs, output, line) => new NANDGate(id, inputs, output, line)],
    ['NOR', (id, inputs, output, line) => new NORGate(id, inputs, output, line)],
    ['XOR', (id, inputs, output, line) => new XORGate(id, inputs, output, line)],
    ['XNOR', (id, inputs, output, line) => new XNORGate(id, inputs, output, line)],
  ]);

  public static create(
    type: string,
    id: string,
    inputs: readonly Wire[],
    output: Wire,
    sourceName = 'inline',
    lineNumber = 0
  ): Gate {
    const normalized = type.toUpperCase();
    const creator = GateFactory.#registry.get(normalized);
    if (!creator) {
      throw new UnknownGateTypeException(sourceName, lineNumber, type);
    }
    return creator(id, inputs, output, lineNumber);
  }

  public static registerGateType(type: string, creator: GateCreator): void {
    GateFactory.#registry.set(type.toUpperCase(), creator);
  }

  public static isKnownType(type: string): type is GateTypeName {
    return GateFactory.#registry.has(type.toUpperCase());
  }

  public static getRegisteredTypes(): readonly GateTypeName[] {
    return ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];
  }
}
