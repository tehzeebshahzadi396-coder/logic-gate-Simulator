import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';

export interface ToastMessage {
  readonly id: number;
  readonly text: string;
  readonly kind: 'success' | 'info' | 'warning' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) {
    return null;
  }

  const icon =
    toast.kind === 'success' ? (
      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
    ) : toast.kind === 'error' ? (
      <XCircle className="h-4 w-4 text-red-400" />
    ) : toast.kind === 'warning' ? (
      <AlertTriangle className="h-4 w-4 text-amber-400" />
    ) : (
      <Info className="h-4 w-4 text-cyan-400" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-12 right-4 z-[60] flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-xl backdrop-blur-sm"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      {icon}
      <span>{toast.text}</span>
    </div>
  );
}
