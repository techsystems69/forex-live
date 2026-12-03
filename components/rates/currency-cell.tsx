import Image from 'next/image'

/** Flag + bold code + country/name beneath. The flag keeps its fixed 28px width. */
export function CurrencyCell({
  code,
  name,
  flagPath,
  extra,
  muted = false,
}: {
  code: string
  name: string
  flagPath: string
  extra?: string
  muted?: boolean
}) {
  return (
    <div className={`flex items-center gap-4 ${muted ? 'text-ink/55 [&_p]:text-ink/55' : ''}`}>
      <span className={`block h-5 w-7 shrink-0 overflow-hidden rounded-sm border border-ink/20 bg-ink/5 ${muted ? 'opacity-50 grayscale' : ''}`}>
        <Image src={flagPath} alt="" width={28} height={20} unoptimized className="h-5 w-7 object-cover" />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-lg font-extrabold leading-tight">{code}</p>
        <p className="truncate text-sm text-ink/75">{name}</p>
        {extra && <p className="truncate text-sm text-ink/75">{extra}</p>}
      </div>
    </div>
  )
}
