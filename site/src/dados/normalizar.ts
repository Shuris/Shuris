/**
 * Normalização dos dados vindos do banco.
 * Garante tipos corretos, limites de tamanho de texto e valores padrão, para
 * que nenhuma configuração salva no painel quebre o layout do site.
 */
import padraoJson from './padrao.json'
import type { Borda, Categoria, Config, Cupom, Dados, FormaPagamento, Produto, Tamanho, TaxaBairro, Turno } from './tipos'

const padrao = padraoJson as unknown as { config: Config; categorias: Categoria[]; produtos: Produto[]; cupons: Cupom[] }

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const txt = (v: unknown, padraoTxt: string, max = 300) => (typeof v === 'string' ? v.slice(0, max) : padraoTxt)
const bool = (v: unknown, p: boolean) => (typeof v === 'boolean' ? v : p)
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}
/** Aceita só links https ou caminhos locais do site (evita javascript: e afins). */
const url = (v: unknown, max = 600) => {
  const t = txt(v, '', max).trim()
  return /^https:\/\//i.test(t) || /^\/(?!\/)/.test(t) ? t : ''
}
const hora = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null)

function mapaPrecos(v: unknown): Record<string, number> {
  const r: Record<string, number> = {}
  for (const [k, x] of Object.entries(obj(v))) {
    const n = num(x)
    if (n !== null) r[k.slice(0, 40)] = n
  }
  return r
}

export function normalizarConfig(bruto: unknown): Config {
  const b = obj(bruto)
  const p = padrao.config
  const loja = obj(b.loja)
  const contato = obj(b.contato)
  const end = obj(b.endereco)
  const ent = obj(b.entrega)
  const ap = obj(b.aparencia)
  const sobre = obj(ap.sobre)
  const tampa = obj(ap.tampa)
  const card = obj(b.cardapio)

  const horarios: Record<string, Turno[]> = {}
  const hb = b.horarios === undefined ? p.horarios : obj(b.horarios)
  for (let d = 0; d < 7; d++) {
    horarios[d] = arr((hb as Obj)[d])
      .map((t) => ({ abre: hora(obj(t).abre), fecha: hora(obj(t).fecha) }))
      .filter((t): t is Turno => !!t.abre && !!t.fecha)
      .slice(0, 3)
  }

  const tamanhos: Tamanho[] = (card.tamanhos === undefined ? p.cardapio.tamanhos : arr(card.tamanhos))
    .map((t) => {
      const o = obj(t)
      return {
        id: txt(o.id, '', 40),
        nome: txt(o.nome, '', 30),
        descricao: txt(o.descricao, '', 80),
        maxSabores: Math.min(4, Math.max(1, Math.round(num(o.maxSabores) ?? 1))),
      }
    })
    .filter((t) => t.id && t.nome)
    .slice(0, 8)

  const bordas: Borda[] = (card.bordas === undefined ? p.cardapio.bordas : arr(card.bordas))
    .map((x) => {
      const o = obj(x)
      return { id: txt(o.id, '', 40), nome: txt(o.nome, '', 40), precos: mapaPrecos(o.precos) }
    })
    .filter((x) => x.id && x.nome)
    .slice(0, 12)
  if (!bordas.some((x) => x.id === 'sem')) bordas.unshift({ id: 'sem', nome: 'Sem borda recheada', precos: {} })

  const pagamentos: FormaPagamento[] = (b.pagamentos === undefined ? p.pagamentos : arr(b.pagamentos))
    .map((x) => {
      const o = obj(x)
      return { id: txt(o.id, '', 30), nome: txt(o.nome, '', 40), detalhe: txt(o.detalhe, '', 80), ativo: bool(o.ativo, true) }
    })
    .filter((x) => x.id && x.nome)

  const taxas: TaxaBairro[] = arr(ent.taxasPorBairro)
    .map((x) => ({ bairro: txt(obj(x).bairro, '', 60).trim(), taxa: num(obj(x).taxa) }))
    .filter((x): x is TaxaBairro => !!x.bairro && x.taxa !== null)
    .slice(0, 200)

  const whatsapp = txt(contato.whatsapp, p.contato.whatsapp, 20).replace(/\D/g, '')

  return {
    loja: {
      nome: txt(loja.nome, p.loja.nome, 40).trim() || p.loja.nome,
      slogan: txt(loja.slogan, p.loja.slogan, 120),
      descricao: txt(loja.descricao, p.loja.descricao, 300),
    },
    contato: {
      telefoneExibicao: txt(contato.telefoneExibicao, p.contato.telefoneExibicao, 30),
      whatsapp: whatsapp || p.contato.whatsapp,
      instagram: txt(contato.instagram, p.contato.instagram, 40).replace(/^@/, '').trim(),
      facebook: url(contato.facebook, 200),
    },
    endereco: {
      logradouro: txt(end.logradouro, p.endereco.logradouro, 140),
      bairro: txt(end.bairro, p.endereco.bairro, 60),
      cidade: txt(end.cidade, p.endereco.cidade, 60),
      uf: txt(end.uf, p.endereco.uf, 2).toUpperCase(),
      cep: txt(end.cep, p.endereco.cep, 10),
      mapsUrl: /^https:\/\//.test(txt(end.mapsUrl, '', 600)) ? txt(end.mapsUrl, '', 600) : p.endereco.mapsUrl,
    },
    fusoHorario: txt(b.fusoHorario, p.fusoHorario, 40) || p.fusoHorario,
    horarios,
    entrega: {
      permiteRetirada: bool(ent.permiteRetirada, p.entrega.permiteRetirada),
      taxasPorBairro: taxas,
      pedidoMinimo: num(ent.pedidoMinimo),
      tempoEstimado: txt(ent.tempoEstimado, '', 30),
    },
    pagamentos: pagamentos.length ? pagamentos : p.pagamentos,
    aparencia: {
      logoUrl: url(ap.logoUrl),
      bannerUrl: url(ap.bannerUrl),
      faixaDemo: bool(ap.faixaDemo, false),
      sobre: {
        titulo: txt(sobre.titulo, p.aparencia.sobre.titulo, 70),
        texto: txt(sobre.texto, p.aparencia.sobre.texto, 600),
        citacao: txt(sobre.citacao, p.aparencia.sobre.citacao, 160),
        citacaoAutor: txt(sobre.citacaoAutor, p.aparencia.sobre.citacaoAutor, 80),
        imagemUrl: url(sobre.imagemUrl),
      },
      tampa: {
        ativo: bool(tampa.ativo, p.aparencia.tampa.ativo),
        titulo: txt(tampa.titulo, p.aparencia.tampa.titulo, 60),
        texto: txt(tampa.texto, p.aparencia.tampa.texto, 240),
      },
    },
    cardapio: {
      regraPreco: card.regraPreco === 'media' ? 'media' : 'maior',
      tamanhos: tamanhos.length ? tamanhos : p.cardapio.tamanhos,
      bordas,
    },
    pedidos: { registrar: bool(obj(b.pedidos).registrar, true) },
  }
}

/** Linha da tabela `categorias` → Categoria */
export function categoriaDoBanco(r: Obj): Categoria {
  return {
    id: String(r.id),
    nome: txt(r.nome, '', 60),
    descricao: txt(r.descricao, '', 200),
    tipo: r.tipo === 'pizza' ? 'pizza' : 'simples',
    ordem: Number(r.ordem) || 0,
    visivel: bool(r.visivel, true),
  }
}

/** Linha da tabela `produtos` → Produto */
export function produtoDoBanco(r: Obj): Produto {
  return {
    id: String(r.id),
    categoriaId: String(r.categoria_id),
    nome: txt(r.nome, '', 80),
    descricao: txt(r.descricao, '', 300),
    imagemUrl: typeof r.imagem_url === 'string' && r.imagem_url ? r.imagem_url : null,
    imagemCaminho: typeof r.imagem_caminho === 'string' && r.imagem_caminho ? r.imagem_caminho : null,
    preco: num(r.preco),
    precoPromocional: num(r.preco_promocional),
    precos: mapaPrecos(r.precos),
    precosPromocionais: mapaPrecos(r.precos_promocionais),
    cor: typeof r.cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.cor) ? r.cor : '#E2B455',
    ordem: Number(r.ordem) || 0,
    ativo: bool(r.ativo, true),
    disponivel: bool(r.disponivel, true),
    destaque: bool(r.destaque, false),
  }
}

/** Produto → colunas da tabela `produtos` */
export function produtoParaBanco(p: Produto) {
  return {
    categoria_id: p.categoriaId,
    nome: p.nome.trim(),
    descricao: p.descricao.trim(),
    imagem_url: p.imagemUrl,
    imagem_caminho: p.imagemCaminho,
    preco: p.preco,
    preco_promocional: p.precoPromocional,
    precos: p.precos,
    precos_promocionais: p.precosPromocionais,
    cor: p.cor,
    ordem: p.ordem,
    ativo: p.ativo,
    disponivel: p.disponivel,
    destaque: p.destaque,
  }
}

export const ordenar = <T extends { ordem: number; nome: string }>(lista: T[]) =>
  [...lista].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'))

/** Dados de demonstração (usados quando o banco ainda não foi configurado). */
export function dadosPadrao(): Dados {
  return {
    config: normalizarConfig(padrao.config),
    categorias: ordenar(padrao.categorias),
    produtos: ordenar(padrao.produtos),
  }
}

export const cuponsPadrao = (): Cupom[] => padrao.cupons
