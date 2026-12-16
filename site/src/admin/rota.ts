import { useEffect, useState } from 'react'

/** Roteador mínimo para /admin/* usando a History API. */
export function useRota() {
  const [caminho, setCaminho] = useState(() => window.location.pathname)
  useEffect(() => {
    const onPop = () => setCaminho(window.location.pathname)
    window.addEventListener('popstate', onPop)
    window.addEventListener('navegar', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('navegar', onPop)
    }
  }, [])
  return caminho.replace(/\/+$/, '') || '/admin'
}

export function navegar(caminho: string, substituir = false) {
  if (caminho === window.location.pathname + window.location.search) return
  if (substituir) window.history.replaceState(null, '', caminho)
  else window.history.pushState(null, '', caminho)
  window.dispatchEvent(new Event('navegar'))
  window.scrollTo({ top: 0 })
}

/** Props para um <a> que navega sem recarregar a página. */
export const link = (href: string) => ({
  href,
  onClick: (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    navegar(href)
  },
})
