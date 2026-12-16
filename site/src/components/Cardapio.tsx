import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { bebidas, categorias, sabores, tamanhos, type Sabor } from '../data/cardapio'
import { moeda } from '../lib/format'
import { precoMinimoSabor } from '../lib/pedido'
import { useCarrinho } from '../store/carrinho'
import { useUi } from '../store/ui'
import { Chapeu } from './Logo'
import { Diagrama } from './Diagrama'
import { Quantidade } from './Quantidade'

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export function Foto({ src, alt, className = '' }: { src?: string; alt: string; className?: string }) {
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'erro'>(src ? 'carregando' : 'erro')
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

function CartaoSabor({ sabor }: { sabor: Sabor }) {
  const { abrirMontador } = useUi()
  return (
    <article className="cartao">
      <button className="cartao__area" onClick={() => abrirMontador(sabor.id)} aria-label={`Escolher ${sabor.nome}`}>
        <Foto src={sabor.imagem} alt={`Pizza de ${sabor.nome}`} className="cartao__foto" />
        <div className="cartao__corpo">
          <h3>{sabor.nome}</h3>
          <p>{sabor.descricao}</p>
          <div className="cartao__rodape">
            <span className="cartao__preco">
              <small>a partir de</small>
              {moeda(precoMinimoSabor(sabor.id))}
            </span>
            <span className="cartao__mais" aria-hidden="true">
              <Plus size={20} />
            </span>
          </div>
        </div>
      </button>
    </article>
  )
}

function CartaoBebida({ id }: { id: string }) {
  const p = bebidas.find((b) => b.id === id)!
  const { itens, adicionar, alterarQtd } = useCarrinho()
  const noCarrinho = itens.find((i) => i.tipo === 'produto' && i.produtoId === id)
  return (
    <article className="linha-produto">
      <div>
        <h3>{p.nome}</h3>
        <p>{p.descricao}</p>
      </div>
      <span className="linha-produto__preco">{moeda(p.preco)}</span>
      {noCarrinho ? (
        <Quantidade compacto min={0} valor={noCarrinho.qtd} rotulo={p.nome} aoMudar={(n) => alterarQtd(noCarrinho.uid, n)} />
      ) : (
        <button className="linha-produto__add" onClick={() => adicionar({ tipo: 'produto', produtoId: id })} aria-label={`Adicionar ${p.nome}`}>
          <Plus size={18} />
        </button>
      )}
    </article>
  )
}

function ChamadaMontador() {
  const { abrirMontador } = useUi()
  const [n, setN] = useState(3)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => setN((x) => (x % 3) + 1), 2200)
    return () => window.clearInterval(t)
  }, [])
  const demo = ['calabresa', 'batata-palha', 'chocolate-morango'].slice(0, n)
  return (
    <article className="chamada-montador">
      <div className="chamada-montador__diagrama">
        <Diagrama saboresIds={demo} slots={n} />
      </div>
      <div className="chamada-montador__texto">
        <p className="chamada-montador__script">do seu jeito</p>
        <h3>Monte sua pizza</h3>
        <p>Escolha o tamanho, até 3 sabores e a borda. A gente mostra o preço na hora.</p>
        <button className="btn btn--vermelho" onClick={() => abrirMontador()}>
          Começar a montar
        </button>
      </div>
    </article>
  )
}

export function Cardapio() {
  const [busca, setBusca] = useState('')
  const [ativa, setAtiva] = useState<string>(categorias[0].id)
  const navRef = useRef<HTMLDivElement>(null)

  const termo = normalizar(busca.trim())
  const filtrados = useMemo(
    () =>
      termo
        ? sabores.filter((s) => normalizar(`${s.nome} ${s.descricao}`).includes(termo))
        : sabores,
    [termo],
  )
  const bebidasFiltradas = termo
    ? bebidas.filter((b) => normalizar(`${b.nome} ${b.descricao}`).includes(termo))
    : bebidas

  // Destaca a categoria visível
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
  }, [termo])

  const contagem = (id: string) => (id === 'bebidas' ? bebidasFiltradas.length : filtrados.filter((s) => s.categoria === id).length)
  const nada = filtrados.length === 0 && bebidasFiltradas.length === 0

  return (
    <section className="secao cardapio" id="cardapio" aria-labelledby="titulo-cardapio">
      <div className="container">
        <header className="titulo-secao revelar">
          <h2 id="titulo-cardapio">
            Cardápio <em>da casa</em>
          </h2>
          <p>
            {tamanhos.map((t) => t.nome).join(', ')} — escolha um sabor para começar, ou misture até três na mesma pizza.
          </p>
        </header>
      </div>

      <div className="cardapio__barra" ref={navRef}>
        <div className="container cardapio__barra-in">
          <nav className="cardapio__chips" aria-label="Categorias do cardápio">
            {categorias.map((c) => (
              <a
                key={c.id}
                href={`#cat-${c.id}`}
                className={`chip ${ativa === c.id ? 'chip--ativo' : ''} ${contagem(c.id) === 0 ? 'chip--vazio' : ''}`}
                aria-current={ativa === c.id ? 'true' : undefined}
              >
                {c.nome}
              </a>
            ))}
          </nav>
          <label className="busca">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Buscar no cardápio</span>
            <input
              type="search"
              placeholder="Buscar sabor…"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {busca && (
              <button type="button" onClick={() => setBusca('')} aria-label="Limpar busca">
                <X size={16} />
              </button>
            )}
          </label>
        </div>
      </div>

      <div className="container">
        {!termo && <ChamadaMontador />}

        {nada && (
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
          if (contagem(c.id) === 0) return null
          return (
            <div key={c.id} className="categoria" id={`cat-${c.id}`}>
              <div className="categoria__cab">
                <h3>{c.nome}</h3>
                <p>{c.descricao}</p>
              </div>
              {c.id === 'bebidas' ? (
                <div className="lista-produtos">
                  {bebidasFiltradas.map((b) => (
                    <CartaoBebida key={b.id} id={b.id} />
                  ))}
                </div>
              ) : (
                <div className="grade">
                  {filtrados
                    .filter((s) => s.categoria === c.id)
                    .map((s) => (
                      <CartaoSabor key={s.id} sabor={s} />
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
