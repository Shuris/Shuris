/**
 * DADOS DA LOJA
 * ----------------------------------------------------------------------------
 * Tudo o que é informação comercial do estabelecimento fica aqui.
 * Para alterar contatos, horários, entrega ou pagamento, edite somente este
 * arquivo — nenhuma mudança na interface é necessária.
 *
 * Campos marcados com `PROVISÓRIO` não foram confirmados com o proprietário e
 * precisam ser revisados antes da publicação oficial.
 */

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = domingo

export interface Turno {
  abre: string // "HH:MM"
  fecha: string // "HH:MM" — se menor que `abre`, fecha no dia seguinte
}

export interface TaxaBairro {
  bairro: string
  taxa: number
}

export interface Cupom {
  codigo: string
  tipo: 'percentual' | 'valor'
  valor: number
  descricao: string
  minimo?: number
}

export const loja = {
  nome: 'Pizza do Banana',
  cidade: 'Palotina',
  uf: 'PR',
  slogan: 'A fatia de alegria que faltava na sua noite em Palotina!',

  /**
   * Exibe uma faixa discreta avisando que cardápio e preços são ilustrativos.
   * Mude para `false` quando o cardápio oficial estiver cadastrado.
   */
  modoDemonstracao: true,

  contato: {
    // Fonte: Google Maps
    telefoneExibicao: '(44) 99848-3931',
    // Número no formato internacional, só dígitos (usado no link do WhatsApp).
    // PROVISÓRIO: confirmar se este é o número que recebe pedidos no WhatsApp.
    whatsapp: '5544998483931',
    instagram: 'pizzadobananapalotina',
  },

  endereco: {
    // Fonte: Google Maps
    logradouro: 'Rua 5 de Julho, esquina com R. Cândido Portinari, 361 — Sala A',
    bairro: 'Bela Vista',
    cidade: 'Palotina',
    uf: 'PR',
    cep: '85950-000',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Pizza+do+Banana+Palotina+Rua+5+de+Julho+361+Bela+Vista',
  },

  /** Fonte: Google Maps. Fuso horário usado para o status "aberto/fechado". */
  fusoHorario: 'America/Sao_Paulo',
  horarios: {
    0: [{ abre: '18:00', fecha: '23:30' }],
    1: [{ abre: '18:00', fecha: '23:00' }],
    2: [{ abre: '18:00', fecha: '23:00' }],
    3: [{ abre: '18:00', fecha: '23:00' }],
    4: [{ abre: '18:00', fecha: '23:00' }],
    5: [{ abre: '18:00', fecha: '23:30' }],
    6: [{ abre: '18:00', fecha: '23:30' }],
  } as Record<DiaSemana, Turno[]>,

  entrega: {
    /** Permite ao cliente escolher "retirar no local". PROVISÓRIO: confirmar. */
    permiteRetirada: true,
    /**
     * Taxas por bairro. Com a lista vazia, o site informa ao cliente que a
     * taxa é confirmada pelo atendente no WhatsApp (nenhum valor é inventado).
     * Exemplo: [{ bairro: 'Centro', taxa: 5 }, { bairro: 'Bela Vista', taxa: 4 }]
     */
    taxasPorBairro: [] as TaxaBairro[],
    /** Pedido mínimo em reais. `null` = sem mínimo. PROVISÓRIO. */
    pedidoMinimo: null as number | null,
    /** Ex.: "40–60 min". `null` = não exibir. PROVISÓRIO. */
    tempoEstimado: null as string | null,
  },

  /** PROVISÓRIO: confirmar formas de pagamento aceitas. */
  pagamentos: [
    { id: 'pix', nome: 'Pix', detalhe: 'Chave enviada pelo atendente' },
    { id: 'cartao', nome: 'Cartão na entrega', detalhe: 'Crédito ou débito' },
    { id: 'dinheiro', nome: 'Dinheiro', detalhe: 'Informe se precisa de troco' },
  ],

  /** PROVISÓRIO: cupom de demonstração. Remova ou substitua pelos reais. */
  cupons: [
    {
      codigo: 'BANANA10',
      tipo: 'percentual',
      valor: 10,
      descricao: '10% de desconto (cupom de demonstração)',
    },
  ] as Cupom[],
} as const

export type Loja = typeof loja
