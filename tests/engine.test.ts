import { describe, expect, it } from 'vitest';
import halfAdderNetlist from '../src/samples/half_adder.netlist?raw';
import fullAdderNetlist from '../src/samples/full_adder.netlist?raw';
import mux2to1Netlist from '../src/samples/mux_2to1.netlist?raw';
import carryAdder4BitNetlist from '../src/samples/carry_adder_4bit.netlist?raw';
import halfSubtractorNetlist from '../src/samples/half_subtractor.netlist?raw';
import fullSubtractorNetlist from '../src/samples/full_subtractor.netlist?raw';
import srLatchNetlist from '../src/samples/sr_latch.netlist?raw';
import decoder2to4Netlist from '../src/samples/decoder_2to4.netlist?raw';
import mux4to1Netlist from '../src/samples/mux_4to1.netlist?raw';
import comparator2BitNetlist from '../src/samples/comparator_2bit.netlist?raw';
import parityCheckerNetlist from '../src/samples/parity_checker.netlist?raw';
import majorityVoterNetlist from '../src/samples/majority_voter.netlist?raw';
import { SAMPLE_CATEGORIES, SAMPLE_CIRCUITS } from '../src/samples';
import {
  ANDGate,
  Circuit,
  CircuitInstabilityException,
  Gate,
  GateFactory,
  IllegalSignalStateException,
  LogicState,
  MultipleDriverException,
  NANDGate,
  NORGate,
  NOTGate,
  NetlistParseException,
  NetlistParser,
  ORGate,
  TruthTableGenerator,
  UnconnectedPinException,
  UnknownGateTypeException,
  Wire,
  XNORGate,
  XORGate,
  fromBool,
  logicStateToChar,
} from '../src/engine';

const L = LogicState.LOW;
const H = LogicState.HIGH;
const X = LogicState.UNKNOWN;

const SAMPLE_FILES: Record<string, string> = {
  'half_adder.netlist': halfAdderNetlist,
  'full_adder.netlist': fullAdderNetlist,
  'mux_2to1.netlist': mux2to1Netlist,
  'carry_adder_4bit.netlist': carryAdder4BitNetlist,
  'half_subtractor.netlist': halfSubtractorNetlist,
  'full_subtractor.netlist': fullSubtractorNetlist,
  'sr_latch.netlist': srLatchNetlist,
  'decoder_2to4.netlist': decoder2to4Netlist,
  'mux_4to1.netlist': mux4to1Netlist,
  'comparator_2bit.netlist': comparator2BitNetlist,
  'parity_checker.netlist': parityCheckerNetlist,
  'majority_voter.netlist': majorityVoterNetlist,
};

function loadSampleNetlist(fileName: string): string {
  const content = SAMPLE_FILES[fileName];
  if (content === undefined) {
    throw new Error(`Missing sample netlist: ${fileName}`);
  }
  return content;
}

function evalBinaryGate(gateType: string, a: LogicState, b: LogicState): LogicState {
  const wA = new Wire('A');
  const wB = new Wire('B');
  const wOut = new Wire('Y');
  wA.setState(a);
  wB.setState(b);
  const gate = GateFactory.create(gateType, 'g_test', [wA, wB], wOut);
  gate.evaluate();
  return wOut.getState();
}

describe('Wire Encapsulation', () => {
  it('defaults to UNKNOWN and returns dirty flag from setState()', () => {
    const wire = new Wire('w1');
    expect(wire.getName()).toBe('w1');
    expect(wire.getState()).toBe(X);
    expect(wire.setState(X)).toBe(false);
    expect(wire.setState(H)).toBe(true);
    expect(wire.setState(H)).toBe(false);
    expect(wire.getState()).toBe(H);
    wire.reset();
    expect(wire.getState()).toBe(X);
  });

  it('rejects setting a non-primary input via Circuit.setInput()', () => {
    const circuit = new Circuit();
    circuit.declareInput('A');
    circuit.declareOutput('Y');
    circuit.addWire('internal');
    expect(() => circuit.setInput('internal', H)).toThrow(IllegalSignalStateException);
  });
});

describe('All 7 Logic Gates (Three-Valued Kleene Truth Tables)', () => {
  it('NOT gate', () => {
    const cases: Array<[LogicState, LogicState]> = [
      [L, H],
      [H, L],
      [X, X],
    ];
    for (const [inp, expected] of cases) {
      const a = new Wire('A');
      const y = new Wire('Y');
      a.setState(inp);
      const gate = new NOTGate('n1', [a], y);
      expect(gate.compute()).toBe(expected);
      expect(gate.evaluate()).toBe(expected !== X);
      expect(y.getState()).toBe(expected);
    }
  });

  const binaryTables: ReadonlyArray<{
    type: string;
    klass: new (id: string, inputs: readonly Wire[], output: Wire) => Gate;
    cases: ReadonlyArray<[LogicState, LogicState, LogicState]>;
  }> = [
    {
      type: 'AND',
      klass: ANDGate,
      cases: [
        [L, L, L], [L, H, L], [L, X, L],
        [H, L, L], [H, H, H], [H, X, X],
        [X, L, L], [X, H, X], [X, X, X],
      ],
    },
    {
      type: 'OR',
      klass: ORGate,
      cases: [
        [L, L, L], [L, H, H], [L, X, X],
        [H, L, H], [H, H, H], [H, X, H],
        [X, L, X], [X, H, H], [X, X, X],
      ],
    },
    {
      type: 'NAND',
      klass: NANDGate,
      cases: [
        [L, L, H], [L, H, H], [L, X, H],
        [H, L, H], [H, H, L], [H, X, X],
        [X, L, H], [X, H, X], [X, X, X],
      ],
    },
    {
      type: 'NOR',
      klass: NORGate,
      cases: [
        [L, L, H], [L, H, L], [L, X, X],
        [H, L, L], [H, H, L], [H, X, L],
        [X, L, X], [X, H, L], [X, X, X],
      ],
    },
    {
      type: 'XOR',
      klass: XORGate,
      cases: [
        [L, L, L], [L, H, H], [L, X, X],
        [H, L, H], [H, H, L], [H, X, X],
        [X, L, X], [X, H, X], [X, X, X],
      ],
    },
    {
      type: 'XNOR',
      klass: XNORGate,
      cases: [
        [L, L, H], [L, H, L], [L, X, X],
        [H, L, L], [H, H, H], [H, X, X],
        [X, L, X], [X, H, X], [X, X, X],
      ],
    },
  ];

  for (const spec of binaryTables) {
    it(`${spec.type} gate covers all 9 three-valued combinations`, () => {
      for (const [a, b, expected] of spec.cases) {
        expect(evalBinaryGate(spec.type, a, b)).toBe(expected);
      }
      const wa = new Wire('a');
      const wb = new Wire('b');
      const wo = new Wire('o');
      const instance = new spec.klass('g1', [wa, wb], wo);
      expect(instance).toBeInstanceOf(Gate);
    });
  }

  it('supports multi-input (3-input) gates polymorphically', () => {
    const a = new Wire('a');
    const b = new Wire('b');
    const c = new Wire('c');
    const y = new Wire('y');
    a.setState(H);
    b.setState(X);
    c.setState(L);
    const gate: Gate = new ANDGate('g3', [a, b, c], y);
    // LOW dominates even in 3-input AND with UNKNOWN
    expect(gate.compute()).toBe(L);
  });
});

describe('NetlistParser Error Handling', () => {
  it('throws UnknownGateTypeException with exact line number', () => {
    const netlist = ['INPUT A B', 'OUTPUT Y', 'GATE MAGIC g1 A B Y'].join('\n');
    try {
      NetlistParser.parse(netlist, 'test.netlist');
      expect.unreachable('Expected UnknownGateTypeException');
    } catch (err) {
      expect(err).toBeInstanceOf(UnknownGateTypeException);
      expect((err as UnknownGateTypeException).lineNumber).toBe(3);
    }
  });

  it('throws NetlistParseException on wrong pin count for NOT gate', () => {
    const netlist = ['INPUT A B', 'OUTPUT Y', 'GATE NOT g1 A B Y'].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on wrong pin count for AND gate', () => {
    const netlist = ['INPUT A', 'OUTPUT Y', 'GATE AND g1 A Y'].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on duplicate wire ID', () => {
    const netlist = ['INPUT A B', 'WIRE A', 'OUTPUT Y', 'GATE AND g1 A B Y'].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on duplicate gate ID', () => {
    const netlist = [
      'INPUT A B',
      'OUTPUT Y1 Y2',
      'GATE AND g1 A B Y1',
      'GATE OR g1 A B Y2',
    ].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException on undeclared wire', () => {
    const netlist = ['INPUT A B', 'OUTPUT Y', 'GATE AND g1 A ghost Y'].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws NetlistParseException when OUTPUT is missing', () => {
    const netlist = ['INPUT A B', 'WIRE w1', 'GATE AND g1 A B w1'].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(NetlistParseException);
  });

  it('throws MultipleDriverException on bus contention', () => {
    const netlist = [
      'INPUT A B',
      'OUTPUT Y',
      'GATE AND g1 A B Y',
      'GATE OR g2 A B Y',
    ].join('\n');
    expect(() => NetlistParser.parse(netlist, 'test.netlist')).toThrow(MultipleDriverException);
  });

  it('warns on floating wire in non-strict mode and propagates UNKNOWN correctly', () => {
    const netlist = ['INPUT A', 'OUTPUT Y', 'WIRE floatW', 'GATE AND g1 A floatW Y'].join('\n');
    const { circuit, warnings } = NetlistParser.parse(netlist, 'float.netlist');
    expect(warnings.some((w) => w.code === 'FLOATING_INPUT' && w.wireName === 'floatW')).toBe(true);

    // LOW AND UNKNOWN = LOW
    circuit.resetAll();
    circuit.setInput('A', L);
    circuit.simulate();
    expect(circuit.getWire('Y').getState()).toBe(L);

    // HIGH AND UNKNOWN = UNKNOWN
    circuit.resetAll();
    circuit.setInput('A', H);
    circuit.simulate();
    expect(circuit.getWire('Y').getState()).toBe(X);

    // Strict mode throws UnconnectedPinException
    expect(() => NetlistParser.parseStrict(netlist, 'float.netlist')).toThrow(
      UnconnectedPinException
    );
  });

  it('throws CircuitInstabilityException on combinational feedback loop', () => {
    const netlist = [
      'INPUT A',
      'OUTPUT Y',
      'WIRE w1 w2',
      'GATE NOT g1 w1 w2',
      'GATE NOT g2 w2 w1',
      'GATE AND g3 A w2 Y',
    ].join('\n');
    expect(() => NetlistParser.parse(netlist, 'loop.netlist')).toThrow(
      CircuitInstabilityException
    );
  });
});

describe('Sample Circuits Verification', () => {
  it('Full Adder matches all 8 truth-table rows exactly', () => {
    const { circuit } = NetlistParser.parse(loadSampleNetlist('full_adder.netlist'), 'full_adder.netlist');
    const table = TruthTableGenerator.generate(circuit);

    expect(table.inputNames).toEqual(['A', 'B', 'Cin']);
    expect(table.outputNames).toEqual(['Sum', 'Cout']);
    expect(table.rows).toHaveLength(8);

    // Expected: [A, B, Cin, Sum, Cout]
    const expected = [
      '00000',
      '00110',
      '01010',
      '01101',
      '10010',
      '10101',
      '11001',
      '11111',
    ];

    const actual = table.rows.map(
      (r) => r.inputs.map(logicStateToChar).join('') + r.outputs.map(logicStateToChar).join('')
    );
    expect(actual).toEqual(expected);

    const csv = TruthTableGenerator.toCsv(table);
    expect(csv.split('\n')[0]).toBe('A,B,Cin,Sum,Cout');
    expect(csv.split('\n')).toHaveLength(9);
  });

  it('Half Adder matches all 4 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(loadSampleNetlist('half_adder.netlist'), 'half_adder.netlist');
    const table = TruthTableGenerator.generate(circuit);
    const actual = table.rows.map(
      (r) => r.inputs.map(logicStateToChar).join('') + r.outputs.map(logicStateToChar).join('')
    );
    expect(actual).toEqual(['0000', '0110', '1010', '1101']);
  });

  it('2:1 Multiplexer selects D0 when S=0 and D1 when S=1', () => {
    const { circuit } = NetlistParser.parse(loadSampleNetlist('mux_2to1.netlist'), 'mux_2to1.netlist');
    const table = TruthTableGenerator.generate(circuit);
    expect(table.rows).toHaveLength(8);
    for (const row of table.rows) {
      const [d0, d1, s] = row.inputs;
      const [y] = row.outputs;
      expect(y).toBe(s === L ? d0 : d1);
    }
  });

  it('4-Bit Carry Adder computes exact binary sum across all 512 input combinations', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('carry_adder_4bit.netlist'),
      'carry_adder_4bit.netlist'
    );
    const table = TruthTableGenerator.generate(circuit, 10);
    expect(table.truncated).toBe(false);
    expect(table.rows).toHaveLength(512);

    for (const row of table.rows) {
      const [a0, a1, a2, a3, b0, b1, b2, b3, cin] = row.inputs;
      const aVal =
        (a0 === H ? 1 : 0) +
        (a1 === H ? 2 : 0) +
        (a2 === H ? 4 : 0) +
        (a3 === H ? 8 : 0);
      const bVal =
        (b0 === H ? 1 : 0) +
        (b1 === H ? 2 : 0) +
        (b2 === H ? 4 : 0) +
        (b3 === H ? 8 : 0);
      const cVal = cin === H ? 1 : 0;
      const sum = aVal + bVal + cVal;

      expect(row.outputs).toEqual([
        fromBool((sum & 1) !== 0),
        fromBool((sum & 2) !== 0),
        fromBool((sum & 4) !== 0),
        fromBool((sum & 8) !== 0),
        fromBool((sum & 16) !== 0),
      ]);
    }
  });

  it('settles gates declared in reverse topological order across multiple passes', () => {
    const netlist = [
      'INPUT A B',
      'OUTPUT Y',
      'WIRE w1',
      'GATE NOT g2 w1 Y',
      'GATE AND g1 A B w1',
    ].join('\n');
    const { circuit } = NetlistParser.parse(netlist, 'reverse.netlist');
    circuit.setInput('A', H);
    circuit.setInput('B', H);
    const result = circuit.simulate({ captureTrace: true });
    expect(result.converged).toBe(true);
    expect(result.passes).toBeGreaterThanOrEqual(2);
    expect(circuit.getWire('Y').getState()).toBe(L);
  });

  it('registers all 19 sample circuits across Basic, Arithmetic, Combinational, and Sequential categories', () => {
    expect(SAMPLE_CATEGORIES).toEqual(['Basic', 'Arithmetic', 'Combinational', 'Sequential']);
    expect(SAMPLE_CIRCUITS).toHaveLength(19);
    for (const cat of SAMPLE_CATEGORIES) {
      expect(SAMPLE_CIRCUITS.some((s) => s.category === cat)).toBe(true);
    }
  });

  it('Half Subtractor matches all 4 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('half_subtractor.netlist'),
      'half_subtractor.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A', 'B']);
    expect(table.outputNames).toEqual(['Diff', 'Borrow']);
    expect(table.rows).toHaveLength(4);
    const actual = table.rows.map(
      (r) => r.inputs.map(logicStateToChar).join('') + r.outputs.map(logicStateToChar).join('')
    );
    // [A, B, Diff, Borrow]
    expect(actual).toEqual(['0000', '0111', '1010', '1100']);
  });

  it('Full Subtractor matches all 8 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('full_subtractor.netlist'),
      'full_subtractor.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A', 'B', 'Bin']);
    expect(table.outputNames).toEqual(['Diff', 'Bout']);
    expect(table.rows).toHaveLength(8);
    const actual = table.rows.map(
      (r) => r.inputs.map(logicStateToChar).join('') + r.outputs.map(logicStateToChar).join('')
    );
    // [A, B, Bin, Diff, Bout]
    expect(actual).toEqual([
      '00000',
      '00111',
      '01011',
      '01101',
      '10010',
      '10100',
      '11000',
      '11111',
    ]);
  });

  it('SR Latch (NOR) triggers CircuitInstabilityException gracefully with cycle path', () => {
    try {
      NetlistParser.parse(loadSampleNetlist('sr_latch.netlist'), 'sr_latch.netlist');
      expect.unreachable('Expected CircuitInstabilityException for SR Latch feedback loop');
    } catch (err) {
      expect(err).toBeInstanceOf(CircuitInstabilityException);
      const instability = err as CircuitInstabilityException;
      expect(instability.message.toLowerCase()).toContain('feedback loop');
      expect(instability.cyclePath && instability.cyclePath.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('2-to-4 Decoder matches all 4 one-hot truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('decoder_2to4.netlist'),
      'decoder_2to4.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A1', 'A0']);
    expect(table.outputNames).toEqual(['Y0', 'Y1', 'Y2', 'Y3']);
    expect(table.rows).toHaveLength(4);
    const actual = table.rows.map(
      (r) => r.inputs.map(logicStateToChar).join('') + r.outputs.map(logicStateToChar).join('')
    );
    expect(actual).toEqual(['001000', '010100', '100010', '110001']);
  });

  it('4-to-1 Multiplexer matches all 64 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('mux_4to1.netlist'),
      'mux_4to1.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['D0', 'D1', 'D2', 'D3', 'S1', 'S0']);
    expect(table.outputNames).toEqual(['Y']);
    expect(table.rows).toHaveLength(64);
    for (const row of table.rows) {
      const [d0, d1, d2, d3, s1, s0] = row.inputs;
      const sel = (s1 === H ? 2 : 0) + (s0 === H ? 1 : 0);
      const expected = [d0, d1, d2, d3][sel];
      expect(row.outputs[0]).toBe(expected);
    }
  });

  it('2-Bit Comparator matches all 16 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('comparator_2bit.netlist'),
      'comparator_2bit.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A1', 'A0', 'B1', 'B0']);
    expect(table.outputNames).toEqual(['GT', 'EQ', 'LT']);
    expect(table.rows).toHaveLength(16);
    for (const row of table.rows) {
      const [a1, a0, b1, b0] = row.inputs;
      const a = (a1 === H ? 2 : 0) + (a0 === H ? 1 : 0);
      const b = (b1 === H ? 2 : 0) + (b0 === H ? 1 : 0);
      expect(row.outputs).toEqual([fromBool(a > b), fromBool(a === b), fromBool(a < b)]);
    }
  });

  it('3-Bit Even Parity Checker matches all 8 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('parity_checker.netlist'),
      'parity_checker.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A', 'B', 'C']);
    expect(table.outputNames).toEqual(['ParityErr']);
    expect(table.rows).toHaveLength(8);
    for (const row of table.rows) {
      const ones = row.inputs.filter((s) => s === H).length;
      expect(row.outputs[0]).toBe(fromBool(ones % 2 === 1));
    }
  });

  it('Majority Voter (3 inputs) matches all 8 truth-table rows', () => {
    const { circuit } = NetlistParser.parse(
      loadSampleNetlist('majority_voter.netlist'),
      'majority_voter.netlist'
    );
    const table = TruthTableGenerator.generate(circuit);
    expect(table.inputNames).toEqual(['A', 'B', 'C']);
    expect(table.outputNames).toEqual(['M']);
    expect(table.rows).toHaveLength(8);
    for (const row of table.rows) {
      const ones = row.inputs.filter((s) => s === H).length;
      expect(row.outputs[0]).toBe(fromBool(ones >= 2));
    }
  });
});
