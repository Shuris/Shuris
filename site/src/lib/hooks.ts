import { useEffect, useState } from 'react'
import type { Config } from '../dados/tipos'
import { statusLoja } from './horario'

/** Adiciona `.visivel` aos elementos `.revelar` quando entram na tela. */
export function useRevelar() {
  useEffect(() => {
    const els = document.querySelectorAll('.revelar:not(.visivel)')
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('visivel'))
      return
    }
    const io = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('visivel')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  })
}

/** Status aberto/fechado, recalculado a cada 30 s. */
export function useStatusLoja(cfg: Config) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  return statusLoja(cfg, new Date(agora))
}
