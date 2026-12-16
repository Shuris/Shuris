import type { Cupom, Dados } from '../dados/tipos'
import { moeda } from './format'
import type { ItemRegistrado } from './registrar'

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
  d: Dados,
  codigo: string,
  itens: ItemRegistrado[],
  cliente: DadosCliente,
  valores: ResumoValores,
  cupom?: Cupom | null,
) {
  const L: string[] = []
  L.push(`*Novo pedido — ${d.config.loja.nome}* (#${codigo})`, '')
  L.push('*Itens*')
  itens.forEach((i) => {
    L.push(`${i.qtd}x ${i.titulo} — ${moeda(i.total)}`)
    i.detalhes.forEach((x) => L.push(`   • ${x}`))
  })
  L.push('')
  L.push(`Subtotal: ${moeda(valores.subtotal)}`)
  if (valores.desconto > 0) L.push(`Desconto${cupom ? ` (${cupom.codigo})` : ''}: −${moeda(valores.desconto)}`)
  if (cliente.modo === 'entrega') L.push(`Entrega: ${valores.taxa === null ? 'a confirmar' : moeda(valores.taxa)}`)
  L.push(`*Total: ${moeda(valores.total)}*${cliente.modo === 'entrega' && valores.taxa === null ? ' + entrega' : ''}`)
  L.push('')
  L.push('*Cliente*', cliente.nome, cliente.telefone, '')
  if (cliente.modo === 'entrega') {
    L.push('*Entrega*')
    L.push(`${cliente.rua}, ${cliente.numero}${cliente.complemento ? ` — ${cliente.complemento}` : ''}`)
    L.push(`Bairro: ${cliente.bairro}`)
    if (cliente.referencia) L.push(`Referência: ${cliente.referencia}`)
  } else {
    L.push('*Retirada no local*')
  }
  L.push('')
  const pg = d.config.pagamentos.find((p) => p.id === cliente.pagamento)
  L.push(`*Pagamento:* ${pg?.nome ?? cliente.pagamento}`)
  if (cliente.pagamento === 'dinheiro') L.push(cliente.troco ? `Troco para R$ ${cliente.troco}` : 'Não precisa de troco')
  if (cliente.observacao.trim()) L.push('', `*Observações:* ${cliente.observacao.trim()}`)
  L.push('', '_Pedido feito pelo site_')
  return L.join('\n')
}

export const linkWhatsApp = (numero: string, texto?: string) =>
  `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
