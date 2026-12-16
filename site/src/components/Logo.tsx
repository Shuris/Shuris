interface Props {
  claro?: boolean
  className?: string
  nome?: string
  imagem?: string
}

/** Divide o nome: última palavra em destaque, o resto em letra cursiva. */
export function partesNome(nome: string) {
  const p = nome.trim().split(/\s+/)
  if (p.length < 2) return { script: '', destaque: nome }
  return { script: p.slice(0, -1).join(' '), destaque: p[p.length - 1] }
}

/** Chapéu de chef em traço, como no logotipo impresso na caixa. */
export function Chapeu({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M9 19.5c-3.2-.6-5-3-5-5.6 0-3.1 2.6-5.6 5.8-5.4C11 5.9 13.3 4.5 16 4.5s5 1.4 6.2 4c3.2-.2 5.8 2.3 5.8 5.4 0 2.6-1.8 5-5 5.6V26H9v-6.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9 22.5h14" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

/**
 * Recriação tipográfica do logotipo (script + caixa alta condensada).
 * Substituir por arquivo vetorial oficial quando disponível.
 */
export function Logo({ claro, className = '', nome = 'Pizza do Banana', imagem }: Props) {
  if (imagem) {
    return (
      <span className={`logo logo--imagem ${className}`}>
        <img src={imagem} alt={nome} />
      </span>
    )
  }
  const { script, destaque } = partesNome(nome)
  return (
    <span className={`logo ${claro ? 'logo--claro' : ''} ${className}`} aria-label={nome}>
      <span className="logo__chapeu">
        <Chapeu size={22} />
      </span>
      {script && (
        <span className="logo__script" aria-hidden="true">
          {script}
        </span>
      )}
      <span className="logo__nome" aria-hidden="true">
        {destaque.toUpperCase()}
      </span>
    </span>
  )
}
