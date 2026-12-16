import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ImageOff, Pencil, Plus, Search, Star } from 'lucide-react'
import type { Categoria, Produto } from '../../dados/tipos'
import { moeda } from '../../lib/format'
import { useAdmin } from '../dados'
import { link, navegar } from '../rota'
import { Botao, CabecalhoPagina, Interruptor, Selo, mensagemErro, useToast } from '../ui'
import { TamanhosBordas } from './TamanhosBordas'

/** Resumo de preço para a lista ("R$ 52,00 – R$ 89,00"). */
export function resumoPreco(p: Produto, c: Categoria | undefined, tamanhos: { id: string; nome: string }[]) {
  if (c?.tipo === 'pizza') {
    const valores = tamanhos.map((t) => p.precosPromocionais[t.id] ?? p.precos[t.id]).filter((n): n is number => n !== undefined)
    if (!valores.length) return 'sem preço'
    const min = Math.min(...valores)
    const max = Math.max(...valores)
    return min === max ? moeda(min) : `${moeda(min)} – ${moeda(max)}`
  }
  if (p.preco === null) return 'sem preço'
  return moeda(p.precoPromocional ?? p.preco)
}

function LinhaProduto({ p, c, primeiro, ultimo }: { p: Produto; c: Categoria | undefined; primeiro: boolean; ultimo: boolean }) {
  const { atualizarProduto, moverProduto, config } = useAdmin()
  const toast = useToast()
  const promo = p.precoPromocional !== null || Object.keys(p.precosPromocionais).length > 0

  const alternar = async (campos: Partial<Produto>, msg: string) => {
    try {
      await atualizarProduto(p.id, campos)
      toast(msg)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    }
  }
  const mover = async (d: -1 | 1) => {
    try {
      await moverProduto(p, d)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    }
  }

  return (
    <li className={`adm-produto ${!p.ativo ? 'adm-produto--oculto' : ''}`}>
      <a {...link(`/admin/cardapio/${p.id}`)} className="adm-produto__principal">
        <span className="adm-produto__foto">{p.imagemUrl ? <img src={p.imagemUrl} alt="" loading="lazy" /> : <ImageOff size={20} />}</span>
        <span className="adm-produto__info">
          <strong>
            {p.nome}
            {p.destaque && <Star size={14} className="adm-estrela" aria-label="Destaque" />}
          </strong>
          <span className="adm-produto__preco">{resumoPreco(p, c, config.cardapio.tamanhos)}</span>
          <span className="adm-produto__selos">
            {!p.ativo && <Selo tipo="off">Oculto do site</Selo>}
            {p.ativo && !p.disponivel && <Selo tipo="alerta">Indisponível</Selo>}
            {promo && <Selo tipo="promo">Promoção</Selo>}
          </span>
        </span>
      </a>
      <div className="adm-produto__controles">
        <Interruptor compacto ligado={p.disponivel} rotulo={`${p.nome}: disponível para pedido`} aoMudar={(v) => alternar({ disponivel: v }, v ? `${p.nome} disponível` : `${p.nome} marcado como indisponível`)} />
        <span className="adm-produto__rotulo-switch" aria-hidden="true">
          {p.disponivel ? 'Disponível' : 'Indisponível'}
        </span>
        <div className="adm-ordem">
          <button className="adm-icone" onClick={() => void mover(-1)} disabled={primeiro} aria-label={`Subir ${p.nome}`}>
            <ArrowUp size={17} />
          </button>
          <button className="adm-icone" onClick={() => void mover(1)} disabled={ultimo} aria-label={`Descer ${p.nome}`}>
            <ArrowDown size={17} />
          </button>
        </div>
        <a {...link(`/admin/cardapio/${p.id}`)} className="adm-icone" aria-label={`Editar ${p.nome}`}>
          <Pencil size={17} />
        </a>
      </div>
    </li>
  )
}

export function PaginaCardapio() {
  const { produtos, categorias } = useAdmin()
  const [aba, setAba] = useState<'produtos' | 'tamanhos'>('produtos')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('')
  const temPizza = categorias.some((c) => c.tipo === 'pizza')

  const termo = busca.trim().toLowerCase()
  const lista = useMemo(
    () => produtos.filter((p) => (!filtro || p.categoriaId === filtro) && (!termo || p.nome.toLowerCase().includes(termo))),
    [produtos, filtro, termo],
  )

  return (
    <>
      <CabecalhoPagina
        titulo="Cardápio"
        descricao="Toque em um produto para editar nome, foto, descrição e preços. As mudanças aparecem no site assim que você salva."
        acoes={
          <Botao icone={<Plus size={18} />} onClick={() => navegar(`/admin/cardapio/novo${filtro ? `?categoria=${filtro}` : ''}`)} disabled={!categorias.length}>
            Novo produto
          </Botao>
        }
      />

      {temPizza && (
        <div className="adm-abas" role="tablist">
          <button role="tab" aria-selected={aba === 'produtos'} className={aba === 'produtos' ? 'on' : ''} onClick={() => setAba('produtos')}>
            Produtos e sabores
          </button>
          <button role="tab" aria-selected={aba === 'tamanhos'} className={aba === 'tamanhos' ? 'on' : ''} onClick={() => setAba('tamanhos')}>
            Tamanhos e bordas
          </button>
        </div>
      )}

      {aba === 'tamanhos' ? (
        <TamanhosBordas />
      ) : !categorias.length ? (
        <div className="adm-vazio">
          <p>Para cadastrar produtos, crie primeiro uma categoria (ex.: “Pizzas salgadas”, “Bebidas”).</p>
          <Botao onClick={() => navegar('/admin/categorias')}>Criar categoria</Botao>
        </div>
      ) : (
        <>
          <div className="adm-filtros">
            <label className="adm-busca">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Buscar produto</span>
              <input type="search" placeholder="Buscar produto…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            <label className="adm-select-filtro">
              <span className="sr-only">Filtrar por categoria</span>
              <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                <option value="">Todas as categorias</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {lista.length === 0 && (
            <div className="adm-vazio">
              <p>{produtos.length ? 'Nenhum produto encontrado com esse filtro.' : 'Nenhum produto cadastrado ainda.'}</p>
              <Botao icone={<Plus size={18} />} onClick={() => navegar('/admin/cardapio/novo')}>
                Cadastrar o primeiro produto
              </Botao>
            </div>
          )}

          {categorias.map((c) => {
            const daCat = lista.filter((p) => p.categoriaId === c.id)
            if (!daCat.length) return null
            const todos = produtos.filter((p) => p.categoriaId === c.id)
            return (
              <section key={c.id} className="adm-grupo">
                <header className="adm-grupo__cab">
                  <h2>{c.nome}</h2>
                  <Selo tipo="info">{c.tipo === 'pizza' ? 'Sabores de pizza' : 'Produtos'}</Selo>
                  {!c.visivel && <Selo tipo="off">Categoria oculta</Selo>}
                  <a className="adm-link adm-grupo__add" {...link(`/admin/cardapio/novo?categoria=${c.id}`)}>
                    <Plus size={15} /> Adicionar
                  </a>
                </header>
                <ul className="adm-produtos">
                  {daCat.map((p) => (
                    <LinhaProduto key={p.id} p={p} c={c} primeiro={todos[0]?.id === p.id || !!termo} ultimo={todos[todos.length - 1]?.id === p.id || !!termo} />
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </>
  )
}
