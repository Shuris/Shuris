import { createContext, useContext, useState, type ReactNode } from 'react'

interface Ctx {
  montador: { aberto: boolean; versao: number; saborId?: string; tamanhoId?: string }
  abrirMontador: (saborId?: string, tamanhoId?: string) => void
  fecharMontador: () => void
}

const UiCtx = createContext<Ctx | null>(null)

export function UiProvider({ children }: { children: ReactNode }) {
  const [montador, setMontador] = useState<Ctx['montador']>({ aberto: false, versao: 0 })
  return (
    <UiCtx.Provider
      value={{
        montador,
        abrirMontador: (saborId, tamanhoId) => setMontador((m) => ({ aberto: true, versao: m.versao + 1, saborId, tamanhoId })),
        fecharMontador: () => setMontador((m) => ({ ...m, aberto: false })),
      }}
    >
      {children}
    </UiCtx.Provider>
  )
}

export function useUi() {
  const c = useContext(UiCtx)
  if (!c) throw new Error('useUi precisa estar dentro de <UiProvider>')
  return c
}
