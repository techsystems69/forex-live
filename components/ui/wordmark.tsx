export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="grid size-9 place-items-center rounded-md bg-led font-mono text-base font-bold text-board">
        FX
      </span>
      <span className="text-lg font-bold tracking-tight">Forex Live</span>
    </div>
  )
}
