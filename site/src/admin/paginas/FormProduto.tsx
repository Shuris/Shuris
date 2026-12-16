import { useState, type FormEvent } from 'react'
import { ArrowLeft, Trash2 } from 'lucide-react'
import type { Produto } from '../../dados/tipos'
import { useAdmin } from '../dados'
import { CampoImagem, type ValorImagem } from '../CampoImagem'
import { link, navegar } from '../rota'
import { Botao, CabecalhoPagina, Campo, Cartao, EntradaPreco, Interruptor, mensagemErro, useConfirmar, useToast } from '../ui'

const CORES = ['#C7372F', '#E7A3A8', '#EBC63A', '#E2B455', '#6E9E3A', '#F1DEA2', '#7A3B2A', '#4E2A1E', '#9A6A55', '#E8833A']

type Erros = Partial<Record<'nome' | 'categoria' | 'preco' | 'promo' | 'precos', string>>

export function FormProduto({ id }: { id?: string }) {
  const { produtos, categorias, config, salvarProduto, excluirProduto } = useAdmin()
  const toast = useToast()
  const confirmar = useConfirmar()
  const existente = id ? produtos.find((p) => p.id === id) : undefined
  const categoriaInicial = new URLSearchParams(window.location.search).get('categoria') ?? ''

  const [p, setP] = useState<Produto>(
    () =>
      existente ?? {
        id: '',
        categoriaId: categorias.some((c) => c.id === categoriaInicial) ? categoriaInicial : (categorias[0]?.id ?? ''),
        nome: '',
        descricao: '',
        imagemUrl: null,
        imagemCaminho: null,
        preco: null,
        precoPromocional: null,
        precos: {},
        precosPromocionais: {},
        cor: CORES[3],
        ordem: 0,
        ativo: true,
        disponivel: true,
        destaque: false,
      },
  )
  const [imagem, setImagem] = useState<ValorImagem>({ url: existente?.imagemUrl ?? null })
  const [erros, setErros] = useState<Erros>({})
  const [salvando, setSalvando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)

  if (id && !existente) {
    return (
      <div className="adm-vazio">
        <h1>Produto não encontrado</h1>
        <p>Ele pode ter sido excluído.</p>
        <Botao onClick={() => navegar('/admin/cardapio')}>Voltar ao cardápio</Botao>
      </div>
    )
  }

  const categoria = categorias.find((c) => c.id === p.categoriaId)
  const ehPizza = categoria?.tipo === 'pizza'
  const { tamanhos } = config.cardapio
  const mudar = <K extends keyof Produto>(k: K, v: Produto[K]) => setP((x) => ({ ...x, [k]: v }))

  function validar(): Erros {
    const e: Erros = {}
    if (!p.nome.trim()) e.nome = 'Digite o nome do produto.'
    if (!categoria) e.categoria = 'Escolha uma categoria.'
    if (ehPizza) {
      if (!tamanhos.some((t) => p.precos[t.id] !== undefined)) e.precos = 'Informe o preço de pelo menos um tamanho.'
      else if (tamanhos.some((t) => p.precosPromocionais[t.id] !== undefined && (p.precos[t.id] === undefined || p.precosPromocionais[t.id] >= p.precos[t.id])))
        e.precos = 'O preço promocional precisa ser menor que o preço normal do mesmo tamanho.'
    } else {
      if (p.preco === null) e.preco = 'Informe o preço.'
      if (p.precoPromocional !== null && p.preco !== null && p.precoPromocional >= p.preco) e.promo = 'A promoção precisa ser menor que o preço normal.'
    }
    return e
  }

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const e = validar()
    setErros(e)
    if (Object.keys(e).length) {
      toast('Confira os campos destacados.', 'erro')
      return
    }
    setSalvando(true)
    try {
      // Mantém só os preços do tipo certo de produto
      const limpo: Produto = ehPizza
        ? { ...p, preco: null, precoPromocional: null }
        : { ...p, precos: {}, precosPromocionais: {} }
      await salvarProduto(limpo, imagem)
      toast(existente ? 'Alterações salvas — já estão no site' : 'Produto cadastrado — já está no site')
      navegar('/admin/cardapio')
    } catch (err) {
      toast(mensagemErro(err), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!existente) return
    const ok = await confirmar({
      titulo: `Excluir “${existente.nome}”?`,
      texto: (
        <p>
          O produto sai do cardápio e não pode ser recuperado. Se for só por um tempo, prefira desligar <strong>“Mostrar no site”</strong>.
        </p>
      ),
      confirmar: 'Excluir produto',
      perigo: true,
    })
    if (!ok) return
    setExcluindo(true)
    try {
      await excluirProduto(existente)
      toast('Produto excluído')
      navegar('/admin/cardapio')
    } catch (err) {
      toast(mensagemErro(err), 'erro')
      setExcluindo(false)
    }
  }

  const setPrecoTam = (campo: 'precos' | 'precosPromocionais', tam: string, v: number | null) =>
    setP((x) => {
      const novo = { ...x[campo] }
      if (v === null) delete novo[tam]
      else novo[tam] = v
      return { ...x, [campo]: novo }
    })

  return (
    <form onSubmit={salvar} noValidate>
      <a {...link('/admin/cardapio')} className="adm-voltar">
        <ArrowLeft size={17} /> Cardápio
      </a>
      <CabecalhoPagina titulo={existente ? `Editar ${existente.nome}` : 'Novo produto'} />

      <div className="adm-form-grade">
        <div className="adm-form-col">
          <Cartao titulo="Informações">
            <Campo rotulo="Nome" erro={erros.nome}>
              {(fid, a) => <input id={fid} value={p.nome} maxLength={80} onChange={(e) => mudar('nome', e.target.value)} placeholder={ehPizza ? 'Ex.: Calabresa' : 'Ex.: Refrigerante 2 L'} {...a} />}
            </Campo>
            <Campo rotulo="Categoria" erro={erros.categoria}>
              {(fid, a) => (
                <select id={fid} value={p.categoriaId} onChange={(e) => mudar('categoriaId', e.target.value)} {...a}>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} {c.tipo === 'pizza' ? '(sabores de pizza)' : ''}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            <Campo rotulo="Descrição" opcional dica={`${p.descricao.length}/300 · ingredientes ou detalhes, em uma frase curta`}>
              {(fid, a) => (
                <textarea id={fid} rows={3} maxLength={300} value={p.descricao} onChange={(e) => mudar('descricao', e.target.value)} placeholder="Ex.: Mussarela, calabresa fatiada e orégano." {...a} />
              )}
            </Campo>
          </Cartao>

          <Cartao
            titulo="Preços"
            descricao={ehPizza ? 'Preencha só os tamanhos em que este sabor é vendido. A promoção é opcional.' : 'O preço promocional é opcional e aparece riscando o preço normal.'}
          >
            {ehPizza ? (
              <>
                <div className="adm-tabela-precos" role="table" aria-label="Preços por tamanho">
                  <div role="row" className="adm-tabela-precos__cab">
                    <span role="columnheader">Tamanho</span>
                    <span role="columnheader">Preço</span>
                    <span role="columnheader">Promoção</span>
                  </div>
                  {tamanhos.map((t) => (
                    <div role="row" key={t.id}>
                      <span role="cell">
                        <strong>{t.nome}</strong>
                        <small>{t.descricao}</small>
                      </span>
                      <span role="cell">
                        <EntradaPreco aria-label={`Preço ${t.nome}`} valor={p.precos[t.id] ?? null} aoMudar={(v) => setPrecoTam('precos', t.id, v)} placeholder="—" />
                      </span>
                      <span role="cell">
                        <EntradaPreco aria-label={`Promoção ${t.nome}`} valor={p.precosPromocionais[t.id] ?? null} aoMudar={(v) => setPrecoTam('precosPromocionais', t.id, v)} placeholder="—" />
                      </span>
                    </div>
                  ))}
                </div>
                {erros.precos && (
                  <p className="adm-campo__erro" role="alert">
                    {erros.precos}
                  </p>
                )}
              </>
            ) : (
              <div className="adm-linha-2">
                <Campo rotulo="Preço" erro={erros.preco}>
                  {(fid, a) => <EntradaPreco id={fid} valor={p.preco} aoMudar={(v) => mudar('preco', v)} {...a} />}
                </Campo>
                <Campo rotulo="Preço promocional" opcional erro={erros.promo}>
                  {(fid, a) => <EntradaPreco id={fid} valor={p.precoPromocional} aoMudar={(v) => mudar('precoPromocional', v)} placeholder="—" {...a} />}
                </Campo>
              </div>
            )}
          </Cartao>
        </div>

        <div className="adm-form-col">
          <Cartao titulo="Foto">
            <CampoImagem
              rotulo="Foto do produto"
              valor={imagem}
              aoMudar={setImagem}
              opcoes={{ max: 1000, qualidade: 0.82 }}
              dica="Foto horizontal, bem iluminada. Otimizamos o tamanho automaticamente."
            />
          </Cartao>

          <Cartao titulo="Exibição">
            <div className="adm-switches">
              <Interruptor ligado={p.ativo} aoMudar={(v) => mudar('ativo', v)} rotulo="Mostrar no site" descricao="Desligado: o produto fica guardado, mas some do cardápio." />
              <Interruptor ligado={p.disponivel} aoMudar={(v) => mudar('disponivel', v)} rotulo="Disponível para pedido" descricao="Desligado: aparece como “Indisponível hoje”." />
              <Interruptor ligado={p.destaque} aoMudar={(v) => mudar('destaque', v)} rotulo="Destaque" descricao="Ganha um selo de destaque no cardápio." />
            </div>
            {ehPizza && (
              <fieldset className="adm-cores">
                <legend>Cor no “monte sua pizza”</legend>
                <div>
                  {CORES.map((c) => (
                    <label key={c} className={p.cor.toLowerCase() === c.toLowerCase() ? 'on' : ''} style={{ background: c }}>
                      <input type="radio" name="cor" value={c} checked={p.cor.toLowerCase() === c.toLowerCase()} onChange={() => mudar('cor', c)} />
                      <span className="sr-only">{c}</span>
                    </label>
                  ))}
                  <label className="adm-cores__livre" title="Outra cor">
                    <input type="color" value={p.cor} onChange={(e) => mudar('cor', e.target.value)} aria-label="Escolher outra cor" />
                  </label>
                </div>
              </fieldset>
            )}
          </Cartao>
        </div>
      </div>

      <div className="adm-barra-salvar">
        {existente && (
          <Botao variante="texto" className="adm-btn--perigo-texto" icone={<Trash2 size={17} />} onClick={() => void excluir()} carregando={excluindo}>
            Excluir
          </Botao>
        )}
        <span className="adm-barra-salvar__espaco" />
        <Botao variante="claro" onClick={() => navegar('/admin/cardapio')}>
          Cancelar
        </Botao>
        <Botao type="submit" carregando={salvando}>
          {existente ? 'Salvar alterações' : 'Cadastrar produto'}
        </Botao>
      </div>
    </form>
  )
}
