import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import type { Cupom } from '../dados/tipos'
import { buscarCupom } from '../lib/cupom'
import { ler, gravar } from '../lib/storage'
import { assinatura, itemValido, novoUid, precoUnitario, valorDesconto, type ItemCarrinho, type NovoItem } from '../lib/pedido'
import { useDados } from './dados'

const CHAVE = 'pdb:carrinho:v2'
const CHAVE_CUPOM = 'pdb:cupom:v2'

type Acao =
  | { tipo: 'adicionar'; item: NovoItem; qtd: number }
  | { tipo: 'quantidade'; uid: string; qtd: number }
  | { tipo: 'remover'; uid: string }
  | { tipo: 'limpar' }
  | { tipo: 'substituir'; itens: ItemCarrinho[] }

function reducer(estado: ItemCarrinho[], acao: Acao): ItemCarrinho[] {
  switch (acao.tipo) {
    case 'adicionar': {
      const chave = assinatura(acao.item)
      const existente = estado.find((i) => assinatura(i) === chave)
      if (existente) return estado.map((i) => (i === existente ? { ...i, qtd: Math.min(99, i.qtd + acao.qtd) } : i))
      return [...estado, { ...acao.item, uid: novoUid(), qtd: acao.qtd } as ItemCarrinho]
    }
    case 'quantidade':
      if (acao.qtd < 1) return estado.filter((i) => i.uid !== acao.uid)
      return estado.map((i) => (i.uid === acao.uid ? { ...i, qtd: Math.min(99, acao.qtd) } : i))
    case 'remover':
      return estado.filter((i) => i.uid !== acao.uid)
    case 'limpar':
      return []
    case 'substituir':
      return acao.itens
  }
}

interface Ctx {
  itens: ItemCarrinho[]
  quantidadeTotal: number
  subtotal: number
  desconto: number
  cupom: Cupom | null
  adicionar: (item: NovoItem, qtd?: number) => void
  alterarQtd: (uid: string, qtd: number) => void
  remover: (uid: string) => void
  limpar: () => void
  aplicarCupom: (codigo: string) => Promise<string | null>
  removerCupom: () => void
  aberto: boolean
  abrir: () => void
  fechar: () => void
  aviso: { texto: string; id: number } | null
  avisar: (texto: string) => void
}

const CarrinhoCtx = createContext<Ctx | null>(null)

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const dados = useDados()
  const [brutos, dispatch] = useReducer(reducer, undefined, () => {
    const salvo = ler<unknown>(CHAVE, [])
    return (Array.isArray(salvo) ? salvo : []) as ItemCarrinho[]
  })
  const [cupom, setCupom] = useState<Cupom | null>(() => ler<Cupom | null>(CHAVE_CUPOM, null))
  const [aberto, setAberto] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null)

  // Itens que deixaram de existir/estar disponíveis no cardápio saem do carrinho
  const itens = useMemo(() => brutos.filter((i) => itemValido(dados, i)), [brutos, dados])
  const removidos = brutos.length - itens.length

  useEffect(() => {
    if (removidos > 0) {
      dispatch({ tipo: 'substituir', itens })
      setAviso({ texto: 'O cardápio mudou: removemos item(ns) indisponível(is)', id: Date.now() })
    }
  }, [removidos, itens])

  useEffect(() => gravar(CHAVE, brutos), [brutos])
  useEffect(() => gravar(CHAVE_CUPOM, cupom), [cupom])

  // Revalida o cupom salvo (pode ter sido desativado no painel)
  useEffect(() => {
    if (!cupom) return
    let ativo = true
    buscarCupom(cupom.codigo)
      .then((c) => ativo && setCupom(c))
      .catch(() => {})
    return () => {
      ativo = false
    }
    // só na abertura do site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sincroniza entre abas abertas
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CHAVE) dispatch({ tipo: 'substituir', itens: ler<ItemCarrinho[]>(CHAVE, []) })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!aviso) return
    const t = window.setTimeout(() => setAviso(null), 2800)
    return () => window.clearTimeout(t)
  }, [aviso])

  const subtotal = useMemo(
    () => Math.round(itens.reduce((s, i) => s + precoUnitario(dados, i) * i.qtd, 0) * 100) / 100,
    [itens, dados],
  )
  const desconto = valorDesconto(cupom, subtotal)

  const avisar = useCallback((texto: string) => setAviso({ texto, id: Date.now() }), [])

  const valor: Ctx = {
    itens,
    quantidadeTotal: itens.reduce((s, i) => s + i.qtd, 0),
    subtotal,
    desconto,
    cupom,
    adicionar: (item, qtd = 1) => {
      dispatch({ tipo: 'adicionar', item, qtd })
      avisar('Adicionado ao pedido')
    },
    alterarQtd: (uid, qtd) => dispatch({ tipo: 'quantidade', uid, qtd }),
    remover: (uid) => dispatch({ tipo: 'remover', uid }),
    limpar: () => {
      dispatch({ tipo: 'limpar' })
      setCupom(null)
    },
    aplicarCupom: async (codigo) => {
      try {
        const c = await buscarCupom(codigo)
        if (!c) return 'Cupom não encontrado.'
        if (c.minimo && subtotal < c.minimo) return `Válido para pedidos a partir de R$ ${c.minimo.toFixed(2).replace('.', ',')}.`
        setCupom(c)
        return null
      } catch {
        return 'Não foi possível verificar o cupom. Tente de novo.'
      }
    },
    removerCupom: () => setCupom(null),
    aberto,
    abrir: () => setAberto(true),
    fechar: () => setAberto(false),
    aviso,
    avisar,
  }

  return <CarrinhoCtx.Provider value={valor}>{children}</CarrinhoCtx.Provider>
}

export function useCarrinho() {
  const c = useContext(CarrinhoCtx)
  if (!c) throw new Error('useCarrinho precisa estar dentro de <CarrinhoProvider>')
  return c
}
