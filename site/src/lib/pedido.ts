import { bebidas, bordas, faixas, regraPrecoSabores, sabores, tamanhos } from '../data/cardapio'
import { loja, type Cupom } from '../data/loja'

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

export const buscarSabor = (id: string) => sabores.find((s) => s.id === id)
export const buscarTamanho = (id: string) => tamanhos.find((t) => t.id === id)
export const buscarBorda = (id: string) => bordas.find((b) => b.id === id)
export const buscarProduto = (id: string) => bebidas.find((p) => p.id === id)

export function precoSabor(saborId: string, tamanhoId: string) {
  const s = buscarSabor(saborId)
  const f = faixas.find((x) => x.id === s?.faixa)
  return f?.precos[tamanhoId] ?? 0
}

/** Menor preço possível do sabor (para "a partir de"). */
export function precoMinimoSabor(saborId: string) {
  return Math.min(...tamanhos.map((t) => precoSabor(saborId, t.id)))
}

export function precoPizza(tamanhoId: string, saboresIds: string[], bordaId: string) {
  if (!saboresIds.length) return 0
  const precos = saboresIds.map((id) => precoSabor(id, tamanhoId))
  const base =
    regraPrecoSabores === 'maior' ? Math.max(...precos) : precos.reduce((a, b) => a + b, 0) / precos.length
  const borda = buscarBorda(bordaId)?.precos[tamanhoId] ?? 0
  return Math.round((base + borda) * 100) / 100
}

export function precoUnitario(item: ItemCarrinho) {
  if (item.tipo === 'pizza') return precoPizza(item.tamanhoId, item.saboresIds, item.bordaId)
  return buscarProduto(item.produtoId)?.preco ?? 0
}

export function tituloItem(item: ItemCarrinho) {
  if (item.tipo === 'produto') return buscarProduto(item.produtoId)?.nome ?? 'Produto'
  const t = buscarTamanho(item.tamanhoId)?.nome ?? ''
  const n = item.saboresIds.length
  return `Pizza ${t}${n > 1 ? ` · ${n} sabores` : ''}`
}

export function detalhesItem(item: ItemCarrinho): string[] {
  if (item.tipo === 'produto') return []
  const linhas = [item.saboresIds.map((id) => buscarSabor(id)?.nome).filter(Boolean).join(' / ')]
  const borda = buscarBorda(item.bordaId)
  if (borda && borda.id !== 'sem') linhas.push(borda.nome)
  if (item.observacao.trim()) linhas.push(`Obs.: ${item.observacao.trim()}`)
  return linhas
}

/** Garante que o item ainda existe no cardápio (dados salvos podem ficar antigos). */
export function itemValido(item: unknown): item is ItemCarrinho {
  if (!item || typeof item !== 'object') return false
  const i = item as {
    uid?: unknown; qtd?: unknown; tipo?: unknown; produtoId?: unknown; tamanhoId?: unknown
    saboresIds?: unknown; bordaId?: unknown; observacao?: unknown
  }
  if (typeof i.uid !== 'string' || typeof i.qtd !== 'number' || i.qtd < 1 || i.qtd > 99) return false
  if (i.tipo === 'produto') return !!buscarProduto(String(i.produtoId))
  if (i.tipo === 'pizza') {
    const t = buscarTamanho(String(i.tamanhoId))
    return (
      !!t &&
      Array.isArray(i.saboresIds) &&
      i.saboresIds.length >= 1 &&
      i.saboresIds.length <= t.maxSabores &&
      i.saboresIds.every((s) => !!buscarSabor(String(s))) &&
      !!buscarBorda(String(i.bordaId)) &&
      typeof i.observacao === 'string'
    )
  }
  return false
}

export function validarCupom(codigo: string, subtotal: number): { cupom?: Cupom; erro?: string } {
  const c = loja.cupons.find((x) => x.codigo.toUpperCase() === codigo.trim().toUpperCase())
  if (!c) return { erro: 'Cupom não encontrado.' }
  if (c.minimo && subtotal < c.minimo) return { erro: `Válido para pedidos a partir de R$ ${c.minimo}.` }
  return { cupom: c }
}

export function valorDesconto(cupom: Cupom | undefined, subtotal: number) {
  if (!cupom) return 0
  const v = cupom.tipo === 'percentual' ? (subtotal * cupom.valor) / 100 : cupom.valor
  return Math.min(subtotal, Math.round(v * 100) / 100)
}

/** Chave que identifica itens iguais (para somar quantidades). */
export function assinatura(item: Omit<ItemPizza, 'uid' | 'qtd'> | Omit<ItemProduto, 'uid' | 'qtd'>) {
  if (item.tipo === 'produto') return `p:${item.produtoId}`
  return `z:${item.tamanhoId}:${[...item.saboresIds].sort().join(',')}:${item.bordaId}:${item.observacao.trim().toLowerCase()}`
}

export const novoUid = () => Math.random().toString(36).slice(2, 10)
