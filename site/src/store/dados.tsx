import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { categoriaDoBanco, dadosPadrao, normalizarConfig, ordenar, produtoDoBanco } from '../dados/normalizar'
import type { Dados } from '../dados/tipos'
import { ler, gravar } from '../lib/storage'
import { supabase } from '../lib/supabase'

const CHAVE_CACHE = 'pdb:dados:v2'

export type Origem = 'banco' | 'cache' | 'demonstracao'

interface Estado {
  status: 'carregando' | 'pronto' | 'erro'
  dados: Dados | null
  origem: Origem | null
}

interface Ctx extends Estado {
  recarregar: () => void
}

const DadosCtx = createContext<Ctx | null>(null)

/** Busca o cardápio e a configuração pública no Supabase. */
export async function buscarDadosPublicos(): Promise<Dados> {
  if (!supabase) return dadosPadrao()
  const [cfg, cats, prods] = await Promise.all([
    supabase.from('configuracao').select('dados').eq('id', 1).maybeSingle(),
    // filtros explícitos: um administrador logado no mesmo navegador não deve
    // ver itens ocultos no site público
    supabase.from('categorias').select('*').eq('visivel', true).order('ordem'),
    supabase.from('produtos').select('*').eq('ativo', true).order('ordem'),
  ])
  const erro = cfg.error || cats.error || prods.error
  if (erro) throw erro
  const categorias = ordenar((cats.data ?? []).map(categoriaDoBanco))
  const visiveis = new Set(categorias.map((c) => c.id))
  return {
    config: normalizarConfig(cfg.data?.dados ?? {}),
    categorias,
    produtos: ordenar((prods.data ?? []).map(produtoDoBanco).filter((p) => visiveis.has(p.categoriaId))),
  }
}

function lerCache(): Dados | null {
  const c = ler<Dados | null>(CHAVE_CACHE, null)
  if (!c || !c.config || !Array.isArray(c.categorias) || !Array.isArray(c.produtos)) return null
  return { config: normalizarConfig(c.config), categorias: c.categorias, produtos: c.produtos }
}

export function DadosProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(() => {
    if (!supabase) return { status: 'pronto', dados: dadosPadrao(), origem: 'demonstracao' }
    const cache = lerCache()
    return cache ? { status: 'pronto', dados: cache, origem: 'cache' } : { status: 'carregando', dados: null, origem: null }
  })
  const ultimaBusca = useRef(0)

  const carregar = useCallback(async () => {
    if (!supabase) return
    ultimaBusca.current = Date.now()
    try {
      const dados = await buscarDadosPublicos()
      gravar(CHAVE_CACHE, dados)
      setEstado({ status: 'pronto', dados, origem: 'banco' })
    } catch {
      // Mantém o que já está na tela (cache); só mostra erro se não há nada
      setEstado((e) => (e.dados ? e : { status: 'erro', dados: null, origem: null }))
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    void carregar()
    // Atualiza quando o cliente volta para a aba e a cada 5 minutos,
    // para refletir mudanças feitas no painel.
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaBusca.current > 30_000) void carregar()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    const t = window.setInterval(() => void carregar(), 5 * 60_000)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      window.clearInterval(t)
    }
  }, [carregar])

  const recarregar = useCallback(() => {
    setEstado((e) => (e.dados ? e : { ...e, status: 'carregando' }))
    void carregar()
  }, [carregar])

  return <DadosCtx.Provider value={{ ...estado, recarregar }}>{children}</DadosCtx.Provider>
}

export function useEstadoDados() {
  const c = useContext(DadosCtx)
  if (!c) throw new Error('useEstadoDados precisa estar dentro de <DadosProvider>')
  return c
}

/** Dados prontos (use só abaixo de <DadosProntos>). */
export function useDados(): Dados {
  const { dados } = useEstadoDados()
  if (!dados) throw new Error('Dados ainda não carregados')
  return dados
}
