export function ControlLogo({ markOnly = false }: { markOnly?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3" aria-label="Control">
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="size-9 shrink-0 text-gold"
      >
        <path fill="currentColor" d="M4 35 19 11h9l16 24H32L24 21l-8 14Z" />
      </svg>
      {!markOnly && (
        <span className="text-2xl font-semibold tracking-tight text-fg">
          Control<span className="ml-1 text-gold">.</span>
        </span>
      )}
    </span>
  );
}
