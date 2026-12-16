import type { Dados } from '../dados/tipos'
import { parseMoeda } from './format'
import { detalhesItem, precoUnitario, tituloItem, type ItemCarrinho } from './pedido'
import { supabase } from './supabase'
import type { DadosCliente } from './whatsapp'

export interface ItemRegistrado {
  titulo: string
  detalhes: string[]
  qtd: number
  total: number
}

export interface PedidoRegistrado {
  numero: string
  subtotal: number
  desconto: number
  taxa: number | null
  total: number
  itens: ItemRegistrado[]
}

/** Erro com mensagem já adequada para mostrar ao cliente. */
export class ErroPedido extends Error {}

/** Itens descritos com os preços calculados no navegador (usado sem banco). */
export const itensLocais = (d: Dados, itens: ItemCarrinho[]): ItemRegistrado[] =>
  itens.map((i) => ({
    titulo: tituloItem(d, i),
    detalhes: detalhesItem(d, i),
    qtd: i.qtd,
    total: Math.round(precoUnitario(d, i) * i.qtd * 100) / 100,
  }))

/**
 * Registra o pedido no banco pela função `criar_pedido`, que recalcula os
 * valores no servidor. Retorna null quando não há banco ou o registro está
 * desligado (o pedido segue só pelo WhatsApp).
 */
export async function registrarPedido(
  d: Dados,
  itens: ItemCarrinho[],
  cliente: DadosCliente,
  cupom: string | null,
): Promise<PedidoRegistrado | null> {
  if (!supabase || !d.config.pedidos.registrar) return null
  const payload = {
    itens: itens.map((i) =>
      i.tipo === 'pizza'
        ? { tipo: 'pizza', tamanho: i.tamanhoId, sabores: i.saboresIds, borda: i.bordaId, observacao: i.observacao, qtd: i.qtd }
        : { tipo: 'produto', produto: i.produtoId, qtd: i.qtd },
    ),
    cliente: { nome: cliente.nome.trim(), telefone: cliente.telefone },
    entrega:
      cliente.modo === 'entrega'
        ? { modo: 'entrega', rua: cliente.rua, numero: cliente.numero, bairro: cliente.bairro, complemento: cliente.complemento, referencia: cliente.referencia }
        : { modo: 'retirada' },
    pagamento: { forma: cliente.pagamento, troco: cliente.pagamento === 'dinheiro' && cliente.troco ? parseMoeda(cliente.troco) : null },
    observacao: cliente.observacao,
    cupom,
  }
  const { data, error } = await supabase.rpc('criar_pedido', { p: payload })
  if (error) {
    // P0001 = mensagens de validação escritas para o cliente na função SQL
    if (error.code === 'P0001') throw new ErroPedido(error.message)
    throw error
  }
  const r = Array.isArray(data) ? data[0] : data
  if (!r) throw new Error('Resposta vazia')
  return {
    numero: String(r.numero),
    subtotal: Number(r.subtotal),
    desconto: Number(r.desconto),
    taxa: r.taxa_entrega === null ? null : Number(r.taxa_entrega),
    total: Number(r.total),
    itens: (r.itens as Array<Record<string, unknown>>).map((x) => ({
      titulo: String(x.titulo),
      detalhes: (x.detalhes as string[]) ?? [],
      qtd: Number(x.qtd),
      total: Number(x.total),
    })),
  }
}
