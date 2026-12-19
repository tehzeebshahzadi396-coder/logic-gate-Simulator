/**
 * @file Exceptions.ts
 * @brief Custom exception hierarchy for the Logic Gate Simulator.
 *
 * OOP Concept Demonstrated: EXCEPTION HANDLING & INHERITANCE
 * Mirrors the C++17 exception hierarchy rooted at `SimulatorException`
 * (extending `std::runtime_error`), adapted idiomatically to TypeScript `Error`.
 */

export class SimulatorException extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'SimulatorException';
  }
}

/**
 * Thrown during netlist parsing, reporting source filename and 1-indexed line number.
 */
export class NetlistParseException extends SimulatorException {
  public readonly fileName: string;
  public readonly lineNumber: number;
  public readonly rawMessage: string;

  public constructor(fileName: string, lineNumber: number, message: string) {
    super(`${fileName}:${lineNumber}: ${message}`);
    this.name = 'NetlistParseException';
    this.fileName = fileName;
    this.lineNumber = lineNumber;
    this.rawMessage = message;
  }
}

/**
 * Thrown when an unrecognized gate type is encountered in a netlist or GateFactory.
 */
export class UnknownGateTypeException extends NetlistParseException {
  public readonly gateType: string;

  public constructor(fileName: string, lineNumber: number, gateType: string) {
    super(fileName, lineNumber, `Unknown gate type '${gateType}'`);
    this.name = 'UnknownGateTypeException';
    this.gateType = gateType;
  }
}

/**
 * Thrown when a circuit contains a combinational feedback loop or fails to converge.
 */
export class CircuitInstabilityException extends SimulatorException {
  public readonly cyclePath?: readonly string[];
  public readonly lineNumber?: number;

  public constructor(message: string, cyclePath?: readonly string[], lineNumber?: number) {
    super(message);
    this.name = 'CircuitInstabilityException';
    this.cyclePath = cyclePath;
    this.lineNumber = lineNumber;
  }
}

/**
 * Thrown in strict validation mode when a gate input or primary output has no driver.
 */
export class UnconnectedPinException extends SimulatorException {
  public readonly wireName: string;
  public readonly lineNumber?: number;

  public constructor(message: string, wireName: string, lineNumber?: number) {
    super(message);
    this.name = 'UnconnectedPinException';
    this.wireName = wireName;
    this.lineNumber = lineNumber;
  }
}

/**
 * Thrown when a single wire is driven by more than one source (bus contention).
 */
export class MultipleDriverException extends SimulatorException {
  public readonly wireName: string;
  public readonly lineNumber?: number;

  public constructor(message: string, wireName: string, lineNumber?: number) {
    super(message);
    this.name = 'MultipleDriverException';
    this.wireName = wireName;
    this.lineNumber = lineNumber;
  }
}

/**
 * Thrown on invalid signal manipulation (e.g., driving a non-primary input).
 */
export class IllegalSignalStateException extends SimulatorException {
  public constructor(message: string) {
    super(message);
    this.name = 'IllegalSignalStateException';
  }
}
