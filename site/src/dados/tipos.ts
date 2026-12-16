/** Tipos compartilhados entre o site público e o painel administrativo. */

export interface Turno {
  abre: string // "HH:MM"
  fecha: string // "HH:MM" — se menor que `abre`, fecha no dia seguinte
}

export interface TaxaBairro {
  bairro: string
  taxa: number
}

export interface FormaPagamento {
  id: string
  nome: string
  detalhe: string
  ativo: boolean
}

export interface Tamanho {
  id: string
  nome: string
  descricao: string
  maxSabores: number
}

export interface Borda {
  id: string
  nome: string
  precos: Record<string, number>
}

export interface Config {
  loja: { nome: string; slogan: string; descricao: string }
  contato: { telefoneExibicao: string; whatsapp: string; instagram: string; facebook: string }
  endereco: { logradouro: string; bairro: string; cidade: string; uf: string; cep: string; mapsUrl: string }
  fusoHorario: string
  /** "0" = domingo … "6" = sábado */
  horarios: Record<string, Turno[]>
  entrega: {
    permiteRetirada: boolean
    taxasPorBairro: TaxaBairro[]
    pedidoMinimo: number | null
    tempoEstimado: string
  }
  pagamentos: FormaPagamento[]
  aparencia: {
    logoUrl: string
    bannerUrl: string
    faixaDemo: boolean
    sobre: { titulo: string; texto: string; citacao: string; citacaoAutor: string; imagemUrl: string }
    tampa: { ativo: boolean; titulo: string; texto: string }
  }
  cardapio: {
    regraPreco: 'maior' | 'media'
    tamanhos: Tamanho[]
    bordas: Borda[]
  }
  pedidos: { registrar: boolean }
}

export interface Categoria {
  id: string
  nome: string
  descricao: string
  tipo: 'pizza' | 'simples'
  ordem: number
  visivel: boolean
}

export interface Produto {
  id: string
  categoriaId: string
  nome: string
  descricao: string
  imagemUrl: string | null
  imagemCaminho: string | null
  preco: number | null
  precoPromocional: number | null
  precos: Record<string, number>
  precosPromocionais: Record<string, number>
  cor: string
  ordem: number
  ativo: boolean
  disponivel: boolean
  destaque: boolean
}

export interface Cupom {
  codigo: string
  tipo: 'percentual' | 'valor'
  valor: number
  descricao: string
  minimo: number | null
}

/** Tudo que o site público precisa para funcionar. */
export interface Dados {
  config: Config
  categorias: Categoria[]
  produtos: Produto[]
}
