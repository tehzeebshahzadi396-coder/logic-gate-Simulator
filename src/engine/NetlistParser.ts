/**
 * @file NetlistParser.ts
 * @brief Line-by-line parser transforming `.netlist` text into a validated Circuit graph.
 *
 * OOP Concepts Demonstrated: EXCEPTION HANDLING & SEPARATION OF CONCERNS
 * Mirrors C++17 `NetlistParser`: validates identifiers, keyword syntax, gate
 * types, pin arity, duplicate declarations, undeclared wires, missing INPUT /
 * OUTPUT sections, bus contention, and combinational feedback loops.
 */

import { Circuit, type ValidationWarning } from './Circuit';
import { NetlistParseException, UnknownGateTypeException } from './Exceptions';
import { FlipFlopFactory } from './FlipFlops';
import { GateFactory } from './Gates';
import { LogicState } from './LogicState';
import type { Wire } from './Wire';

const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

export interface ParseResult {
  readonly circuit: Circuit;
  readonly warnings: readonly ValidationWarning[];
}

export interface ParseOptions {
  /** If true, throws UnconnectedPinException on floating wires instead of warning. */
  readonly strict?: boolean;
}

export class NetlistParser {
  public static isValidIdentifier(ident: string): boolean {
    return IDENTIFIER_REGEX.test(ident);
  }

  /**
   * Parses netlist text and returns both the constructed Circuit and any non-fatal warnings.
   * Throws NetlistParseException / UnknownGateTypeException / MultipleDriverException /
   * CircuitInstabilityException (and UnconnectedPinException when strict=true).
   */
  public static parse(
    source: string,
    sourceName = 'circuit.netlist',
    options: ParseOptions = {}
  ): ParseResult {
    const circuit = new Circuit();
    const declaredWires = new Set<string>();
    const declaredElements = new Set<string>();
    const pendingInits: Array<{ ffId: string; state: LogicState; lineNumber: number }> = [];

    const lines = source.split(/\r?\n/);

    for (let idx = 0; idx < lines.length; idx += 1) {
      const lineNumber = idx + 1;
      const rawLine = lines[idx] ?? '';

      // Strip '#' comments to end of line
      const commentIndex = rawLine.indexOf('#');
      const stripped = (commentIndex >= 0 ? rawLine.slice(0, commentIndex) : rawLine).trim();
      if (stripped.length === 0) {
        continue;
      }

      const tokens = stripped.split(/\s+/);
      const commandToken = tokens[0];
      if (!commandToken) {
        continue;
      }
      const command = commandToken.toUpperCase();

      if (command === 'INPUT') {
        if (tokens.length < 2) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            'Missing identifier(s) in INPUT declaration.'
          );
        }
        for (let i = 1; i < tokens.length; i += 1) {
          const name = tokens[i] ?? '';
          NetlistParser.#assertValidWireDeclaration(name, 'INPUT', sourceName, lineNumber, declaredWires);
          declaredWires.add(name);
          circuit.declareInput(name, lineNumber);
        }
      } else if (command === 'OUTPUT') {
        if (tokens.length < 2) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            'Missing identifier(s) in OUTPUT declaration.'
          );
        }
        for (let i = 1; i < tokens.length; i += 1) {
          const name = tokens[i] ?? '';
          NetlistParser.#assertValidWireDeclaration(name, 'OUTPUT', sourceName, lineNumber, declaredWires);
          declaredWires.add(name);
          circuit.declareOutput(name, lineNumber);
        }
      } else if (command === 'WIRE') {
        if (tokens.length < 2) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            'Missing identifier(s) in WIRE declaration.'
          );
        }
        for (let i = 1; i < tokens.length; i += 1) {
          const name = tokens[i] ?? '';
          NetlistParser.#assertValidWireDeclaration(name, 'WIRE', sourceName, lineNumber, declaredWires);
          declaredWires.add(name);
          circuit.addWire(name, lineNumber);
        }
      } else if (command === 'GATE') {
        // Syntax: GATE <TYPE> <ID> <IN1> [<IN2>...] <OUT>
        if (tokens.length < 5) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            'Incomplete GATE statement. Expected: GATE <TYPE> <ID> <IN1> [<IN2>...] <OUT>'
          );
        }

        const gateType = tokens[1] ?? '';
        const gateId = tokens[2] ?? '';

        if (!NetlistParser.isValidIdentifier(gateId)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Invalid gate identifier '${gateId}'.`
          );
        }
        if (declaredElements.has(gateId)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Duplicate gate/element ID '${gateId}'.`
          );
        }
        declaredElements.add(gateId);

        if (!GateFactory.isKnownType(gateType)) {
          throw new UnknownGateTypeException(sourceName, lineNumber, gateType);
        }

        const upperType = gateType.toUpperCase();
        const inputCount = tokens.length - 4;
        if (upperType === 'NOT') {
          if (inputCount !== 1) {
            throw new NetlistParseException(
              sourceName,
              lineNumber,
              `NOT gate requires exactly 1 input, but got ${inputCount}.`
            );
          }
        } else if (inputCount < 2) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `${upperType} gate requires at least 2 inputs, but got ${inputCount}.`
          );
        }

        const inputWires: Wire[] = [];
        for (let i = 3; i < tokens.length - 1; i += 1) {
          const inName = tokens[i] ?? '';
          if (!NetlistParser.isValidIdentifier(inName)) {
            throw new NetlistParseException(
              sourceName,
              lineNumber,
              `Invalid input wire identifier '${inName}' in GATE '${gateId}'.`
            );
          }
          if (!declaredWires.has(inName)) {
            throw new NetlistParseException(
              sourceName,
              lineNumber,
              `Use of undeclared wire '${inName}' in GATE '${gateId}'.`
            );
          }
          inputWires.push(circuit.getWire(inName));
        }

        const outName = tokens[tokens.length - 1] ?? '';
        if (!NetlistParser.isValidIdentifier(outName)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Invalid output wire identifier '${outName}' in GATE '${gateId}'.`
          );
        }
        if (!declaredWires.has(outName)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Use of undeclared wire '${outName}' in GATE '${gateId}'.`
          );
        }

        const outWire = circuit.getWire(outName);
        const gate = GateFactory.create(gateType, gateId, inputWires, outWire, sourceName, lineNumber);
        circuit.addGate(gate);
      } else if (FlipFlopFactory.isFlipFlopType(command)) {
        // Syntax:
        //   DFF  <id> D CLK Q Qn
        //   TFF  <id> T CLK Q Qn
        //   JKFF <id> J K CLK Q Qn
        //   SRFF <id> S R CLK Q Qn
        const expectedWires = FlipFlopFactory.expectedWireCount(command);
        const expectedTokens = 2 + expectedWires;
        if (tokens.length !== expectedTokens) {
          const shape =
            command === 'DFF'
              ? 'DFF <id> <D> <CLK> <Q> <Qn>'
              : command === 'TFF'
                ? 'TFF <id> <T> <CLK> <Q> <Qn>'
                : command === 'JKFF'
                  ? 'JKFF <id> <J> <K> <CLK> <Q> <Qn>'
                  : 'SRFF <id> <S> <R> <CLK> <Q> <Qn>';
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `${command} requires exactly ${expectedWires} wire arguments (${shape}), got ${tokens.length - 2}.`
          );
        }

        const ffId = tokens[1] ?? '';
        if (!NetlistParser.isValidIdentifier(ffId)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Invalid flip-flop identifier '${ffId}'.`
          );
        }
        if (declaredElements.has(ffId)) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Duplicate flip-flop/element ID '${ffId}'.`
          );
        }
        declaredElements.add(ffId);

        const resolvedWires: Wire[] = [];
        for (let i = 2; i < tokens.length; i += 1) {
          const wName = tokens[i] ?? '';
          if (!NetlistParser.isValidIdentifier(wName)) {
            throw new NetlistParseException(
              sourceName,
              lineNumber,
              `Invalid wire identifier '${wName}' in ${command} '${ffId}'.`
            );
          }
          if (!declaredWires.has(wName)) {
            throw new NetlistParseException(
              sourceName,
              lineNumber,
              `Use of undeclared wire '${wName}' in ${command} '${ffId}'.`
            );
          }
          resolvedWires.push(circuit.getWire(wName));
        }

        const qnWire = resolvedWires[resolvedWires.length - 1]!;
        const qWire = resolvedWires[resolvedWires.length - 2]!;
        const clkWire = resolvedWires[resolvedWires.length - 3]!;
        const dataWires = resolvedWires.slice(0, resolvedWires.length - 3);

        if (qWire.getName() === qnWire.getName()) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Wire '${qWire.getName()}' cannot be driven by both Q and Qn outputs of ${command} '${ffId}'.`
          );
        }

        const ff = FlipFlopFactory.create(
          command,
          ffId,
          dataWires,
          clkWire,
          qWire,
          qnWire,
          sourceName,
          lineNumber
        );
        circuit.addSequentialElement(ff);
      } else if (command === 'INIT') {
        // Syntax: INIT <ffId> 0|1
        if (tokens.length !== 3) {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            'Invalid INIT statement. Expected: INIT <ffId> 0|1'
          );
        }
        const ffId = tokens[1] ?? '';
        const val = tokens[2] ?? '';
        if (val !== '0' && val !== '1') {
          throw new NetlistParseException(
            sourceName,
            lineNumber,
            `Invalid INIT value '${val}' for flip-flop '${ffId}'. Expected '0' or '1'.`
          );
        }
        pendingInits.push({
          ffId,
          state: val === '1' ? LogicState.HIGH : LogicState.LOW,
          lineNumber,
        });
      } else {
        throw new NetlistParseException(
          sourceName,
          lineNumber,
          `Unknown statement/keyword '${commandToken}'.`
        );
      }
    }

    // Apply INIT statements after all flip-flops are declared
    for (const init of pendingInits) {
      const targetFf = circuit.getSequentialElement(init.ffId);
      if (!targetFf) {
        throw new NetlistParseException(
          sourceName,
          init.lineNumber,
          `INIT references unknown flip-flop '${init.ffId}'.`
        );
      }
      targetFf.setInitialState(init.state);
    }

    const lastLine = Math.max(lines.length, 1);
    if (circuit.getPrimaryInputs().length === 0) {
      throw new NetlistParseException(
        sourceName,
        lastLine,
        'No INPUT declared in netlist file.'
      );
    }
    if (circuit.getPrimaryOutputs().length === 0) {
      throw new NetlistParseException(
        sourceName,
        lastLine,
        'No OUTPUT declared in netlist file.'
      );
    }

    const warnings = circuit.validate({ strict: options.strict ?? false });
    return { circuit, warnings };
  }

  /** Convenience helper matching C++ `parseStream` strict validation semantics. */
  public static parseStrict(source: string, sourceName = 'circuit.netlist'): Circuit {
    return NetlistParser.parse(source, sourceName, { strict: true }).circuit;
  }

  static #assertValidWireDeclaration(
    name: string,
    section: string,
    sourceName: string,
    lineNumber: number,
    declaredWires: ReadonlySet<string>
  ): void {
    if (!NetlistParser.isValidIdentifier(name)) {
      throw new NetlistParseException(
        sourceName,
        lineNumber,
        `Invalid identifier '${name}' in ${section} declaration.`
      );
    }
    if (declaredWires.has(name)) {
      throw new NetlistParseException(
        sourceName,
        lineNumber,
        `Duplicate wire declaration '${name}'.`
      );
    }
  }
}
