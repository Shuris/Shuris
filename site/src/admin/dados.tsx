import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { categoriaDoBanco, normalizarConfig, ordenar, produtoDoBanco, produtoParaBanco } from '../dados/normalizar'
import type { Categoria, Config, Produto } from '../dados/tipos'
import { supabase } from '../lib/supabase'
import { caminhoDaUrl, enviarImagem, removerImagem } from './imagens'
import type { ValorImagem } from './CampoImagem'

/** Lançado quando outra pessoa salvou a configuração antes de você. */
export class ErroConflito extends Error {}

interface Ctx {
  carregando: boolean
  erro: string | null
  config: Config
  categorias: Categoria[]
  produtos: Produto[]
  recarregar: () => Promise<void>
  salvarConfig: (mudar: (c: Config) => Config) => Promise<void>
  salvarProduto: (p: Produto, imagem: ValorImagem) => Promise<Produto>
  excluirProduto: (p: Produto) => Promise<void>
  atualizarProduto: (id: string, campos: Partial<Produto>) => Promise<void>
  moverProduto: (p: Produto, direcao: -1 | 1) => Promise<void>
  salvarCategoria: (c: Omit<Categoria, 'id' | 'ordem'> & { id?: string; ordem?: number }) => Promise<void>
  excluirCategoria: (c: Categoria, moverPara?: string) => Promise<void>
  moverCategoria: (c: Categoria, direcao: -1 | 1) => Promise<void>
}

const Ctx = createContext<Ctx | null>(null)

const db = () => {
  if (!supabase) throw new Error('Banco não configurado')
  return supabase
}

/** Resolve a imagem do formulário: envia a nova (se houver) e devolve URL/caminho. */
export async function resolverImagem(v: ValorImagem, pasta: string): Promise<{ url: string | null; caminho: string | null }> {
  if (v.novo) {
    const r = await enviarImagem(v.novo, pasta)
    return { url: r.url, caminho: r.caminho }
  }
  return { url: v.url, caminho: caminhoDaUrl(v.url) }
}

export function AdminDadosProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [configBruta, setConfigBruta] = useState<{ dados: unknown; atualizadoEm: string | null }>({ dados: {}, atualizadoEm: null })
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])

  const recarregar = useCallback(async () => {
    try {
      const s = db()
      const [cfg, cats, prods] = await Promise.all([
        s.from('configuracao').select('dados, atualizado_em').eq('id', 1).maybeSingle(),
        s.from('categorias').select('*').order('ordem'),
        s.from('produtos').select('*').order('ordem'),
      ])
      const e = cfg.error || cats.error || prods.error
      if (e) throw e
      setConfigBruta({ dados: cfg.data?.dados ?? {}, atualizadoEm: cfg.data?.atualizado_em ?? null })
      setCategorias(ordenar((cats.data ?? []).map(categoriaDoBanco)))
      setProdutos(ordenar((prods.data ?? []).map(produtoDoBanco)))
      setErro(null)
    } catch (e) {
      setErro((e as Error).message || 'Falha ao carregar')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  const config = normalizarConfig(configBruta.dados)

  const salvarConfig = useCallback(
    async (mudar: (c: Config) => Config) => {
      const s = db()
      const nova = mudar(normalizarConfig(configBruta.dados))
      // Grava só se ninguém alterou desde que carregamos (evita sobrescrever)
      const q = configBruta.atualizadoEm
        ? s.from('configuracao').update({ dados: nova }).eq('id', 1).eq('atualizado_em', configBruta.atualizadoEm).select('dados, atualizado_em')
        : s.from('configuracao').upsert({ id: 1, dados: nova }).select('dados, atualizado_em')
      const { data, error } = await q
      if (error) throw error
      if (!data || data.length === 0) {
        await recarregar()
        throw new ErroConflito('As informações foram alteradas em outro aparelho. Recarregamos os dados — confira e salve de novo.')
      }
      setConfigBruta({ dados: data[0].dados, atualizadoEm: data[0].atualizado_em })
    },
    [configBruta, recarregar],
  )

  const salvarProduto = useCallback(
    async (p: Produto, imagem: ValorImagem) => {
      const s = db()
      const antigo = produtos.find((x) => x.id === p.id)
      const img = await resolverImagem(imagem, 'produtos')
      const linha = produtoParaBanco({ ...p, imagemUrl: img.url, imagemCaminho: img.caminho })
      let salvo
      if (antigo) {
        const r = await s.from('produtos').update(linha).eq('id', p.id).select().single()
        if (r.error) {
          if (imagem.novo) await removerImagem(img.caminho)
          throw r.error
        }
        salvo = r.data
      } else {
        const ordem = Math.max(0, ...produtos.filter((x) => x.categoriaId === p.categoriaId).map((x) => x.ordem)) + 10
        const r = await s.from('produtos').insert({ ...linha, ordem }).select().single()
        if (r.error) {
          if (imagem.novo) await removerImagem(img.caminho)
          throw r.error
        }
        salvo = r.data
      }
      // Imagem antiga substituída ou removida: apaga do armazenamento
      if (antigo?.imagemCaminho && antigo.imagemCaminho !== img.caminho) await removerImagem(antigo.imagemCaminho)
      const novo = produtoDoBanco(salvo)
      setProdutos((l) => ordenar(antigo ? l.map((x) => (x.id === novo.id ? novo : x)) : [...l, novo]))
      return novo
    },
    [produtos],
  )

  const excluirProduto = useCallback(async (p: Produto) => {
    const { error } = await db().from('produtos').delete().eq('id', p.id)
    if (error) throw error
    await removerImagem(p.imagemCaminho)
    setProdutos((l) => l.filter((x) => x.id !== p.id))
  }, [])

  const atualizarProduto = useCallback(async (id: string, campos: Partial<Produto>) => {
    const mapa: Record<string, unknown> = {}
    if (campos.ativo !== undefined) mapa.ativo = campos.ativo
    if (campos.disponivel !== undefined) mapa.disponivel = campos.disponivel
    if (campos.destaque !== undefined) mapa.destaque = campos.destaque
    if (campos.ordem !== undefined) mapa.ordem = campos.ordem
    if (campos.categoriaId !== undefined) mapa.categoria_id = campos.categoriaId
    // atualização otimista: a tela responde na hora; volta atrás se falhar
    let anterior: Produto | undefined
    setProdutos((l) =>
      l.map((x) => {
        if (x.id !== id) return x
        anterior = x
        return { ...x, ...campos }
      }),
    )
    const { error } = await db().from('produtos').update(mapa).eq('id', id)
    if (error) {
      if (anterior) setProdutos((l) => l.map((x) => (x.id === id ? anterior! : x)))
      throw error
    }
  }, [])

  /** Troca a posição com o vizinho e renumera a categoria (10, 20, 30…). */
  const moverProduto = useCallback(
    async (p: Produto, direcao: -1 | 1) => {
      const lista = ordenar(produtos.filter((x) => x.categoriaId === p.categoriaId))
      const i = lista.findIndex((x) => x.id === p.id)
      const j = i + direcao
      if (j < 0 || j >= lista.length) return
      ;[lista[i], lista[j]] = [lista[j], lista[i]]
      const novas = lista.map((x, k) => ({ id: x.id, ordem: (k + 1) * 10 })).filter((x) => produtos.find((y) => y.id === x.id)?.ordem !== x.ordem)
      setProdutos((l) => ordenar(l.map((x) => ({ ...x, ordem: novas.find((n) => n.id === x.id)?.ordem ?? x.ordem }))))
      const r = await Promise.all(novas.map((n) => db().from('produtos').update({ ordem: n.ordem }).eq('id', n.id)))
      const e = r.find((x) => x.error)?.error
      if (e) {
        await recarregar()
        throw e
      }
    },
    [produtos, recarregar],
  )

  const salvarCategoria = useCallback(
    async (c: Omit<Categoria, 'id' | 'ordem'> & { id?: string; ordem?: number }) => {
      const linha = { nome: c.nome.trim(), descricao: c.descricao.trim(), tipo: c.tipo, visivel: c.visivel }
      if (c.id) {
        const { data, error } = await db().from('categorias').update(linha).eq('id', c.id).select().single()
        if (error) throw error
        const nova = categoriaDoBanco(data)
        setCategorias((l) => ordenar(l.map((x) => (x.id === nova.id ? nova : x))))
      } else {
        const ordem = Math.max(0, ...categorias.map((x) => x.ordem)) + 10
        const { data, error } = await db().from('categorias').insert({ ...linha, ordem }).select().single()
        if (error) throw error
        setCategorias((l) => ordenar([...l, categoriaDoBanco(data)]))
      }
    },
    [categorias],
  )

  const excluirCategoria = useCallback(
    async (c: Categoria, moverPara?: string) => {
      const s = db()
      if (moverPara) {
        const { error } = await s.from('produtos').update({ categoria_id: moverPara }).eq('categoria_id', c.id)
        if (error) throw error
      }
      const { error } = await s.from('categorias').delete().eq('id', c.id)
      if (error) {
        await recarregar()
        throw error
      }
      await recarregar()
    },
    [recarregar],
  )

  const moverCategoria = useCallback(
    async (c: Categoria, direcao: -1 | 1) => {
      const lista = ordenar(categorias)
      const i = lista.findIndex((x) => x.id === c.id)
      const j = i + direcao
      if (j < 0 || j >= lista.length) return
      ;[lista[i], lista[j]] = [lista[j], lista[i]]
      const novas = lista.map((x, k) => ({ id: x.id, ordem: (k + 1) * 10 })).filter((x) => categorias.find((y) => y.id === x.id)?.ordem !== x.ordem)
      setCategorias((l) => ordenar(l.map((x) => ({ ...x, ordem: novas.find((n) => n.id === x.id)?.ordem ?? x.ordem }))))
      const r = await Promise.all(novas.map((n) => db().from('categorias').update({ ordem: n.ordem }).eq('id', n.id)))
      const e = r.find((x) => x.error)?.error
      if (e) {
        await recarregar()
        throw e
      }
    },
    [categorias, recarregar],
  )

  return (
    <Ctx.Provider
      value={{
        carregando,
        erro,
        config,
        categorias,
        produtos,
        recarregar,
        salvarConfig,
        salvarProduto,
        excluirProduto,
        atualizarProduto,
        moverProduto,
        salvarCategoria,
        excluirCategoria,
        moverCategoria,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAdmin() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAdmin fora do AdminDadosProvider')
  return c
}
