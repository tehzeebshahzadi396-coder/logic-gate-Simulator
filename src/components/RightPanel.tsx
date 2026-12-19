import { useState } from 'react';
import { Activity, Blocks, Info, Table2, Waves } from 'lucide-react';
import type {
  Circuit,
  LogicState,
  PropagationPass,
  StateTable,
  TruthTable,
} from '../engine';
import type { ClockEdgeLog, WaveformSample } from '../hooks/useCircuitSimulator';
import { CircuitInfoTab } from './CircuitInfoTab';
import { OopConceptsTab } from './OopConceptsTab';
import { SignalTraceTab } from './SignalTraceTab';
import { StateTableTab } from './StateTableTab';
import { TruthTableTab } from './TruthTableTab';
import { WaveformTab } from './WaveformTab';

export type InspectorTab = 'truth-table' | 'trace' | 'waveform' | 'info' | 'oop';

interface RightPanelProps {
  circuit: Circuit | null;
  fileName: string;
  hasSequential: boolean;
  truthTable: TruthTable | null;
  stateTable: StateTable | null;
  currentInputs: Readonly<Record<string, LogicState>>;
  wireStates: Readonly<Record<string, LogicState>>;
  trace: readonly PropagationPass[];
  clockEdgeLogs: readonly ClockEdgeLog[];
  waveformSignals: readonly string[];
  waveformSamples: readonly WaveformSample[];
  activeTraceIndex: number | null;
  isPlayingTrace: boolean;
  lastPassCount: number;
  onSelectStep: (index: number | null) => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onTogglePlay: () => void;
  onClearWaveform: () => void;
}

export function RightPanel(props: RightPanelProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('truth-table');

  const tabs: ReadonlyArray<{ id: InspectorTab; label: string; icon: typeof Table2 }> = [
    {
      id: 'truth-table',
      label: props.hasSequential ? 'State' : 'Truth',
      icon: Table2,
    },
    { id: 'trace', label: 'Trace', icon: Activity },
    { id: 'waveform', label: 'Wave', icon: Waves },
    { id: 'info', label: 'Info', icon: Info },
    { id: 'oop', label: 'OOP', icon: Blocks },
  ];

  return (
    <aside
      className="flex h-full min-h-[320px] flex-col overflow-hidden border-l"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label="Circuit inspector"
    >
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Inspector views"
        className="grid grid-cols-5 border-b"
        style={{
          backgroundColor: 'var(--bg-surface-alt)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              title={
                tab.id === 'truth-table'
                  ? props.hasSequential
                    ? 'State Table'
                    : 'Truth Table'
                  : tab.id === 'trace'
                    ? 'Signal Trace'
                    : tab.id === 'waveform'
                      ? 'Waveform Timing Diagram'
                      : tab.id === 'info'
                        ? 'Circuit Info'
                        : 'OOP Concepts'
              }
              className="flex cursor-pointer flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-2 text-[10px] font-medium transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset"
              style={{
                borderBottomColor: isSelected ? 'var(--accent)' : 'transparent',
                color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                backgroundColor: isSelected ? 'var(--bg-surface)' : 'transparent',
              }}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel */}
      <div className="min-h-0 flex-1 overflow-hidden" role="tabpanel">
        {activeTab === 'truth-table' &&
          (props.hasSequential ? (
            <StateTableTab
              circuit={props.circuit}
              table={props.stateTable}
              currentInputs={props.currentInputs}
            />
          ) : (
            <TruthTableTab
              table={props.truthTable}
              fileName={props.fileName}
              currentInputs={props.currentInputs}
            />
          ))}
        {activeTab === 'trace' && (
          <SignalTraceTab
            trace={props.trace}
            clockEdgeLogs={props.clockEdgeLogs}
            hasSequential={props.hasSequential}
            activeTraceIndex={props.activeTraceIndex}
            isPlayingTrace={props.isPlayingTrace}
            lastPassCount={props.lastPassCount}
            onSelectStep={props.onSelectStep}
            onStepForward={props.onStepForward}
            onStepBack={props.onStepBack}
            onTogglePlay={props.onTogglePlay}
          />
        )}
        {activeTab === 'waveform' && (
          <WaveformTab
            signals={props.waveformSignals}
            samples={props.waveformSamples}
            onClear={props.onClearWaveform}
          />
        )}
        {activeTab === 'info' && (
          <CircuitInfoTab circuit={props.circuit} wireStates={props.wireStates} />
        )}
        {activeTab === 'oop' && <OopConceptsTab />}
      </div>
    </aside>
  );
}
