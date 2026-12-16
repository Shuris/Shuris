/**
 * CARDÁPIO
 * ----------------------------------------------------------------------------
 * ⚠ PROVISÓRIO — Os sabores com foto foram identificados nas imagens públicas
 * da própria Pizza do Banana (Google Maps / Instagram). Nomes exatos,
 * ingredientes, tamanhos e TODOS OS PREÇOS são ilustrativos e devem ser
 * substituídos pelo cardápio oficial antes da publicação.
 *
 * Como funciona o preço da pizza:
 *   - Cada sabor pertence a uma "faixa" (ex.: tradicional, especial, doce).
 *   - Cada faixa tem um preço por tamanho.
 *   - Em pizzas com mais de um sabor, vale a regra `regraPrecoSabores`.
 */

export interface Tamanho {
  id: string
  nome: string
  descricao: string
  maxSabores: number
}

export interface Faixa {
  id: string
  nome: string
  precos: Record<string, number> // tamanhoId -> preço
}

export interface Sabor {
  id: string
  nome: string
  descricao: string
  faixa: string
  categoria: 'salgadas' | 'doces'
  imagem?: string
  /** Cor usada no diagrama "monte sua pizza" quando o sabor é escolhido. */
  cor: string
}

export interface Borda {
  id: string
  nome: string
  precos: Record<string, number>
}

export interface Produto {
  id: string
  nome: string
  descricao: string
  preco: number
  categoria: 'bebidas'
  imagem?: string
}

export interface Categoria {
  id: 'salgadas' | 'doces' | 'bebidas'
  nome: string
  descricao: string
}

/** 'maior' = cobra o sabor mais caro; 'media' = média dos sabores. */
export const regraPrecoSabores: 'maior' | 'media' = 'maior'

export const categorias: Categoria[] = [
  { id: 'salgadas', nome: 'Pizzas salgadas', descricao: 'As salgadas da casa.' },
  { id: 'doces', nome: 'Pizzas doces', descricao: 'Pra fechar a noite — ou dividir a pizza com uma salgada.' },
  { id: 'bebidas', nome: 'Bebidas', descricao: 'Pra acompanhar.' },
]

export const tamanhos: Tamanho[] = [
  { id: 'media', nome: 'Média', descricao: '6 fatias · até 2 sabores', maxSabores: 2 },
  { id: 'grande', nome: 'Grande', descricao: '8 fatias · até 3 sabores', maxSabores: 3 },
  { id: 'gigante', nome: 'Gigante', descricao: '12 fatias · até 3 sabores · pra família toda', maxSabores: 3 },
]

export const faixas: Faixa[] = [
  { id: 'tradicional', nome: 'Tradicional', precos: { media: 52, grande: 64, gigante: 89 } },
  { id: 'especial', nome: 'Especial', precos: { media: 58, grande: 72, gigante: 99 } },
  { id: 'doce', nome: 'Doce', precos: { media: 55, grande: 68, gigante: 94 } },
]

export const sabores: Sabor[] = [
  {
    id: 'calabresa',
    nome: 'Calabresa',
    descricao: 'Mussarela, calabresa fatiada e orégano.',
    faixa: 'tradicional',
    categoria: 'salgadas',
    imagem: '/img/calabresa.webp',
    cor: '#C7372F',
  },
  {
    id: 'presunto',
    nome: 'Presunto',
    descricao: 'Molho de tomate, presunto e bastante mussarela gratinada.',
    faixa: 'tradicional',
    categoria: 'salgadas',
    imagem: '/img/presunto.webp',
    cor: '#E7A3A8',
  },
  {
    id: 'milho-presunto',
    nome: 'Presunto com Milho',
    descricao: 'Mussarela, presunto em cubos e milho verde.',
    faixa: 'tradicional',
    categoria: 'salgadas',
    imagem: '/img/milho.webp',
    cor: '#EBC63A',
  },
  {
    id: 'batata-palha',
    nome: 'Strogonoff com Batata Palha',
    descricao: 'Strogonoff cremoso, mussarela e uma montanha de batata palha.',
    faixa: 'especial',
    categoria: 'salgadas',
    imagem: '/img/batata.webp',
    cor: '#E2B455',
  },
  {
    id: 'chocolate-morango',
    nome: 'Chocolate com Morango',
    descricao: 'Chocolate ao leite, morangos frescos e fios de leite condensado.',
    faixa: 'doce',
    categoria: 'doces',
    imagem: '/img/morango.webp',
    cor: '#7A3B2A',
  },
  {
    id: 'brigadeiro',
    nome: 'Brigadeiro',
    descricao: 'Chocolate cremoso coberto de granulado.',
    faixa: 'doce',
    categoria: 'doces',
    imagem: '/img/granulado.webp',
    cor: '#4E2A1E',
  },
  {
    id: 'chocolate-coco',
    nome: 'Chocolate com Coco',
    descricao: 'Chocolate ao leite e coco ralado.',
    faixa: 'doce',
    categoria: 'doces',
    imagem: '/img/coco.webp',
    cor: '#9A6A55',
  },
]

export const bordas: Borda[] = [
  { id: 'sem', nome: 'Sem borda recheada', precos: { media: 0, grande: 0, gigante: 0 } },
  { id: 'catupiry', nome: 'Borda de catupiry', precos: { media: 10, grande: 12, gigante: 16 } },
  { id: 'cheddar', nome: 'Borda de cheddar', precos: { media: 10, grande: 12, gigante: 16 } },
  { id: 'chocolate', nome: 'Borda de chocolate', precos: { media: 12, grande: 14, gigante: 18 } },
]

export const bebidas: Produto[] = [
  { id: 'refri-2l', nome: 'Refrigerante 2 L', descricao: 'Consulte os sabores disponíveis.', preco: 14, categoria: 'bebidas' },
  { id: 'refri-lata', nome: 'Refrigerante lata 350 ml', descricao: 'Consulte os sabores disponíveis.', preco: 6, categoria: 'bebidas' },
  { id: 'agua', nome: 'Água mineral 500 ml', descricao: 'Sem gás.', preco: 4, categoria: 'bebidas' },
]
