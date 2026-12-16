import { useEffect, useState, type ReactNode } from 'react'
import type { Config } from '../dados/tipos'
import { ErroConflito, useAdmin } from './dados'
import { Botao, mensagemErro, useToast } from './ui'

/**
 * Rascunho local da configuração para as páginas de edição:
 * nada vai para o site até tocar em "Salvar".
 */
export function useRascunhoConfig() {
  const { config, salvarConfig } = useAdmin()
  const toast = useToast()
  const [rascunho, setRascunho] = useState<Config>(() => structuredClone(config))
  const [base, setBase] = useState(config)
  const [salvando, setSalvando] = useState(false)

  // Se a configuração mudou no servidor (ex.: conflito recarregado), recomeça do novo valor
  if (base !== config && JSON.stringify(base) !== JSON.stringify(config)) {
    setBase(config)
    setRascunho(structuredClone(config))
  }

  const alterado = JSON.stringify(rascunho) !== JSON.stringify(config)

  // Avisa antes de fechar a aba com alterações não salvas
  useEffect(() => {
    if (!alterado) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [alterado])

  /** Salva. `antes` pode transformar o rascunho (ex.: enviar imagens) e lançar erro de validação. */
  async function salvar(antes?: (c: Config) => Promise<Config> | Config, msg = 'Alterações salvas — já estão no site') {
    setSalvando(true)
    try {
      const final = antes ? await antes(rascunho) : rascunho
      await salvarConfig(() => final)
      toast(msg)
      return true
    } catch (e) {
      toast(e instanceof ErroValidacao || e instanceof ErroConflito ? e.message : mensagemErro(e), 'erro')
      return false
    } finally {
      setSalvando(false)
    }
  }

  return { rascunho, setRascunho, alterado, salvando, salvar, desfazer: () => setRascunho(structuredClone(config)) }
}

export class ErroValidacao extends Error {}

export function BarraSalvar({ alterado, salvando, aoSalvar, aoDesfazer, extra }: { alterado: boolean; salvando: boolean; aoSalvar: () => void; aoDesfazer: () => void; extra?: ReactNode }) {
  return (
    <div className={`adm-barra-salvar adm-barra-salvar--fixa ${alterado ? 'adm-barra-salvar--alterado' : ''}`}>
      <span className="adm-barra-salvar__espaco" role="status">
        {alterado ? 'Você tem alterações não salvas.' : 'Tudo salvo.'}
      </span>
      {extra}
      <Botao variante="claro" onClick={aoDesfazer} disabled={!alterado || salvando}>
        Desfazer
      </Botao>
      <Botao onClick={aoSalvar} carregando={salvando} disabled={!alterado}>
        Salvar
      </Botao>
    </div>
  )
}
