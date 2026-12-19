import { useCallback, useEffect, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { CircuitDiagram } from './components/CircuitDiagram';
import { ClockControlsBar } from './components/ClockControlsBar';
import { DiagnosticConsole } from './components/DiagnosticConsole';
import { Footer } from './components/Footer';
import { NetlistEditor } from './components/NetlistEditor';
import { RightPanel } from './components/RightPanel';
import { TopBar } from './components/TopBar';
import { useCircuitSimulator } from './hooks/useCircuitSimulator';
import { useTheme } from './hooks/useTheme';
import { downloadTextFile, readFileAsText } from './utils/fileHelpers';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const sim = useCircuitSimulator();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [focusLineRequest, setFocusLineRequest] = useState<{ line: number; nonce: number } | null>(
    null
  );

  const handleSaveNetlist = useCallback(() => {
    const safeName = sim.fileName.endsWith('.netlist') ? sim.fileName : `${sim.fileName}.netlist`;
    downloadTextFile(safeName, sim.netlistText, 'text/plain;charset=utf-8');
    sim.appendDiagnostic('info', 'SAVE', `Saved '${safeName}'.`);
  }, [sim]);

  const handleLoadFile = useCallback(
    async (file: File) => {
      try {
        const content = await readFileAsText(file);
        sim.loadUploadedFile(file.name, content);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unable to read netlist file.';
        sim.appendDiagnostic('error', 'FILE_IO', message);
      }
    },
    [sim]
  );

  // Global keyboard shortcuts: Ctrl+Enter = Simulate, Ctrl+S = Save .netlist
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        sim.runSimulation();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveNetlist();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveNetlist, sim]);

  const activePass =
    sim.activeTraceIndex !== null ? (sim.trace[sim.activeTraceIndex] ?? null) : null;

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <TopBar
        selectedSampleId={sim.selectedSampleId}
        fileName={sim.fileName}
        theme={theme}
        isParsing={sim.isParsing}
        onSelectSample={sim.selectSample}
        onLoadFile={(file) => {
          void handleLoadFile(file);
        }}
        onSaveFile={handleSaveNetlist}
        onRun={sim.runSimulation}
        onReset={sim.resetInputs}
        onOpenAbout={() => setAboutOpen(true)}
        onToggleTheme={toggleTheme}
      />

      {/* Main 3-panel desktop layout (30% / 45% / 25%), vertically stacked on tablet/mobile */}
      <main className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(260px,auto)_minmax(380px,auto)_minmax(340px,auto)] overflow-auto lg:grid-cols-[30%_45%_25%] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
        <NetlistEditor
          value={sim.netlistText}
          fileName={sim.fileName}
          error={sim.error}
          focusLineRequest={focusLineRequest}
          onChange={(text) => sim.setNetlistText(text)}
        />

        <CircuitDiagram
          layout={sim.layout}
          wireStates={sim.displayWireStates}
          changedWiresPulse={sim.changedWiresPulse}
          capturedFfIds={sim.capturedFfIds}
          activePass={activePass}
          clockControls={
            sim.hasSequential ? (
              <ClockControlsBar
                clockValue={sim.clockValue}
                clockCycle={sim.clockCycle}
                isAutoClock={sim.isAutoClock}
                clockFreqHz={sim.clockFreqHz}
                onToggleClock={sim.toggleClock}
                onStepClock={sim.stepClock}
                onPulseClock={sim.pulseClock}
                onToggleAutoClock={sim.toggleAutoClock}
                onChangeFreqHz={sim.setClockFreqHz}
              />
            ) : undefined
          }
          hasError={sim.error !== null && !sim.error.isSequentialWarning}
          isSequentialWarning={sim.error?.isSequentialWarning === true}
          errorMessage={sim.error?.message}
          onToggleInput={sim.toggleInput}
        />

        <RightPanel
          circuit={sim.circuit}
          fileName={sim.fileName}
          hasSequential={sim.hasSequential}
          truthTable={sim.truthTable}
          stateTable={sim.stateTable}
          currentInputs={sim.inputValues}
          wireStates={sim.displayWireStates}
          trace={sim.trace}
          clockEdgeLogs={sim.clockEdgeLogs}
          waveformSignals={sim.waveformSignals}
          waveformSamples={sim.waveformSamples}
          activeTraceIndex={sim.activeTraceIndex}
          isPlayingTrace={sim.isPlayingTrace}
          lastPassCount={sim.lastPassCount}
          onSelectStep={sim.setTraceStep}
          onStepForward={sim.stepTraceForward}
          onStepBack={sim.stepTraceBack}
          onTogglePlay={sim.toggleTracePlayback}
          onClearWaveform={sim.clearWaveform}
        />
      </main>

      <DiagnosticConsole
        entries={sim.diagnostics}
        warningCount={sim.warnings.length + (sim.error?.isSequentialWarning ? 1 : 0)}
        hasError={sim.error !== null && !sim.error.isSequentialWarning}
        onClear={sim.clearDiagnostics}
        onJumpToLine={(line) => setFocusLineRequest({ line, nonce: Date.now() })}
      />

      <Footer />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

export default App;
