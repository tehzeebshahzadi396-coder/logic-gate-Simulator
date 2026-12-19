/**
 * @file FlipFlops.ts
 * @brief Concrete rising-edge-triggered flip-flop subclasses and FlipFlopFactory.
 *
 * OOP Concepts Demonstrated: INHERITANCE, POLYMORPHISM, FACTORY PATTERN
 * All four flip-flops inherit from `SequentialElement` and override `nextState()`.
 */

import { NetlistParseException } from './Exceptions';
import { LogicState, logicNot } from './LogicState';
import {
  SequentialElement,
  type CharacteristicRow,
  type FlipFlopTypeName,
} from './SequentialElement';
import type { Wire } from './Wire';

const L = LogicState.LOW;
const H = LogicState.HIGH;
const X = LogicState.UNKNOWN;

/** D Flip-Flop: captures D on rising clock edge (Q_next = D). */
export class DFlipFlop extends SequentialElement {
  public constructor(
    id: string,
    dWire: Wire,
    clkWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    lineNumber = 0
  ) {
    super(id, [dWire], clkWire, qWire, qnWire, lineNumber);
  }

  public override getTypeName(): FlipFlopTypeName {
    return 'DFF';
  }

  public override getInputPinNames(): readonly string[] {
    return ['D'];
  }

  public override nextState(inputStates: readonly LogicState[]): LogicState {
    const d = inputStates[0] ?? X;
    return d;
  }

  public override getCharacteristicTable(): readonly CharacteristicRow[] {
    return [
      { inputs: ['0'], nextQ: '0', description: 'Reset' },
      { inputs: ['1'], nextQ: '1', description: 'Set' },
      { inputs: ['X'], nextQ: 'X', description: 'Unknown' },
    ];
  }
}

/** T Flip-Flop: T=0 holds, T=1 toggles Q on rising clock edge. */
export class TFlipFlop extends SequentialElement {
  public constructor(
    id: string,
    tWire: Wire,
    clkWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    lineNumber = 0
  ) {
    super(id, [tWire], clkWire, qWire, qnWire, lineNumber);
  }

  public override getTypeName(): FlipFlopTypeName {
    return 'TFF';
  }

  public override getInputPinNames(): readonly string[] {
    return ['T'];
  }

  public override nextState(inputStates: readonly LogicState[]): LogicState {
    const t = inputStates[0] ?? X;
    if (t === L) {
      return this.getState();
    }
    if (t === H) {
      return logicNot(this.getState());
    }
    return X;
  }

  public override getCharacteristicTable(): readonly CharacteristicRow[] {
    return [
      { inputs: ['0'], nextQ: 'Q', description: 'Hold' },
      { inputs: ['1'], nextQ: "Q'", description: 'Toggle' },
      { inputs: ['X'], nextQ: 'X', description: 'Unknown' },
    ];
  }
}

/** JK Flip-Flop: 00 hold, 01 reset, 10 set, 11 toggle. */
export class JKFlipFlop extends SequentialElement {
  public constructor(
    id: string,
    jWire: Wire,
    kWire: Wire,
    clkWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    lineNumber = 0
  ) {
    super(id, [jWire, kWire], clkWire, qWire, qnWire, lineNumber);
  }

  public override getTypeName(): FlipFlopTypeName {
    return 'JKFF';
  }

  public override getInputPinNames(): readonly string[] {
    return ['J', 'K'];
  }

  public override nextState(inputStates: readonly LogicState[]): LogicState {
    const j = inputStates[0] ?? X;
    const k = inputStates[1] ?? X;
    if (j === X || k === X) {
      return X;
    }
    if (j === L && k === L) {
      return this.getState();
    }
    if (j === L && k === H) {
      return L;
    }
    if (j === H && k === L) {
      return H;
    }
    // J=1, K=1 -> Toggle
    return logicNot(this.getState());
  }

  public override getCharacteristicTable(): readonly CharacteristicRow[] {
    return [
      { inputs: ['0', '0'], nextQ: 'Q', description: 'Hold' },
      { inputs: ['0', '1'], nextQ: '0', description: 'Reset' },
      { inputs: ['1', '0'], nextQ: '1', description: 'Set' },
      { inputs: ['1', '1'], nextQ: "Q'", description: 'Toggle' },
    ];
  }
}

/** SR Flip-Flop: 00 hold, 01 reset, 10 set, 11 invalid (sets Q to UNKNOWN + warning). */
export class SRFlipFlop extends SequentialElement {
  public constructor(
    id: string,
    sWire: Wire,
    rWire: Wire,
    clkWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    lineNumber = 0
  ) {
    super(id, [sWire, rWire], clkWire, qWire, qnWire, lineNumber);
  }

  public override getTypeName(): FlipFlopTypeName {
    return 'SRFF';
  }

  public override getInputPinNames(): readonly string[] {
    return ['S', 'R'];
  }

  public override nextState(inputStates: readonly LogicState[]): LogicState {
    const s = inputStates[0] ?? X;
    const r = inputStates[1] ?? X;
    if (s === X || r === X) {
      return X;
    }
    if (s === L && r === L) {
      return this.getState();
    }
    if (s === L && r === H) {
      return L;
    }
    if (s === H && r === L) {
      return H;
    }
    // S=1, R=1 -> Invalid/forbidden state
    return X;
  }

  protected override getEdgeWarning(inputStates: readonly LogicState[]): string | undefined {
    const s = inputStates[0] ?? X;
    const r = inputStates[1] ?? X;
    if (s === H && r === H) {
      return `Invalid SR flip-flop input on '${this.getId()}': S=1 and R=1 forces Q to UNKNOWN (X).`;
    }
    return undefined;
  }

  public override getCharacteristicTable(): readonly CharacteristicRow[] {
    return [
      { inputs: ['0', '0'], nextQ: 'Q', description: 'Hold' },
      { inputs: ['0', '1'], nextQ: '0', description: 'Reset' },
      { inputs: ['1', '0'], nextQ: '1', description: 'Set' },
      { inputs: ['1', '1'], nextQ: 'X', description: 'Invalid!' },
    ];
  }
}

export class FlipFlopFactory {
  public static readonly TYPES: readonly FlipFlopTypeName[] = ['DFF', 'TFF', 'JKFF', 'SRFF'];

  public static isFlipFlopType(type: string): type is FlipFlopTypeName {
    const upper = type.toUpperCase();
    return upper === 'DFF' || upper === 'TFF' || upper === 'JKFF' || upper === 'SRFF';
  }

  /** Expected number of wire tokens (data inputs + CLK + Q + Qn). */
  public static expectedWireCount(type: FlipFlopTypeName): number {
    return type === 'DFF' || type === 'TFF' ? 4 : 5;
  }

  public static create(
    type: FlipFlopTypeName,
    id: string,
    wires: readonly Wire[],
    clkWire: Wire,
    qWire: Wire,
    qnWire: Wire,
    sourceName = 'inline',
    lineNumber = 0
  ): SequentialElement {
    switch (type) {
      case 'DFF': {
        const d = wires[0];
        if (!d) {
          throw new NetlistParseException(sourceName, lineNumber, 'DFF requires a D input wire.');
        }
        return new DFlipFlop(id, d, clkWire, qWire, qnWire, lineNumber);
      }
      case 'TFF': {
        const t = wires[0];
        if (!t) {
          throw new NetlistParseException(sourceName, lineNumber, 'TFF requires a T input wire.');
        }
        return new TFlipFlop(id, t, clkWire, qWire, qnWire, lineNumber);
      }
      case 'JKFF': {
        const j = wires[0];
        const k = wires[1];
        if (!j || !k) {
          throw new NetlistParseException(sourceName, lineNumber, 'JKFF requires J and K input wires.');
        }
        return new JKFlipFlop(id, j, k, clkWire, qWire, qnWire, lineNumber);
      }
      case 'SRFF': {
        const s = wires[0];
        const r = wires[1];
        if (!s || !r) {
          throw new NetlistParseException(sourceName, lineNumber, 'SRFF requires S and R input wires.');
        }
        return new SRFlipFlop(id, s, r, clkWire, qWire, qnWire, lineNumber);
      }
    }
  }
}
