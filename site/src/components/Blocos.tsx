/** Rótulo em blocos alternados, inspirado no selo "DE|LIV|ERY" da caixa. */
export function Blocos({ partes, claro, className = '' }: { partes: string[]; claro?: boolean; className?: string }) {
  return (
    <span className={`blocos ${claro ? 'blocos--claro' : ''} ${className}`} aria-label={partes.join('')}>
      {partes.map((p, i) => (
        <span key={i} aria-hidden="true">
          {p}
        </span>
      ))}
    </span>
  )
}
