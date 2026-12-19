import { useRef } from 'react';
import {
  Cpu,
  Download,
  Info,
  Moon,
  Play,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { SAMPLE_CATEGORIES, SAMPLE_CIRCUITS } from '../samples';

interface TopBarProps {
  selectedSampleId: string;
  fileName: string;
  theme: ThemeMode;
  isParsing: boolean;
  onSelectSample: (sampleId: string) => void;
  onLoadFile: (file: File) => void;
  onSaveFile: () => void;
  onRun: () => void;
  onReset: () => void;
  onOpenAbout: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  selectedSampleId,
  fileName,
  theme,
  isParsing,
  onSelectSample,
  onLoadFile,
  onSaveFile,
  onRun,
  onReset,
  onOpenAbout,
  onToggleTheme,
}: TopBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand / App Identity */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <Cpu className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
            Digital Circuit &amp; Logic Gate Simulator
          </h1>
          <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
            CSC241 OOP Companion &middot;{' '}
            <span className="font-mono">{fileName}</span>
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <label className="sr-only" htmlFor="sample-circuit-select">
          Select sample circuit
        </label>
        <select
          id="sample-circuit-select"
          value={selectedSampleId}
          onChange={(e) => onSelectSample(e.target.value)}
          className="h-8 rounded-md border px-2.5 text-xs font-medium outline-none transition focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {SAMPLE_CATEGORIES.map((category) => (
            <optgroup key={category} label={category}>
              {SAMPLE_CIRCUITS.filter((s) => s.category === category).map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.name}
                </option>
              ))}
            </optgroup>
          ))}
          {selectedSampleId === 'custom' && (
            <option value="custom">Custom: {fileName}</option>
          )}
        </select>

        <input
          ref={fileInputRef}
          type="file"
          accept=".netlist,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onLoadFile(file);
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="Load a .netlist file from disk"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Load .netlist</span>
        </button>

        <button
          type="button"
          onClick={onSaveFile}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="Save current netlist (Ctrl+S)"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">Save</span>
        </button>

        <button
          type="button"
          onClick={onRun}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          title="Parse & Simulate (Ctrl+Enter)"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>{isParsing ? 'Running…' : 'Simulate'}</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="Reset all inputs to 0"
          aria-label="Reset inputs"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title="About this project"
          aria-label="About project"
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">About</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
