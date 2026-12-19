export function Footer() {
  return (
    <footer
      className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-1.5 text-[11px]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      <span>Digital Circuit &amp; Logic Gate Simulator | CSC241 &ndash; OOP</span>
      <span className="font-mono text-[10px]">
        Three-Valued Kleene Logic &middot; C++17 OOP Companion
      </span>
    </footer>
  );
}
