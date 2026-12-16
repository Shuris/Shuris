/**
 * Regras de preço e itens do carrinho.
 * Todas as funções recebem os dados atuais (vindos do banco), então qualquer
 * alteração feita no painel vale imediatamente para o carrinho.
 * O servidor (função criar_pedido) refaz estes mesmos cálculos ao registrar.
 */
import type { Cupom, Dados, Produto } from '../dados/tipos'

export interface ItemPizza {
  uid: string
  tipo: 'pizza'
  tamanhoId: string
  saboresIds: string[]
  bordaId: string
  observacao: string
  qtd: number
}

export interface ItemProduto {
  uid: string
  tipo: 'produto'
  produtoId: string
  qtd: number
}

export type ItemCarrinho = ItemPizza | ItemProduto
export type NovoItem = Omit<ItemPizza, 'uid' | 'qtd'> | Omit<ItemProduto, 'uid' | 'qtd'>

const arred = (n: number) => Math.round(n * 100) / 100

export const buscarProduto = (d: Dados, id: string) => d.produtos.find((p) => p.id === id)
export const buscarTamanho = (d: Dados, id: string) => d.config.cardapio.tamanhos.find((t) => t.id === id)
export const buscarBorda = (d: Dados, id: string) => d.config.cardapio.bordas.find((b) => b.id === id)
export const categoriaDe = (d: Dados, p: Produto) => d.categorias.find((c) => c.id === p.categoriaId)
export const ehSabor = (d: Dados, p: Produto) => categoriaDe(d, p)?.tipo === 'pizza'

/** Sabores (produtos de categorias do tipo pizza). */
export const sabores = (d: Dados) => d.produtos.filter((p) => ehSabor(d, p))

/** Preço efetivo de um sabor num tamanho (promocional, se houver). */
export function precoSabor(d: Dados, saborId: string, tamanhoId: string): number | null {
  const s = buscarProduto(d, saborId)
  if (!s) return null
  return s.precosPromocionais[tamanhoId] ?? s.precos[tamanhoId] ?? null
}

/** Preço cheio (sem promoção) de um sabor num tamanho. */
export const precoSaborCheio = (d: Dados, saborId: string, tamanhoId: string) =>
  buscarProduto(d, saborId)?.precos[tamanhoId] ?? null

/** Tamanhos em que o sabor tem preço cadastrado. */
export const tamanhosDoSabor = (d: Dados, saborId: string) =>
  d.config.cardapio.tamanhos.filter((t) => precoSabor(d, saborId, t.id) !== null)

/** "A partir de": menor preço efetivo e o preço cheio correspondente. */
export function aPartirDe(d: Dados, p: Produto): { atual: number; cheio: number } | null {
  if (!ehSabor(d, p)) {
    if (p.preco === null) return null
    return { atual: p.precoPromocional ?? p.preco, cheio: p.preco }
  }
  let melhor: { atual: number; cheio: number } | null = null
  for (const t of d.config.cardapio.tamanhos) {
    const atual = precoSabor(d, p.id, t.id)
    if (atual === null) continue
    const cheio = p.precos[t.id] ?? atual
    if (!melhor || atual < melhor.atual) melhor = { atual, cheio }
  }
  return melhor
}

/** Há preço promocional válido em algum tamanho (ou no preço único)? */
export function temPromocao(d: Dados, p: Produto): boolean {
  if (!ehSabor(d, p)) return p.preco !== null && p.precoPromocional !== null && p.precoPromocional < p.preco
  return d.config.cardapio.tamanhos.some((t) => {
    const promo = p.precosPromocionais[t.id]
    const cheio = p.precos[t.id]
    return promo !== undefined && cheio !== undefined && promo < cheio
  })
}

export function precoPizza(d: Dados, tamanhoId: string, saboresIds: string[], bordaId: string) {
  const precos = saboresIds.map((id) => precoSabor(d, id, tamanhoId)).filter((n): n is number => n !== null)
  if (!precos.length) return 0
  const base = d.config.cardapio.regraPreco === 'media' ? precos.reduce((a, b) => a + b, 0) / precos.length : Math.max(...precos)
  const borda = buscarBorda(d, bordaId)?.precos[tamanhoId] ?? 0
  return arred(base + borda)
}

export function precoUnitario(d: Dados, item: ItemCarrinho) {
  if (item.tipo === 'pizza') return precoPizza(d, item.tamanhoId, item.saboresIds, item.bordaId)
  const p = buscarProduto(d, item.produtoId)
  return p ? (p.precoPromocional ?? p.preco ?? 0) : 0
}

export function tituloItem(d: Dados, item: ItemCarrinho) {
  if (item.tipo === 'produto') return buscarProduto(d, item.produtoId)?.nome ?? 'Produto'
  const t = buscarTamanho(d, item.tamanhoId)?.nome ?? ''
  const n = item.saboresIds.length
  return `Pizza ${t}${n > 1 ? ` · ${n} sabores` : ''}`
}

export function detalhesItem(d: Dados, item: ItemCarrinho): string[] {
  if (item.tipo === 'produto') return []
  const linhas = [item.saboresIds.map((id) => buscarProduto(d, id)?.nome).filter(Boolean).join(' / ')]
  const borda = buscarBorda(d, item.bordaId)
  if (borda && borda.id !== 'sem') linhas.push(borda.nome)
  if (item.observacao.trim()) linhas.push(`Obs.: ${item.observacao.trim()}`)
  return linhas
}

/** Confere se o item ainda pode ser pedido com os dados atuais. */
export function itemValido(d: Dados, item: unknown): item is ItemCarrinho {
  if (!item || typeof item !== 'object') return false
  const i = item as Record<string, unknown>
  if (typeof i.uid !== 'string' || typeof i.qtd !== 'number' || i.qtd < 1 || i.qtd > 99) return false
  if (i.tipo === 'produto') {
    const p = buscarProduto(d, String(i.produtoId))
    return !!p && p.disponivel && !ehSabor(d, p) && p.preco !== null
  }
  if (i.tipo === 'pizza') {
    const t = buscarTamanho(d, String(i.tamanhoId))
    return (
      !!t &&
      Array.isArray(i.saboresIds) &&
      i.saboresIds.length >= 1 &&
      i.saboresIds.length <= t.maxSabores &&
      i.saboresIds.every((s) => {
        const p = buscarProduto(d, String(s))
        return !!p && p.disponivel && ehSabor(d, p) && precoSabor(d, p.id, t.id) !== null
      }) &&
      !!buscarBorda(d, String(i.bordaId)) &&
      typeof i.observacao === 'string'
    )
  }
  return false
}

export function valorDesconto(cupom: Cupom | null | undefined, subtotal: number) {
  if (!cupom) return 0
  if (cupom.minimo && subtotal < cupom.minimo) return 0
  const v = cupom.tipo === 'percentual' ? (subtotal * cupom.valor) / 100 : cupom.valor
  return Math.min(subtotal, arred(v))
}

/** Chave que identifica itens iguais (para somar quantidades). */
export function assinatura(item: NovoItem | ItemCarrinho) {
  if (item.tipo === 'produto') return `p:${item.produtoId}`
  return `z:${item.tamanhoId}:${[...item.saboresIds].sort().join(',')}:${item.bordaId}:${item.observacao.trim().toLowerCase()}`
}

export const novoUid = () => Math.random().toString(36).slice(2, 10)
