/**
 * @file oopConcepts.ts
 * @brief Viva/presentation reference mapping OOP pillars to real engine classes.
 */

export interface OopConceptEntry {
  readonly id: string;
  readonly title: string;
  readonly badge: string;
  readonly cppMapping: string;
  readonly files: readonly string[];
  readonly summary: string;
  readonly snippet: string;
}

export const OOP_CONCEPTS: readonly OopConceptEntry[] = [
  {
    id: 'abstraction-polymorphism',
    title: 'Abstraction & Polymorphism',
    badge: 'Abstract Base + Template Method',
    cppMapping: 'Gate::compute() const = 0 & Gate::evaluate()',
    files: ['src/engine/Gate.ts', 'src/engine/Circuit.ts'],
    summary:
      'Gate defines the abstract contract compute() and the shared Template Method evaluate(). Circuit stores every gate in a single Gate[] collection and calls gate.evaluate() without switching on gate type.',
    snippet: `export abstract class Gate {
  public abstract compute(): LogicState;
  public evaluate(): boolean {
    const nextState = this.compute();
    return this.output.setState(nextState);
  }
}`,
  },
  {
    id: 'inheritance',
    title: 'Inheritance',
    badge: '7 Gate Subclasses',
    cppMapping: 'class NANDGate final : public Gate',
    files: ['src/engine/Gates.ts'],
    summary:
      'ANDGate, ORGate, NOTGate, NANDGate, NORGate, XORGate, and XNORGate inherit shared pin storage and lifecycle logic from Gate, overriding compute() and getTypeName(). NOTGate also overrides minInputs()/maxInputs() to enforce single-input arity.',
    snippet: `export class NANDGate extends Gate {
  public override compute(): LogicState {
    let result = LogicState.HIGH;
    for (const wire of this.inputs) {
      result = logicAnd(result, wire.getState());
    }
    return logicNot(result);
  }
}`,
  },
  {
    id: 'encapsulation',
    title: 'Encapsulation',
    badge: 'Private Fields + Dirty Flag',
    cppMapping: 'Wire private m_state + bool setState()',
    files: ['src/engine/Wire.ts', 'src/engine/LogicState.ts'],
    summary:
      'Wire hides all internal state behind ECMAScript private fields (#state, #name, #hasDriver). State changes go through setState(), which returns a boolean dirty flag indicating whether signal propagation changed the net.',
    snippet: `export class Wire {
  #state: LogicState = LogicState.UNKNOWN;
  public setState(newState: LogicState): boolean {
    if (this.#state === newState) return false;
    this.#state = newState;
    return true;
  }
}`,
  },
  {
    id: 'composition',
    title: 'Composition',
    badge: 'Owns Wire & Gate Graph',
    cppMapping: 'Circuit owns std::map<Wire> & std::vector<Gate>',
    files: ['src/engine/Circuit.ts'],
    summary:
      'Circuit models a has-a relationship: it owns all Wire and Gate objects, enforces electrical rules, detects cycles via 3-color DFS, and orchestrates the multi-pass convergence loop up to 100 passes.',
    snippet: `export class Circuit {
  readonly #wires = new Map<string, Wire>();
  readonly #gates: Gate[] = [];
  public simulate(): SimulationResult {
    // Calls gate.evaluate() until no wire changes
  }
}`,
  },
  {
    id: 'exception-handling',
    title: 'Exception Handling',
    badge: 'Typed Error Hierarchy',
    cppMapping: 'SimulatorException -> NetlistParseException / CircuitInstabilityException',
    files: ['src/engine/Exceptions.ts', 'src/engine/NetlistParser.ts'],
    summary:
      'Custom Error subclasses preserve exact diagnostics: line-numbered NetlistParseException, UnknownGateTypeException, MultipleDriverException, UnconnectedPinException, and CircuitInstabilityException for feedback loops or non-convergence.',
    snippet: `export class NetlistParseException extends SimulatorException {
  constructor(
    public readonly fileName: string,
    public readonly lineNumber: number,
    public readonly rawMessage: string
  ) { super(\`\${fileName}:\${lineNumber}: \${rawMessage}\`); }
}`,
  },
  {
    id: 'sequential-elements',
    title: 'Sequential Logic (Flip-Flops)',
    badge: 'Abstract SequentialElement',
    cppMapping: 'class DFlipFlop : public SequentialElement (two-phase edge)',
    files: ['src/engine/SequentialElement.ts', 'src/engine/FlipFlops.ts'],
    summary:
      'SequentialElement encapsulates private flip-flop memory (#state, #prevClock) separately from stateless Gates. DFlipFlop, TFlipFlop, JKFlipFlop, and SRFlipFlop override nextState() polymorphically. Circuit uses two-phase prepareEdge()/commitEdge() updates on rising clock edges and treats Q/Qn outputs as cycle cut points.',
    snippet: `export abstract class SequentialElement {
  #state: LogicState = LogicState.UNKNOWN;
  public abstract nextState(inputs: readonly LogicState[]): LogicState;
  public prepareEdge(): boolean { /* sample inputs on LOW->HIGH */ }
  public commitEdge(): SequentialEvaluationResult | null { /* latch */ }
}`,
  },
];
