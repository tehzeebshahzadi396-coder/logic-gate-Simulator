import { Blocks } from 'lucide-react';
import { OOP_CONCEPTS } from '../utils/oopConcepts';

export function OopConceptsTab() {
  return (
    <div className="h-full space-y-3 overflow-auto p-3">
      <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <Blocks className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>Live mapping between CSC241 C++ OOP concepts and the TS engine.</span>
      </div>

      {OOP_CONCEPTS.map((item) => (
        <article
          key={item.id}
          className="rounded-lg border p-3"
          style={{
            backgroundColor: 'var(--bg-surface-alt)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-1.5">
            <h3 className="text-xs font-semibold">{item.title}</h3>
            <span
              className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {item.badge}
            </span>
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {item.summary}
          </p>

          <div className="mt-2 flex flex-wrap gap-1">
            {item.files.map((file) => (
              <span
                key={file}
                className="rounded px-1.5 py-0.5 font-mono text-[9.5px]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--tok-id)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {file}
              </span>
            ))}
          </div>

          <pre
            className="mt-2 overflow-x-auto rounded-md border p-2 font-mono text-[10px] leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-code)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <code>{item.snippet}</code>
          </pre>

          <div className="mt-1.5 font-mono text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
            C++17: {item.cppMapping}
          </div>
        </article>
      ))}
    </div>
  );
}
