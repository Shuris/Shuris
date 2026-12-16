import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import type { Categoria, Produto } from '../dados/tipos'
import { moeda } from '../lib/format'
import { aPartirDe, sabores, temPromocao } from '../lib/pedido'
import { useCarrinho } from '../store/carrinho'
import { useDados } from '../store/dados'
import { useUi } from '../store/ui'
import { Chapeu } from './Logo'
import { Diagrama } from './Diagrama'
import { Quantidade } from './Quantidade'

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export function Foto({ src, alt, className = '' }: { src?: string | null; alt: string; className?: string }) {
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro'>(src ? 'carregando' : 'erro')
  const [srcAtual, setSrcAtual] = useState(src)
  if (src !== srcAtual) {
    setSrcAtual(src)
    setEstado(src ? 'carregando' : 'erro')
  }
  return (
    <div className={`foto foto--${estado} ${className}`}>
      {src && estado !== 'erro' && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          width={440}
          height={330}
          onLoad={() => setEstado('ok')}
          onError={() => setEstado('erro')}
        />
      )}
      {estado === 'erro' && (
        <div className="foto__vazia" aria-hidden="true">
          <Chapeu size={34} />
          <span>foto em breve</span>
        </div>
      )}
    </div>
  )
}

function Preco({ atual, cheio, prefixo }: { atual: number; cheio: number; prefixo?: string }) {
  const promo = atual < cheio
  return (
    <span className={`cartao__preco ${promo ? 'cartao__preco--promo' : ''}`}>
      {prefixo && <small>{prefixo}</small>}
      {promo && <s aria-label={`de ${moeda(cheio)}`}>{moeda(cheio)}</s>}
      <span>{promo ? <span className="sr-only">por </span> : null}{moeda(atual)}</span>
    </span>
  )
}

function CartaoSabor({ sabor }: { sabor: Produto }) {
  const dados = useDados()
  const { abrirMontador } = useUi()
  const preco = aPartirDe(dados, sabor)
  const indisponivel = !sabor.disponivel || !preco
  const promo = temPromocao(dados, sabor)
  return (
    <article className={`cartao ${indisponivel ? 'cartao--off' : ''}`}>
      <button
        className="cartao__area"
        onClick={() => abrirMontador(sabor.id)}
        disabled={indisponivel}
        aria-label={indisponivel ? `${sabor.nome} — indisponível no momento` : `Escolher ${sabor.nome}`}
      >
        <Foto src={sabor.imagemUrl} alt={`Pizza de ${sabor.nome}`} className="cartao__foto" />
        {(indisponivel || promo || sabor.destaque) && (
          <span className={`cartao__selo ${indisponivel ? 'cartao__selo--off' : promo ? 'cartao__selo--promo' : ''}`}>
            {indisponivel ? 'Indisponível hoje' : promo ? 'Promoção' : 'Destaque'}
          </span>
        )}
        <div className="cartao__corpo">
          <h3>{sabor.nome}</h3>
          <p>{sabor.descricao}</p>
          <div className="cartao__rodape">
            {preco ? <Preco atual={preco.atual} cheio={preco.cheio} prefixo="a partir de" /> : <span />}
            {!indisponivel && (
              <span className="cartao__mais" aria-hidden="true">
                <Plus size={20} />
              </span>
            )}
          </div>
        </div>
      </button>
    </article>
  )
}

function LinhaProduto({ produto }: { produto: Produto }) {
  const { itens, adicionar, alterarQtd } = useCarrinho()
  const noCarrinho = itens.find((i) => i.tipo === 'produto' && i.produtoId === produto.id)
  const indisponivel = !produto.disponivel || produto.preco === null
  const atual = produto.precoPromocional ?? produto.preco
  return (
    <article className={`linha-produto ${indisponivel ? 'linha-produto--off' : ''}`}>
      {produto.imagemUrl && <Foto src={produto.imagemUrl} alt={produto.nome} className="linha-produto__foto" />}
      <div className="linha-produto__txt">
        <h3>
          {produto.nome}
          {produto.destaque && !indisponivel && <span className="etiqueta">Destaque</span>}
        </h3>
        <p>{indisponivel ? 'Indisponível no momento' : produto.descricao}</p>
      </div>
      {atual !== null && produto.preco !== null && (
        <span className="linha-produto__preco">
          {atual < produto.preco && <s>{moeda(produto.preco)}</s>}
          {moeda(atual)}
        </span>
      )}
      {indisponivel ? null : noCarrinho ? (
        <Quantidade compacto min={0} valor={noCarrinho.qtd} rotulo={produto.nome} aoMudar={(n) => alterarQtd(noCarrinho.uid, n)} />
      ) : (
        <button className="linha-produto__add" onClick={() => adicionar({ tipo: 'produto', produtoId: produto.id })} aria-label={`Adicionar ${produto.nome}`}>
          <Plus size={18} />
        </button>
      )}
    </article>
  )
}

function ChamadaMontador() {
  const dados = useDados()
  const { abrirMontador } = useUi()
  const max = Math.max(1, ...dados.config.cardapio.tamanhos.map((t) => t.maxSabores))
  const [n, setN] = useState(Math.min(3, max))
  const demo = sabores(dados)
    .filter((s) => s.disponivel)
    .slice(0, max)
    .map((s) => s.id)
  useEffect(() => {
    if (max < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => setN((x) => (x % Math.min(3, max)) + 1), 2200)
    return () => window.clearInterval(t)
  }, [max])
  if (!demo.length) return null
  const fatias = Math.min(n, demo.length)
  return (
    <article className="chamada-montador">
      <div className="chamada-montador__diagrama">
        <Diagrama dados={dados} saboresIds={demo.slice(0, fatias)} slots={fatias} />
      </div>
      <div className="chamada-montador__texto">
        <p className="chamada-montador__script">do seu jeito</p>
        <h3>Monte sua pizza</h3>
        <p>
          Escolha o tamanho{max > 1 ? `, até ${max} sabores` : ', o sabor'} e a borda. A gente mostra o preço na hora.
        </p>
        <button className="btn btn--vermelho" onClick={() => abrirMontador()}>
          Começar a montar
        </button>
      </div>
    </article>
  )
}

export function Cardapio() {
  const dados = useDados()
  const { categorias, produtos, config } = dados
  const [busca, setBusca] = useState('')
  const [ativa, setAtiva] = useState<string>(categorias[0]?.id ?? '')

  const termo = normalizar(busca.trim())
  const filtrados = useMemo(
    () => (termo ? produtos.filter((s) => normalizar(`${s.nome} ${s.descricao}`).includes(termo)) : produtos),
    [termo, produtos],
  )
  const doCategoria = (c: Categoria) => filtrados.filter((p) => p.categoriaId === c.id)
  const temPizza = categorias.some((c) => c.tipo === 'pizza')

  useEffect(() => {
    const secoes = categorias.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (ents) => {
        const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setAtiva(vis[0].target.id.replace('cat-', ''))
      },
      { rootMargin: '-30% 0px -60% 0px' },
    )
    secoes.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [termo, categorias])

  const nada = filtrados.length === 0

  return (
    <section className="secao cardapio" id="cardapio" aria-labelledby="titulo-cardapio">
      <div className="container">
        <header className="titulo-secao revelar">
          <h2 id="titulo-cardapio">
            Cardápio <em>da casa</em>
          </h2>
          {temPizza && config.cardapio.tamanhos.length > 0 && (
            <p>{config.cardapio.tamanhos.map((t) => t.nome).join(', ')} — escolha um sabor para começar, ou misture sabores na mesma pizza.</p>
          )}
        </header>
      </div>

      {categorias.length > 0 && (
        <div className="cardapio__barra">
          <div className="container cardapio__barra-in">
            <nav className="cardapio__chips" aria-label="Categorias do cardápio">
              {categorias.map((c) => (
                <a
                  key={c.id}
                  href={`#cat-${c.id}`}
                  className={`chip ${ativa === c.id ? 'chip--ativo' : ''} ${doCategoria(c).length === 0 ? 'chip--vazio' : ''}`}
                  aria-current={ativa === c.id ? 'true' : undefined}
                >
                  {c.nome}
                </a>
              ))}
            </nav>
            <label className="busca">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Buscar no cardápio</span>
              <input type="search" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} />
              {busca && (
                <button type="button" onClick={() => setBusca('')} aria-label="Limpar busca">
                  <X size={16} />
                </button>
              )}
            </label>
          </div>
        </div>
      )}

      <div className="container">
        {!termo && temPizza && <ChamadaMontador />}

        {categorias.length === 0 && (
          <div className="vazio" role="status">
            <p>O cardápio está sendo atualizado. Chame a gente no WhatsApp para pedir.</p>
          </div>
        )}

        {nada && termo && (
          <div className="vazio" role="status">
            <p>
              Nenhum item encontrado para <strong>“{busca}”</strong>.
            </p>
            <button className="btn btn--claro" onClick={() => setBusca('')}>
              Ver cardápio completo
            </button>
          </div>
        )}

        {categorias.map((c) => {
          const lista = doCategoria(c)
          if (lista.length === 0) return null
          return (
            <div key={c.id} className="categoria" id={`cat-${c.id}`}>
              <div className="categoria__cab">
                <h3>{c.nome}</h3>
                {c.descricao && <p>{c.descricao}</p>}
              </div>
              {c.tipo === 'pizza' ? (
                <div className="grade">
                  {lista.map((s) => (
                    <CartaoSabor key={s.id} sabor={s} />
                  ))}
                </div>
              ) : (
                <div className="lista-produtos">
                  {lista.map((p) => (
                    <LinhaProduto key={p.id} produto={p} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
