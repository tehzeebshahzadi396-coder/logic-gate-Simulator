/**
 * @file circuitLayout.ts
 * @brief Topological layered auto-layout and orthogonal wire router for SVG rendering.
 *
 * Supports both combinational `Gate` nodes and rising-edge `SequentialElement` flip-flops.
 * Flip-flop outputs (`Q`, `Qn`) act as topological cut points so feedback paths route
 * cleanly around the schematic instead of causing recursion.
 */

import type { Circuit, FlipFlopTypeName, GateTypeName } from '../engine';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface InputNodeLayout {
  readonly kind: 'input';
  readonly id: string;
  readonly wireName: string;
  readonly floating: boolean;
  readonly isClock: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly outPin: Point;
}

export interface GateNodeLayout {
  readonly kind: 'gate';
  readonly id: string;
  readonly type: GateTypeName;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly inputPins: readonly { readonly wireName: string; readonly point: Point }[];
  readonly outWireName: string;
  readonly outPin: Point;
}

export interface FlipFlopPinLayout {
  readonly label: string;
  readonly wireName: string;
  readonly isClock?: boolean;
  readonly point: Point;
}

export interface FlipFlopNodeLayout {
  readonly kind: 'flipflop';
  readonly id: string;
  readonly type: FlipFlopTypeName;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly inputPins: readonly FlipFlopPinLayout[];
  readonly qWireName: string;
  readonly qnWireName: string;
  readonly qPin: Point;
  readonly qnPin: Point;
}

export interface OutputNodeLayout {
  readonly kind: 'output';
  readonly id: string;
  readonly wireName: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly inPin: Point;
}

export interface WireEdgeLayout {
  readonly id: string;
  readonly wireName: string;
  readonly sourceLabel: string;
  readonly targetLabel: string;
  readonly pathD: string;
  readonly start: Point;
  readonly end: Point;
  readonly midPoint: Point;
  readonly trunkX: number;
  readonly isFeedback?: boolean;
}

export interface JunctionDot {
  readonly wireName: string;
  readonly point: Point;
}

export interface CircuitLayout {
  readonly width: number;
  readonly height: number;
  readonly inputs: readonly InputNodeLayout[];
  readonly gates: readonly GateNodeLayout[];
  readonly flipFlops: readonly FlipFlopNodeLayout[];
  readonly outputs: readonly OutputNodeLayout[];
  readonly edges: readonly WireEdgeLayout[];
  readonly junctions: readonly JunctionDot[];
}

const INPUT_W = 104;
const INPUT_H = 34;
const GATE_W = 86;
const GATE_MIN_H = 54;
const FF_W = 108;
const FF_MIN_H = 92;
const OUTPUT_W = 104;
const OUTPUT_H = 36;
const PAD_X = 52;
const PAD_Y = 56;
const LAYER_GAP = 108;
const NODE_GAP_Y = 44;

function gateHeightForInputs(inputCount: number): number {
  return Math.max(GATE_MIN_H, inputCount * 16 + 20);
}

function ffHeightForInputs(dataInputCount: number): number {
  return Math.max(FF_MIN_H, (dataInputCount + 1) * 26 + 22);
}

/** Builds a rounded-corner orthogonal SVG path between points. */
function buildRoundedOrthogonalPath(points: readonly Point[], radius = 5): string {
  if (points.length === 0) {
    return '';
  }
  const first = points[0];
  if (!first) {
    return '';
  }
  if (points.length === 1) {
    return `M ${first.x} ${first.y}`;
  }

  const cleaned: Point[] = [first];
  for (let i = 1; i < points.length; i += 1) {
    const prev = cleaned[cleaned.length - 1];
    const curr = points[i];
    if (prev && curr && (Math.abs(prev.x - curr.x) > 0.5 || Math.abs(prev.y - curr.y) > 0.5)) {
      cleaned.push(curr);
    }
  }
  if (cleaned.length < 2) {
    return `M ${first.x} ${first.y}`;
  }

  let d = `M ${cleaned[0]!.x.toFixed(1)} ${cleaned[0]!.y.toFixed(1)}`;
  for (let i = 1; i < cleaned.length - 1; i += 1) {
    const prev = cleaned[i - 1]!;
    const curr = cleaned[i]!;
    const next = cleaned[i + 1]!;

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 0.8 || (dx1 === 0 && dx2 === 0) || (dy1 === 0 && dy2 === 0)) {
      d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    } else {
      const p1x = curr.x - (dx1 / len1) * r;
      const p1y = curr.y - (dy1 / len1) * r;
      const p2x = curr.x + (dx2 / len2) * r;
      const p2y = curr.y + (dy2 / len2) * r;
      d += ` L ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
    }
  }

  const last = cleaned[cleaned.length - 1]!;
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

type NodeRef = { kind: 'gate'; index: number } | { kind: 'ff'; index: number };

export function computeCircuitLayout(circuit: Circuit): CircuitLayout {
  const gates = circuit.getGates();
  const flipFlops = circuit.getSequentialElements();
  const primaryInputs = circuit.getPrimaryInputs();
  const primaryOutputs = circuit.getPrimaryOutputs();
  const clockNames = new Set(circuit.getClockWireNames());

  // Map output wire -> producing node
  const gateProducer = new Map<string, number>();
  gates.forEach((gate, idx) => {
    gateProducer.set(gate.getOutput().getName(), idx);
  });
  const ffProducer = new Map<string, number>();
  flipFlops.forEach((ff, idx) => {
    ffProducer.set(ff.getQWire().getName(), idx);
    ffProducer.set(ff.getQnWire().getName(), idx);
  });

  // Identify floating wires consumed by gates, flip-flops, or primary outputs
  const primaryInputSet = new Set(primaryInputs);
  const floatingWires: string[] = [];
  const floatingSet = new Set<string>();
  const registerFloating = (name: string): void => {
    if (
      !primaryInputSet.has(name) &&
      !gateProducer.has(name) &&
      !ffProducer.has(name) &&
      !floatingSet.has(name)
    ) {
      floatingSet.add(name);
      floatingWires.push(name);
    }
  };
  for (const gate of gates) {
    for (const w of gate.getInputs()) {
      registerFloating(w.getName());
    }
  }
  for (const ff of flipFlops) {
    for (const w of ff.getDataInputs()) {
      registerFloating(w.getName());
    }
    registerFloating(ff.getClockWire().getName());
  }
  for (const outName of primaryOutputs) {
    registerFloating(outName);
  }

  // Layering:
  // - Gates use acyclic gate-to-gate dependencies (FF outputs treated as layer-0 cut points if cyclic).
  // - Flip-flops are ordered left-to-right across shift registers & ripple chains while breaking cycles.
  const gateLayer = new Map<number, number>();
  const visitingGate = new Set<number>();
  const computeGateLayer = (idx: number): number => {
    const cached = gateLayer.get(idx);
    if (cached !== undefined) {
      return cached;
    }
    if (visitingGate.has(idx)) {
      return 1;
    }
    visitingGate.add(idx);
    const gate = gates[idx];
    let maxDriver = 0;
    if (gate) {
      for (const inWire of gate.getInputs()) {
        const gIdx = gateProducer.get(inWire.getName());
        if (gIdx !== undefined) {
          maxDriver = Math.max(maxDriver, computeGateLayer(gIdx));
        }
      }
    }
    visitingGate.delete(idx);
    const layer = maxDriver + 1;
    gateLayer.set(idx, layer);
    return layer;
  };
  for (let i = 0; i < gates.length; i += 1) {
    computeGateLayer(i);
  }

  const ffLayer = new Map<number, number>();
  const visitingFf = new Set<number>();
  const computeFfLayer = (idx: number): number => {
    const cached = ffLayer.get(idx);
    if (cached !== undefined) {
      return cached;
    }
    if (visitingFf.has(idx)) {
      return 1;
    }
    visitingFf.add(idx);
    const ff = flipFlops[idx];
    let maxDriver = 0;
    if (ff) {
      const pins = [...ff.getDataInputs(), ff.getClockWire()];
      for (const w of pins) {
        const wName = w.getName();
        const gIdx = gateProducer.get(wName);
        if (gIdx !== undefined) {
          maxDriver = Math.max(maxDriver, gateLayer.get(gIdx) ?? 1);
        }
        const fIdx = ffProducer.get(wName);
        if (fIdx !== undefined && fIdx !== idx) {
          // Only cascade forward when not creating a back-edge (breaks self-feedback / sync counters)
          if (!visitingFf.has(fIdx)) {
            maxDriver = Math.max(maxDriver, computeFfLayer(fIdx));
          }
        }
      }
    }
    visitingFf.delete(idx);
    const layer = maxDriver + 1;
    ffLayer.set(idx, layer);
    return layer;
  };
  for (let i = 0; i < flipFlops.length; i += 1) {
    computeFfLayer(i);
  }

  let maxMiddleLayer = 0;
  for (const l of gateLayer.values()) {
    maxMiddleLayer = Math.max(maxMiddleLayer, l);
  }
  for (const l of ffLayer.values()) {
    maxMiddleLayer = Math.max(maxMiddleLayer, l);
  }
  const outputLayer = Math.max(1, maxMiddleLayer + 1);

  // Group nodes by layer
  const nodesByLayer = new Map<number, NodeRef[]>();
  const layerWidth = new Map<number, number>();
  for (let l = 1; l <= maxMiddleLayer; l += 1) {
    nodesByLayer.set(l, []);
    layerWidth.set(l, GATE_W);
  }
  gates.forEach((_, idx) => {
    const l = gateLayer.get(idx) ?? 1;
    nodesByLayer.get(l)?.push({ kind: 'gate', index: idx });
  });
  flipFlops.forEach((_, idx) => {
    const l = ffLayer.get(idx) ?? 1;
    nodesByLayer.get(l)?.push({ kind: 'ff', index: idx });
    layerWidth.set(l, FF_W);
  });

  // Assign X per layer
  const layerX = new Map<number, number>();
  let cursorX = PAD_X;
  layerX.set(0, cursorX);
  cursorX += INPUT_W + LAYER_GAP;

  for (let l = 1; l <= maxMiddleLayer; l += 1) {
    layerX.set(l, cursorX);
    cursorX += (layerWidth.get(l) ?? GATE_W) + LAYER_GAP;
  }
  layerX.set(outputLayer, cursorX);

  const nodeHeight = (ref: NodeRef): number => {
    if (ref.kind === 'gate') {
      const g = gates[ref.index];
      return g ? gateHeightForInputs(g.getInputs().length) : GATE_MIN_H;
    }
    const ff = flipFlops[ref.index];
    return ff ? ffHeightForInputs(ff.getDataInputs().length) : FF_MIN_H;
  };

  // Compute heights
  const layer0Names = [...primaryInputs, ...floatingWires];
  const layerHeights = new Map<number, number>();
  layerHeights.set(
    0,
    layer0Names.length * (INPUT_H + NODE_GAP_Y) - (layer0Names.length > 0 ? NODE_GAP_Y : 0)
  );
  for (let l = 1; l <= maxMiddleLayer; l += 1) {
    const list = nodesByLayer.get(l) ?? [];
    const total = list.reduce((acc, r) => acc + nodeHeight(r) + NODE_GAP_Y, -NODE_GAP_Y);
    layerHeights.set(l, Math.max(0, total));
  }
  layerHeights.set(
    outputLayer,
    primaryOutputs.length * (OUTPUT_H + NODE_GAP_Y) - (primaryOutputs.length > 0 ? NODE_GAP_Y : 0)
  );

  let maxLayerHeight = 0;
  for (const h of layerHeights.values()) {
    maxLayerHeight = Math.max(maxLayerHeight, h);
  }
  const contentHeight = Math.max(240, maxLayerHeight);

  // Place Layer 0: primary inputs + floating stubs
  const inputLayouts: InputNodeLayout[] = [];
  const sourceOrderY = new Map<string, number>();
  const wireSourcePin = new Map<string, { point: Point; label: string; layer: number }>();

  let y0 = PAD_Y + (contentHeight - (layerHeights.get(0) ?? 0)) / 2;
  for (const name of layer0Names) {
    const isFloating = floatingSet.has(name);
    const x = layerX.get(0) ?? PAD_X;
    const outPin: Point = { x: x + INPUT_W, y: y0 + INPUT_H / 2 };
    inputLayouts.push({
      kind: 'input',
      id: `in:${name}`,
      wireName: name,
      floating: isFloating,
      isClock: clockNames.has(name),
      x,
      y: y0,
      width: INPUT_W,
      height: INPUT_H,
      layer: 0,
      outPin,
    });
    sourceOrderY.set(name, outPin.y);
    wireSourcePin.set(name, {
      point: outPin,
      label: isFloating ? `floating (${name})` : `INPUT ${name}`,
      layer: 0,
    });
    y0 += INPUT_H + NODE_GAP_Y;
  }

  // Place middle layers (gates & flip-flops)
  const gateLayouts: GateNodeLayout[] = [];
  const ffLayouts: FlipFlopNodeLayout[] = [];

  for (let l = 1; l <= maxMiddleLayer; l += 1) {
    const refs = [...(nodesByLayer.get(l) ?? [])];
    refs.sort((a, b) => {
      const avgY = (ref: NodeRef): number => {
        if (ref.kind === 'gate') {
          const g = gates[ref.index];
          if (!g) return 0;
          const ys = g.getInputs().map((w) => sourceOrderY.get(w.getName()) ?? 0);
          return ys.length > 0 ? ys.reduce((s, v) => s + v, 0) / ys.length : 0;
        }
        const ff = flipFlops[ref.index];
        if (!ff) return 0;
        const ys = ff.getDataInputs().map((w) => sourceOrderY.get(w.getName()) ?? 0);
        return ys.length > 0 ? ys.reduce((s, v) => s + v, 0) / ys.length : 0;
      };
      return avgY(a) - avgY(b);
    });

    let yn = PAD_Y + (contentHeight - (layerHeights.get(l) ?? 0)) / 2;
    const xn = layerX.get(l) ?? PAD_X;
    const colW = layerWidth.get(l) ?? GATE_W;

    for (const ref of refs) {
      if (ref.kind === 'gate') {
        const gate = gates[ref.index];
        if (!gate) continue;
        const gh = gateHeightForInputs(gate.getInputs().length);
        const gx = xn + (colW - GATE_W) / 2;
        const inputPins = gate.getInputs().map((wire, pIdx) => ({
          wireName: wire.getName(),
          point: {
            x: gx,
            y: yn + ((pIdx + 1) * gh) / (gate.getInputs().length + 1),
          },
        }));
        const outPin: Point = { x: gx + GATE_W, y: yn + gh / 2 };
        const outWireName = gate.getOutput().getName();
        gateLayouts.push({
          kind: 'gate',
          id: gate.getId(),
          type: gate.getTypeName(),
          x: gx,
          y: yn,
          width: GATE_W,
          height: gh,
          layer: l,
          inputPins,
          outWireName,
          outPin,
        });
        sourceOrderY.set(outWireName, outPin.y);
        wireSourcePin.set(outWireName, {
          point: outPin,
          label: `${gate.getId()} (${gate.getTypeName()})`,
          layer: l,
        });
        yn += gh + NODE_GAP_Y;
      } else {
        const ff = flipFlops[ref.index];
        if (!ff) continue;
        const dataInputs = ff.getDataInputs();
        const pinLabels = ff.getInputPinNames();
        const fh = ffHeightForInputs(dataInputs.length);
        const totalInPins = dataInputs.length + 1; // data pins + CLK
        const inputPins: FlipFlopPinLayout[] = [];
        dataInputs.forEach((w, pIdx) => {
          inputPins.push({
            label: pinLabels[pIdx] ?? `IN${pIdx}`,
            wireName: w.getName(),
            point: {
              x: xn,
              y: yn + ((pIdx + 1) * fh) / (totalInPins + 1),
            },
          });
        });
        inputPins.push({
          label: 'CLK',
          wireName: ff.getClockWire().getName(),
          isClock: true,
          point: {
            x: xn,
            y: yn + (totalInPins * fh) / (totalInPins + 1),
          },
        });
        const qPin: Point = { x: xn + FF_W, y: yn + fh * 0.34 };
        const qnPin: Point = { x: xn + FF_W, y: yn + fh * 0.7 };
        const qName = ff.getQWire().getName();
        const qnName = ff.getQnWire().getName();

        ffLayouts.push({
          kind: 'flipflop',
          id: ff.getId(),
          type: ff.getTypeName(),
          x: xn,
          y: yn,
          width: FF_W,
          height: fh,
          layer: l,
          inputPins,
          qWireName: qName,
          qnWireName: qnName,
          qPin,
          qnPin,
        });
        sourceOrderY.set(qName, qPin.y);
        sourceOrderY.set(qnName, qnPin.y);
        wireSourcePin.set(qName, {
          point: qPin,
          label: `${ff.getId()} (${ff.getTypeName()} Q)`,
          layer: l,
        });
        wireSourcePin.set(qnName, {
          point: qnPin,
          label: `${ff.getId()} (${ff.getTypeName()} Qn)`,
          layer: l,
        });
        yn += fh + NODE_GAP_Y;
      }
    }
  }

  // Place Outputs ordered by driver Y
  const orderedOutputs = [...primaryOutputs].sort((a, b) => {
    const ya = sourceOrderY.get(a) ?? 0;
    const yb = sourceOrderY.get(b) ?? 0;
    if (Math.abs(ya - yb) > 0.1) {
      return ya - yb;
    }
    return primaryOutputs.indexOf(a) - primaryOutputs.indexOf(b);
  });

  const outputLayouts: OutputNodeLayout[] = [];
  let yo = PAD_Y + (contentHeight - (layerHeights.get(outputLayer) ?? 0)) / 2;
  const xo = layerX.get(outputLayer) ?? PAD_X;
  for (const name of orderedOutputs) {
    const inPin: Point = { x: xo, y: yo + OUTPUT_H / 2 };
    outputLayouts.push({
      kind: 'output',
      id: `out:${name}`,
      wireName: name,
      x: xo,
      y: yo,
      width: OUTPUT_W,
      height: OUTPUT_H,
      layer: outputLayer,
      inPin,
    });
    yo += OUTPUT_H + NODE_GAP_Y;
  }

  // Gather all directed wire connections
  interface RawConn {
    wireName: string;
    start: Point;
    end: Point;
    sourceLabel: string;
    targetLabel: string;
    sourceLayer: number;
    targetLayer: number;
  }
  const rawConns: RawConn[] = [];

  for (const g of gateLayouts) {
    for (const pin of g.inputPins) {
      const src = wireSourcePin.get(pin.wireName);
      if (src) {
        rawConns.push({
          wireName: pin.wireName,
          start: src.point,
          end: pin.point,
          sourceLabel: src.label,
          targetLabel: `${g.id} (${g.type})`,
          sourceLayer: src.layer,
          targetLayer: g.layer,
        });
      }
    }
  }
  for (const ff of ffLayouts) {
    for (const pin of ff.inputPins) {
      const src = wireSourcePin.get(pin.wireName);
      if (src) {
        rawConns.push({
          wireName: pin.wireName,
          start: src.point,
          end: pin.point,
          sourceLabel: src.label,
          targetLabel: `${ff.id}.${pin.label}`,
          sourceLayer: src.layer,
          targetLayer: ff.layer,
        });
      }
    }
  }
  for (const out of outputLayouts) {
    const src = wireSourcePin.get(out.wireName);
    if (src) {
      rawConns.push({
        wireName: out.wireName,
        start: src.point,
        end: out.inPin,
        sourceLabel: src.label,
        targetLabel: `OUTPUT ${out.wireName}`,
        sourceLayer: src.layer,
        targetLayer: out.layer,
      });
    }
  }

  // Channel X per forward wire
  const wiresPerChannel = new Map<number, string[]>();
  for (const conn of rawConns) {
    if (conn.targetLayer <= conn.sourceLayer) {
      continue;
    }
    const list = wiresPerChannel.get(conn.sourceLayer) ?? [];
    if (!list.includes(conn.wireName)) {
      list.push(conn.wireName);
      wiresPerChannel.set(conn.sourceLayer, list);
    }
  }
  const trunkXByWire = new Map<string, number>();
  for (const [sLayer, wireNames] of wiresPerChannel.entries()) {
    const baseRight =
      sLayer === 0
        ? (layerX.get(0) ?? PAD_X) + INPUT_W
        : (layerX.get(sLayer) ?? PAD_X) + (layerWidth.get(sLayer) ?? GATE_W);
    const channelStart = baseRight + 16;
    const channelWidth = Math.max(24, LAYER_GAP - 32);
    const count = wireNames.length;
    wireNames.forEach((wName, idx) => {
      const offset = count === 1 ? channelWidth * 0.5 : (channelWidth * idx) / (count - 1);
      trunkXByWire.set(wName, channelStart + offset);
    });
  }

  const edges: WireEdgeLayout[] = [];
  const fanoutByWire = new Map<string, RawConn[]>();
  let feedbackLaneIdx = 0;

  rawConns.forEach((conn, idx) => {
    const existing = fanoutByWire.get(conn.wireName) ?? [];
    existing.push(conn);
    fanoutByWire.set(conn.wireName, existing);

    const isFeedback = conn.targetLayer <= conn.sourceLayer;
    let pts: Point[];
    let trunkX = trunkXByWire.get(conn.wireName) ?? (conn.start.x + conn.end.x) / 2;

    if (isFeedback) {
      // Route feedback paths cleanly along bottom return rails
      const returnY = PAD_Y + contentHeight + 24 + feedbackLaneIdx * 14;
      feedbackLaneIdx += 1;
      const rightStubX = conn.start.x + 20;
      const leftStubX = conn.end.x - 20;
      trunkX = (rightStubX + leftStubX) / 2;
      pts = [
        conn.start,
        { x: rightStubX, y: conn.start.y },
        { x: rightStubX, y: returnY },
        { x: leftStubX, y: returnY },
        { x: leftStubX, y: conn.end.y },
        conn.end,
      ];
    } else if (Math.abs(conn.start.y - conn.end.y) < 1 && conn.targetLayer - conn.sourceLayer === 1) {
      pts = [conn.start, conn.end];
    } else if (conn.targetLayer - conn.sourceLayer > 1) {
      const bypassOffset = ((idx % 5) - 2) * 8;
      const midLaneY =
        conn.start.y <= contentHeight / 2 + PAD_Y
          ? Math.max(20, conn.start.y - 30 + bypassOffset)
          : Math.min(PAD_Y * 2 + contentHeight - 20, conn.start.y + 30 + bypassOffset);
      const entryX = conn.end.x - 18;
      const crossesNode =
        gateLayouts.some(
          (g) =>
            g.layer > conn.sourceLayer &&
            g.layer < conn.targetLayer &&
            Math.abs(g.y + g.height / 2 - conn.end.y) < g.height * 0.72
        ) ||
        ffLayouts.some(
          (f) =>
            f.layer > conn.sourceLayer &&
            f.layer < conn.targetLayer &&
            conn.end.y >= f.y - 10 &&
            conn.end.y <= f.y + f.height + 10
        );
      if (crossesNode) {
        pts = [
          conn.start,
          { x: trunkX, y: conn.start.y },
          { x: trunkX, y: midLaneY },
          { x: entryX, y: midLaneY },
          { x: entryX, y: conn.end.y },
          conn.end,
        ];
      } else {
        pts = [
          conn.start,
          { x: trunkX, y: conn.start.y },
          { x: trunkX, y: conn.end.y },
          conn.end,
        ];
      }
    } else {
      pts = [
        conn.start,
        { x: trunkX, y: conn.start.y },
        { x: trunkX, y: conn.end.y },
        conn.end,
      ];
    }

    edges.push({
      id: `edge:${conn.wireName}:${idx}`,
      wireName: conn.wireName,
      sourceLabel: conn.sourceLabel,
      targetLabel: conn.targetLabel,
      pathD: buildRoundedOrthogonalPath(pts, 5),
      start: conn.start,
      end: conn.end,
      midPoint: { x: trunkX, y: (conn.start.y + conn.end.y) / 2 },
      trunkX,
      isFeedback,
    });
  });

  // Junction dots where forward wires branch out
  const junctions: JunctionDot[] = [];
  for (const [wireName, conns] of fanoutByWire.entries()) {
    if (conns.length < 2) continue;
    const trunkX = trunkXByWire.get(wireName);
    const startY = conns[0]?.start.y;
    if (trunkX !== undefined && startY !== undefined) {
      junctions.push({ wireName, point: { x: trunkX, y: startY } });
    }
  }

  const totalWidth = (layerX.get(outputLayer) ?? PAD_X) + OUTPUT_W + PAD_X;
  const totalHeight = contentHeight + PAD_Y * 2 + Math.max(0, feedbackLaneIdx * 14);

  return {
    width: Math.max(540, totalWidth),
    height: Math.max(340, totalHeight),
    inputs: inputLayouts,
    gates: gateLayouts,
    flipFlops: ffLayouts,
    outputs: outputLayouts,
    edges,
    junctions,
  };
}
