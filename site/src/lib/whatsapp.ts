import { loja, type Cupom } from '../data/loja'
import { moeda } from './format'
import { detalhesItem, precoUnitario, tituloItem, type ItemCarrinho } from './pedido'

export interface DadosCliente {
  nome: string
  telefone: string
  modo: 'entrega' | 'retirada'
  rua: string
  numero: string
  bairro: string
  complemento: string
  referencia: string
  pagamento: string
  troco: string
  observacao: string
}

export interface ResumoValores {
  subtotal: number
  desconto: number
  taxa: number | null // null = a confirmar
  total: number
}

export function montarMensagem(
  codigo: string,
  itens: ItemCarrinho[],
  cliente: DadosCliente,
  valores: ResumoValores,
  cupom?: Cupom,
) {
  const L: string[] = []
  L.push(`*Novo pedido — ${loja.nome}* (#${codigo})`, '')
  L.push('*Itens*')
  itens.forEach((i) => {
    L.push(`${i.qtd}x ${tituloItem(i)} — ${moeda(precoUnitario(i) * i.qtd)}`)
    detalhesItem(i).forEach((d) => L.push(`   • ${d}`))
  })
  L.push('')
  L.push(`Subtotal: ${moeda(valores.subtotal)}`)
  if (valores.desconto > 0) L.push(`Desconto (${cupom?.codigo}): −${moeda(valores.desconto)}`)
  if (cliente.modo === 'entrega') {
    L.push(`Entrega: ${valores.taxa === null ? 'a confirmar' : moeda(valores.taxa)}`)
  }
  L.push(`*Total: ${moeda(valores.total)}*${cliente.modo === 'entrega' && valores.taxa === null ? ' + entrega' : ''}`)
  L.push('')
  L.push('*Cliente*', `${cliente.nome}`, `${cliente.telefone}`, '')
  if (cliente.modo === 'entrega') {
    L.push('*Entrega*')
    L.push(`${cliente.rua}, ${cliente.numero}${cliente.complemento ? ` — ${cliente.complemento}` : ''}`)
    L.push(`Bairro: ${cliente.bairro}`)
    if (cliente.referencia) L.push(`Referência: ${cliente.referencia}`)
  } else {
    L.push('*Retirada no local*')
  }
  L.push('')
  const pg = loja.pagamentos.find((p) => p.id === cliente.pagamento)
  L.push(`*Pagamento:* ${pg?.nome ?? cliente.pagamento}`)
  if (cliente.pagamento === 'dinheiro') L.push(cliente.troco ? `Troco para R$ ${cliente.troco}` : 'Não precisa de troco')
  if (cliente.observacao.trim()) L.push('', `*Observações:* ${cliente.observacao.trim()}`)
  L.push('', '_Pedido feito pelo site_')
  return L.join('\n')
}

export const linkWhatsApp = (texto?: string) =>
  `https://wa.me/${loja.contato.whatsapp}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
