import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  aberto: boolean
  aoFechar: () => void
  rotulo: string
  variante?: 'modal' | 'gaveta'
  className?: string
  children: ReactNode
}

/**
 * Diálogo acessível baseado no <dialog> nativo: foco preso, Esc fecha,
 * clique no fundo fecha e o scroll da página é travado.
 */
export function Dialogo({ aberto, aoFechar, rotulo, variante = 'modal', className = '', children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const fecharRef = useRef(aoFechar)
  const [montado, setMontado] = useState(aberto)
  useEffect(() => {
    fecharRef.current = aoFechar
  })

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) {
      setMontado(true)
      d.showModal()
      document.documentElement.classList.add('travado')
    } else if (!aberto && d.open) {
      d.classList.add('saindo')
      const t = window.setTimeout(() => {
        d.classList.remove('saindo')
        d.close()
        setMontado(false)
        if (!document.querySelector('dialog[open]:not(.saindo)')) {
          document.documentElement.classList.remove('travado')
        }
      }, 220)
      return () => window.clearTimeout(t)
    }
  }, [aberto])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onCancel = (e: Event) => {
      e.preventDefault()
      fecharRef.current()
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [])

  return (
    <dialog
      ref={ref}
      className={`dialogo dialogo--${variante} ${className}`}
      aria-label={rotulo}
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar()
      }}
    >
      {aberto || montado ? children : null}
    </dialog>
  )
}
