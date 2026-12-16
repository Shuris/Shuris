import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Categoria } from '../../dados/tipos'
import { useAdmin } from '../dados'
import { link } from '../rota'
import { Botao, CabecalhoPagina, Campo, Interruptor, Modal, Selo, mensagemErro, useToast } from '../ui'

type Rascunho = { id?: string; nome: string; descricao: string; tipo: Categoria['tipo']; visivel: boolean }

export function PaginaCategorias() {
  const { categorias, produtos, salvarCategoria, moverCategoria, excluirCategoria } = useAdmin()
  const toast = useToast()
  const [editando, setEditando] = useState<Rascunho | null>(null)
  const [erroNome, setErroNome] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [excluindo, setExcluindo] = useState<Categoria | null>(null)
  const [destino, setDestino] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const qtd = (c: Categoria) => produtos.filter((p) => p.categoriaId === c.id).length
  const tipoTravado = editando?.id ? qtd(categorias.find((c) => c.id === editando.id)!) > 0 : false

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!editando) return
    if (!editando.nome.trim()) return setErroNome('Digite o nome da categoria.')
    setSalvando(true)
    try {
      await salvarCategoria(editando)
      toast(editando.id ? 'Categoria atualizada' : 'Categoria criada')
      setEditando(null)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function alternarVisivel(c: Categoria, v: boolean) {
    try {
      await salvarCategoria({ ...c, visivel: v })
      toast(v ? `“${c.nome}” voltou a aparecer no site` : `“${c.nome}” escondida do site`)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    }
  }

  async function mover(c: Categoria, d: -1 | 1) {
    try {
      await moverCategoria(c, d)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    }
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    const n = qtd(excluindo)
    if (n > 0 && !destino) return
    setOcupado(true)
    try {
      await excluirCategoria(excluindo, n > 0 ? destino : undefined)
      toast(n > 0 ? `Categoria excluída — ${n} produto(s) movido(s)` : 'Categoria excluída')
      setExcluindo(null)
    } catch (e) {
      toast(mensagemErro(e), 'erro')
    } finally {
      setOcupado(false)
    }
  }

  const abrirExclusao = (c: Categoria) => {
    setExcluindo(c)
    setDestino(categorias.find((x) => x.id !== c.id && x.tipo === c.tipo)?.id ?? '')
  }
  const nExcluindo = excluindo ? qtd(excluindo) : 0
  const destinos = excluindo ? categorias.filter((x) => x.id !== excluindo.id && x.tipo === excluindo.tipo) : []

  return (
    <>
      <CabecalhoPagina
        titulo="Categorias"
        descricao="Organizam o cardápio do site. Use as setas para mudar a ordem; desligue para esconder uma categoria por um tempo sem perder nada."
        acoes={
          <Botao icone={<Plus size={18} />} onClick={() => (setErroNome(null), setEditando({ nome: '', descricao: '', tipo: 'simples', visivel: true }))}>
            Nova categoria
          </Botao>
        }
      />

      {categorias.length === 0 ? (
        <div className="adm-vazio">
          <p>Nenhuma categoria ainda. Crie a primeira — por exemplo “Pizzas” ou “Bebidas”.</p>
        </div>
      ) : (
        <ul className="adm-produtos">
          {categorias.map((c, i) => (
            <li key={c.id} className={`adm-produto ${!c.visivel ? 'adm-produto--oculto' : ''}`}>
              <div className="adm-produto__principal">
                <span className="adm-produto__info">
                  <strong>{c.nome}</strong>
                  <span className="adm-produto__preco">
                    <a {...link(`/admin/cardapio`)} className="adm-link">
                      {qtd(c)} produto(s)
                    </a>
                    {c.descricao && ` · ${c.descricao}`}
                  </span>
                  <span className="adm-produto__selos">
                    <Selo tipo="info">{c.tipo === 'pizza' ? 'Sabores de pizza' : 'Produtos com preço único'}</Selo>
                    {!c.visivel && <Selo tipo="off">Escondida do site</Selo>}
                  </span>
                </span>
              </div>
              <div className="adm-produto__controles">
                <Interruptor compacto ligado={c.visivel} rotulo={`${c.nome}: mostrar no site`} aoMudar={(v) => void alternarVisivel(c, v)} />
                <span className="adm-produto__rotulo-switch" aria-hidden="true">
                  {c.visivel ? 'No site' : 'Escondida'}
                </span>
                <div className="adm-ordem">
                  <button className="adm-icone" onClick={() => void mover(c, -1)} disabled={i === 0} aria-label={`Subir ${c.nome}`}>
                    <ArrowUp size={17} />
                  </button>
                  <button className="adm-icone" onClick={() => void mover(c, 1)} disabled={i === categorias.length - 1} aria-label={`Descer ${c.nome}`}>
                    <ArrowDown size={17} />
                  </button>
                </div>
                <button className="adm-icone" onClick={() => (setErroNome(null), setEditando({ ...c }))} aria-label={`Editar ${c.nome}`}>
                  <Pencil size={17} />
                </button>
                <button className="adm-icone adm-icone--perigo" onClick={() => abrirExclusao(c)} aria-label={`Excluir ${c.nome}`}>
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal aberto={!!editando} aoFechar={() => setEditando(null)} titulo={editando?.id ? 'Editar categoria' : 'Nova categoria'}>
        {editando && (
          <form onSubmit={salvar} noValidate className="adm-pilha">
            <Campo rotulo="Nome" erro={erroNome}>
              {(id, a) => (
                <input
                  id={id}
                  value={editando.nome}
                  maxLength={40}
                  autoFocus
                  placeholder="Ex.: Pizzas doces"
                  onChange={(e) => (setErroNome(null), setEditando({ ...editando, nome: e.target.value }))}
                  {...a}
                />
              )}
            </Campo>
            <Campo rotulo="Descrição" opcional dica="Aparece abaixo do título no cardápio.">
              {(id, a) => <input id={id} value={editando.descricao} maxLength={140} onChange={(e) => setEditando({ ...editando, descricao: e.target.value })} {...a} />}
            </Campo>
            <fieldset className="adm-opcoes" disabled={tipoTravado}>
              <legend>Tipo de produto</legend>
              <label className={editando.tipo === 'pizza' ? 'on' : ''}>
                <input type="radio" name="tipo" checked={editando.tipo === 'pizza'} onChange={() => setEditando({ ...editando, tipo: 'pizza' })} />
                <strong>Sabores de pizza</strong>
                <span>Preço por tamanho; entram no “monte sua pizza”.</span>
              </label>
              <label className={editando.tipo === 'simples' ? 'on' : ''}>
                <input type="radio" name="tipo" checked={editando.tipo === 'simples'} onChange={() => setEditando({ ...editando, tipo: 'simples' })} />
                <strong>Produtos com preço único</strong>
                <span>Bebidas, porções, sobremesas…</span>
              </label>
              {tipoTravado && <p className="adm-dica">Para mudar o tipo, mova antes os produtos desta categoria.</p>}
            </fieldset>
            <Interruptor ligado={editando.visivel} aoMudar={(v) => setEditando({ ...editando, visivel: v })} rotulo="Mostrar no site" />
            <div className="adm-modal__rodape">
              <Botao variante="claro" onClick={() => setEditando(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" carregando={salvando}>
                Salvar
              </Botao>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        aberto={!!excluindo}
        aoFechar={() => setExcluindo(null)}
        titulo={`Excluir “${excluindo?.nome ?? ''}”?`}
        rodape={
          <>
            <Botao variante="claro" onClick={() => setExcluindo(null)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={() => void confirmarExclusao()} carregando={ocupado} disabled={nExcluindo > 0 && !destino}>
              {nExcluindo > 0 ? 'Mover produtos e excluir' : 'Excluir categoria'}
            </Botao>
          </>
        }
      >
        {nExcluindo === 0 ? (
          <p>A categoria está vazia e será excluída.</p>
        ) : destinos.length ? (
          <>
            <p>
              Ela tem <strong>{nExcluindo} produto(s)</strong>. Para não perdê-los, escolha para onde movê-los:
            </p>
            <label className="adm-campo">
              <span className="adm-campo__rotulo">Mover produtos para</span>
              <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                {destinos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            </label>
            <p className="adm-dica">Se quiser só tirar do site por um tempo, feche esta janela e desligue a categoria.</p>
          </>
        ) : (
          <p>
            Ela tem <strong>{nExcluindo} produto(s)</strong> e não há outra categoria do mesmo tipo para recebê-los. Exclua ou mova esses produtos no Cardápio antes — ou apenas
            desligue a categoria para escondê-la do site.
          </p>
        )}
      </Modal>
    </>
  )
}
