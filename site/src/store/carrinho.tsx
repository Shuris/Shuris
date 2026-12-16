import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react'
import type { Cupom } from '../data/loja'
import { ler, gravar } from '../lib/storage'
import {
  assinatura,
  itemValido,
  novoUid,
  precoUnitario,
  validarCupom,
  valorDesconto,
  type ItemCarrinho,
  type ItemPizza,
  type ItemProduto,
} from '../lib/pedido'

const CHAVE = 'pdb:carrinho:v1'

type NovoItem = Omit<ItemPizza, 'uid' | 'qtd'> | Omit<ItemProduto, 'uid' | 'qtd'>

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
      if (existente) {
        return estado.map((i) => (i === existente ? { ...i, qtd: Math.min(99, i.qtd + acao.qtd) } : i))
      }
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

function carregar(): ItemCarrinho[] {
  const salvo = ler<unknown>(CHAVE, [])
  return Array.isArray(salvo) ? salvo.filter(itemValido) : []
}

interface Ctx {
  itens: ItemCarrinho[]
  quantidadeTotal: number
  subtotal: number
  desconto: number
  cupom?: Cupom
  adicionar: (item: NovoItem, qtd?: number) => void
  alterarQtd: (uid: string, qtd: number) => void
  remover: (uid: string) => void
  limpar: () => void
  aplicarCupom: (codigo: string) => string | null
  removerCupom: () => void
  aberto: boolean
  abrir: () => void
  fechar: () => void
  aviso: { texto: string; id: number } | null
}

const CarrinhoCtx = createContext<Ctx | null>(null)

export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [itens, dispatch] = useReducer(reducer, undefined, carregar)
  const [codigoCupom, setCodigoCupom] = useState<string>(() => ler('pdb:cupom', ''))
  const [aberto, setAberto] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null)

  useEffect(() => gravar(CHAVE, itens), [itens])
  useEffect(() => gravar('pdb:cupom', codigoCupom), [codigoCupom])

  // Sincroniza entre abas abertas
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CHAVE) dispatch({ tipo: 'substituir', itens: carregar() })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!aviso) return
    const t = window.setTimeout(() => setAviso(null), 2600)
    return () => window.clearTimeout(t)
  }, [aviso])

  const subtotal = useMemo(
    () => Math.round(itens.reduce((s, i) => s + precoUnitario(i) * i.qtd, 0) * 100) / 100,
    [itens],
  )
  const cupom = codigoCupom ? validarCupom(codigoCupom, subtotal).cupom : undefined
  const desconto = valorDesconto(cupom, subtotal)

  const adicionar = useCallback((item: NovoItem, qtd = 1) => {
    dispatch({ tipo: 'adicionar', item, qtd })
    setAviso({ texto: 'Adicionado ao pedido', id: Date.now() })
  }, [])

  const valor: Ctx = {
    itens,
    quantidadeTotal: itens.reduce((s, i) => s + i.qtd, 0),
    subtotal,
    desconto,
    cupom,
    adicionar,
    alterarQtd: (uid, qtd) => dispatch({ tipo: 'quantidade', uid, qtd }),
    remover: (uid) => dispatch({ tipo: 'remover', uid }),
    limpar: () => {
      dispatch({ tipo: 'limpar' })
      setCodigoCupom('')
    },
    aplicarCupom: (codigo) => {
      const r = validarCupom(codigo, subtotal)
      if (r.erro) return r.erro
      setCodigoCupom(r.cupom!.codigo)
      return null
    },
    removerCupom: () => setCodigoCupom(''),
    aberto,
    abrir: () => setAberto(true),
    fechar: () => setAberto(false),
    aviso,
  }

  return <CarrinhoCtx.Provider value={valor}>{children}</CarrinhoCtx.Provider>
}

export function useCarrinho() {
  const c = useContext(CarrinhoCtx)
  if (!c) throw new Error('useCarrinho precisa estar dentro de <CarrinhoProvider>')
  return c
}
