import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Bike, Check, ExternalLink, Pencil, ShoppingBag, Store, Tag, Trash2, X } from 'lucide-react'
import { mascaraTelefone, moeda, parseMoeda, telefoneValido } from '../lib/format'
import { useStatusLoja } from '../lib/hooks'
import { detalhesItem, novoUid, precoUnitario, tituloItem, type ItemCarrinho } from '../lib/pedido'
import { ErroPedido, itensLocais, registrarPedido } from '../lib/registrar'
import { ler, gravar } from '../lib/storage'
import { linkWhatsApp, montarMensagem, type DadosCliente } from '../lib/whatsapp'
import { useCarrinho } from '../store/carrinho'
import { useDados } from '../store/dados'
import { useUi } from '../store/ui'
import { Dialogo } from './Dialogo'
import { IconeWhatsApp } from './Icones'
import { Quantidade } from './Quantidade'

type Etapa = 'itens' | 'dados' | 'revisao' | 'enviado'

const clienteVazio: DadosCliente = {
  nome: '',
  telefone: '',
  modo: 'entrega',
  rua: '',
  numero: '',
  bairro: '',
  complemento: '',
  referencia: '',
  pagamento: '',
  troco: '',
  observacao: '',
}

const etapas: { id: Etapa; nome: string }[] = [
  { id: 'itens', nome: 'Pedido' },
  { id: 'dados', nome: 'Entrega' },
  { id: 'revisao', nome: 'Confirmar' },
]

function useValores(modo: DadosCliente['modo'], bairro: string) {
  const { subtotal, desconto } = useCarrinho()
  const { config } = useDados()
  const lista = config.entrega.taxasPorBairro
  let taxa: number | null = null
  if (modo === 'retirada') taxa = 0
  else if (lista.length) taxa = lista.find((b) => b.bairro.toLowerCase() === bairro.trim().toLowerCase())?.taxa ?? null
  const total = Math.max(0, subtotal - desconto + (taxa ?? 0))
  return { subtotal, desconto, taxa: modo === 'retirada' ? 0 : taxa, total }
}

/* ------------------------------------------------------------------------ */

function LinhaItem({ item, editavel }: { item: ItemCarrinho; editavel: boolean }) {
  const { alterarQtd, remover } = useCarrinho()
  const dados = useDados()
  const titulo = tituloItem(dados, item)
  return (
    <li className="item">
      <div className="item__info">
        <strong>{titulo}</strong>
        {detalhesItem(dados, item).map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="item__lado">
        <span className="item__preco">{moeda(precoUnitario(dados, item) * item.qtd)}</span>
        {editavel ? (
          <div className="item__ctrl">
            <Quantidade compacto min={0} valor={item.qtd} rotulo={titulo} aoMudar={(n) => alterarQtd(item.uid, n)} />
            {item.qtd > 1 && (
              <button className="icone-btn item__lixo" onClick={() => remover(item.uid)} aria-label={`Remover ${titulo}`}>
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ) : (
          <span className="item__qtd">{item.qtd}×</span>
        )}
      </div>
    </li>
  )
}

function Cupom() {
  const { cupom, aplicarCupom, removerCupom } = useCarrinho()
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [verificando, setVerificando] = useState(false)
  if (cupom) {
    return (
      <div className="cupom cupom--ok">
        <Tag size={16} />
        <span>
          <strong>{cupom.codigo}</strong> · {cupom.descricao}
        </span>
        <button className="icone-btn" onClick={removerCupom} aria-label="Remover cupom">
          <X size={16} />
        </button>
      </div>
    )
  }
  return (
    <form
      className="cupom"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!codigo.trim()) return setErro('Digite o código do cupom.')
        setVerificando(true)
        const r = await aplicarCupom(codigo)
        setVerificando(false)
        setErro(r)
        if (!r) setCodigo('')
      }}
    >
      <label className="sr-only" htmlFor="cupom">
        Cupom de desconto
      </label>
      <Tag size={16} aria-hidden="true" />
      <input
        id="cupom"
        value={codigo}
        onChange={(e) => {
          setCodigo(e.target.value.toUpperCase())
          setErro(null)
        }}
        placeholder="Cupom de desconto"
        autoComplete="off"
        aria-invalid={!!erro}
        aria-describedby={erro ? 'cupom-erro' : undefined}
      />
      <button type="submit" disabled={verificando}>
        {verificando ? 'Verificando…' : 'Aplicar'}
      </button>
      {erro && (
        <p id="cupom-erro" className="cupom__erro" role="alert">
          {erro}
        </p>
      )}
    </form>
  )
}

function Totais({ modo, bairro }: { modo: DadosCliente['modo']; bairro: string }) {
  const { cupom } = useCarrinho()
  const v = useValores(modo, bairro)
  return (
    <dl className="totais">
      <div>
        <dt>Subtotal</dt>
        <dd>{moeda(v.subtotal)}</dd>
      </div>
      {v.desconto > 0 && (
        <div className="totais__desconto">
          <dt>Desconto {cupom && `(${cupom.codigo})`}</dt>
          <dd>− {moeda(v.desconto)}</dd>
        </div>
      )}
      <div>
        <dt>{modo === 'retirada' ? 'Retirada' : 'Entrega'}</dt>
        <dd>{modo === 'retirada' ? 'grátis' : v.taxa === null ? <span className="totais__confirmar">a confirmar</span> : moeda(v.taxa)}</dd>
      </div>
      <div className="totais__total">
        <dt>Total</dt>
        <dd>
          {moeda(v.total)}
          {modo === 'entrega' && v.taxa === null && <small> + entrega</small>}
        </dd>
      </div>
    </dl>
  )
}

/* ------------------------------------------------------------------------ */

type Erros = Partial<Record<keyof DadosCliente, string>>

function validar(c: DadosCliente, total: number, pagamentos: string[], bairros: string[]): Erros {
  const e: Erros = {}
  if (c.nome.trim().length < 2) e.nome = 'Informe seu nome.'
  if (!telefoneValido(c.telefone)) e.telefone = 'Informe um telefone com DDD.'
  if (c.modo === 'entrega') {
    if (c.rua.trim().length < 3) e.rua = 'Informe a rua.'
    if (!c.numero.trim()) e.numero = 'Informe o número (ou "s/n").'
    if (!c.bairro.trim()) e.bairro = 'Informe o bairro.'
    else if (bairros.length && !bairros.some((b) => b.toLowerCase() === c.bairro.trim().toLowerCase()))
      e.bairro = 'Escolha um bairro da lista.'
  }
  if (!c.pagamento || !pagamentos.includes(c.pagamento)) e.pagamento = 'Escolha a forma de pagamento.'
  if (c.pagamento === 'dinheiro' && c.troco) {
    const v = parseMoeda(c.troco)
    if (v === null) e.troco = 'Valor inválido.'
    else if (v < total) e.troco = `O troco precisa ser para um valor acima de ${moeda(total)}.`
  }
  return e
}

function Campo({
  id,
  rotulo,
  erro,
  opcional,
  className = '',
  children,
}: {
  id: string
  rotulo: string
  erro?: string
  opcional?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={`campo ${erro ? 'campo--erro' : ''} ${className}`}>
      <label htmlFor={id} className="campo__rotulo">
        {rotulo} {opcional && <small>(opcional)</small>}
      </label>
      {children}
      {erro && (
        <span className="campo__erro" id={`${id}-erro`} role="alert">
          {erro}
        </span>
      )}
    </div>
  )
}

function Formulario({
  cliente,
  setCliente,
  aoContinuar,
}: {
  cliente: DadosCliente
  setCliente: (c: DadosCliente) => void
  aoContinuar: () => void
}) {
  const [erros, setErros] = useState<Erros>({})
  const { config } = useDados()
  const pagamentos = config.pagamentos.filter((p) => p.ativo)
  const v = useValores(cliente.modo, cliente.bairro)
  const set = <K extends keyof DadosCliente>(k: K, valor: DadosCliente[K]) => {
    setCliente({ ...cliente, [k]: valor })
    if (erros[k]) setErros({ ...erros, [k]: undefined })
  }
  const attrs = (k: keyof DadosCliente) => ({
    id: `f-${k}`,
    'aria-invalid': !!erros[k],
    'aria-describedby': erros[k] ? `f-${k}-erro` : undefined,
  })

  function enviar(e: FormEvent) {
    e.preventDefault()
    const er = validar(cliente, v.total, pagamentos.map((p) => p.id), config.entrega.taxasPorBairro.map((b) => b.bairro))
    setErros(er)
    const primeiro = Object.keys(er)[0]
    if (primeiro) {
      document.getElementById(`f-${primeiro}`)?.focus()
      return
    }
    aoContinuar()
  }

  const bairros = config.entrega.taxasPorBairro

  return (
    <form id="form-dados" className="form" onSubmit={enviar} noValidate>
      {config.entrega.permiteRetirada && (
        <div className="modo" role="radiogroup" aria-label="Como você quer receber?">
          {(
            [
              { id: 'entrega', nome: 'Entrega', sub: 'no seu endereço', icone: Bike },
              { id: 'retirada', nome: 'Retirar', sub: 'na pizzaria', icone: Store },
            ] as const
          ).map(({ id, nome, sub, icone: Icone }) => (
            <label key={id} className={cliente.modo === id ? 'on' : ''}>
              <input type="radio" name="modo" checked={cliente.modo === id} onChange={() => set('modo', id)} />
              <Icone size={20} />
              <span>
                <strong>{nome}</strong>
                <small>{sub}</small>
              </span>
            </label>
          ))}
        </div>
      )}

      <fieldset>
        <legend>Seus dados</legend>
        <Campo id="f-nome" rotulo="Nome" erro={erros.nome}>
          <input {...attrs('nome')} autoComplete="name" value={cliente.nome} onChange={(e) => set('nome', e.target.value)} />
        </Campo>
        <Campo id="f-telefone" rotulo="Telefone / WhatsApp" erro={erros.telefone}>
          <input
            {...attrs('telefone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(44) 90000-0000"
            value={cliente.telefone}
            onChange={(e) => set('telefone', mascaraTelefone(e.target.value))}
          />
        </Campo>
      </fieldset>

      {cliente.modo === 'entrega' ? (
        <fieldset>
          <legend>Endereço de entrega</legend>
          <div className="form__linha">
            <Campo id="f-rua" rotulo="Rua" erro={erros.rua} className="form__grow">
              <input {...attrs('rua')} autoComplete="address-line1" value={cliente.rua} onChange={(e) => set('rua', e.target.value)} />
            </Campo>
            <Campo id="f-numero" rotulo="Número" erro={erros.numero} className="form__num">
              <input {...attrs('numero')} inputMode="numeric" value={cliente.numero} onChange={(e) => set('numero', e.target.value)} />
            </Campo>
          </div>
          <Campo id="f-bairro" rotulo="Bairro" erro={erros.bairro}>
            {bairros.length ? (
              <select {...attrs('bairro')} value={cliente.bairro} onChange={(e) => set('bairro', e.target.value)}>
                <option value="">Selecione…</option>
                {bairros.map((b) => (
                  <option key={b.bairro} value={b.bairro}>
                    {b.bairro} — {moeda(b.taxa)}
                  </option>
                ))}
              </select>
            ) : (
              <input {...attrs('bairro')} value={cliente.bairro} onChange={(e) => set('bairro', e.target.value)} />
            )}
          </Campo>
          <Campo id="f-complemento" rotulo="Complemento" opcional>
            <input {...attrs('complemento')} placeholder="Apto, bloco, casa dos fundos…" value={cliente.complemento} onChange={(e) => set('complemento', e.target.value)} />
          </Campo>
          <Campo id="f-referencia" rotulo="Ponto de referência" opcional>
            <input {...attrs('referencia')} value={cliente.referencia} onChange={(e) => set('referencia', e.target.value)} />
          </Campo>
          {!bairros.length && <p className="form__nota">A taxa de entrega é confirmada pelo atendente no WhatsApp, de acordo com o seu bairro.</p>}
        </fieldset>
      ) : (
        <div className="retirada">
          <Store size={20} />
          <div>
            <strong>Retirada na pizzaria</strong>
            <span>
              {config.endereco.logradouro} · {config.endereco.bairro}
            </span>
          </div>
        </div>
      )}

      <fieldset>
        <legend>Pagamento</legend>
        <div className="pagamentos" role="radiogroup" aria-label="Forma de pagamento" id="f-pagamento" tabIndex={-1}>
          {pagamentos.map((p) => (
            <label key={p.id} className={cliente.pagamento === p.id ? 'on' : ''}>
              <input type="radio" name="pagamento" checked={cliente.pagamento === p.id} onChange={() => set('pagamento', p.id)} />
              <strong>{p.nome}</strong>
              <small>{p.detalhe}</small>
            </label>
          ))}
        </div>
        {erros.pagamento && <span className="campo__erro">{erros.pagamento}</span>}
        {cliente.pagamento === 'dinheiro' && (
          <Campo id="f-troco" rotulo="Troco para quanto?" opcional erro={erros.troco}>
            <input
              {...attrs('troco')}
              inputMode="decimal"
              placeholder="Deixe em branco se não precisar"
              value={cliente.troco}
              onChange={(e) => set('troco', e.target.value.replace(/[^\d,.]/g, ''))}
            />
          </Campo>
        )}
      </fieldset>

      <Campo id="f-observacao" rotulo="Observações do pedido" opcional>
        <textarea {...attrs('observacao')} rows={2} maxLength={200} value={cliente.observacao} onChange={(e) => set('observacao', e.target.value)} />
      </Campo>
    </form>
  )
}

/* ------------------------------------------------------------------------ */

function Revisao({ cliente, irPara }: { cliente: DadosCliente; irPara: (e: Etapa) => void }) {
  const { itens } = useCarrinho()
  const { config } = useDados()
  const status = useStatusLoja(config)
  const pg = config.pagamentos.find((p) => p.id === cliente.pagamento)
  return (
    <div className="revisao">
      {!status.aberto && (
        <p className="alerta" role="status">
          <strong>Estamos fechados agora</strong> ({status.detalhe}). Você pode enviar seu pedido — ele será respondido quando abrirmos.
        </p>
      )}
      <section>
        <header>
          <h3>Itens</h3>
          <button className="link" onClick={() => irPara('itens')}>
            <Pencil size={14} /> Editar
          </button>
        </header>
        <ul className="itens">
          {itens.map((i) => (
            <LinhaItem key={i.uid} item={i} editavel={false} />
          ))}
        </ul>
      </section>
      <section>
        <header>
          <h3>{cliente.modo === 'entrega' ? 'Entrega' : 'Retirada'}</h3>
          <button className="link" onClick={() => irPara('dados')}>
            <Pencil size={14} /> Editar
          </button>
        </header>
        <p>
          <strong>{cliente.nome}</strong> · {cliente.telefone}
        </p>
        {cliente.modo === 'entrega' ? (
          <p>
            {cliente.rua}, {cliente.numero}
            {cliente.complemento && ` — ${cliente.complemento}`}
            <br />
            {cliente.bairro}
            {cliente.referencia && ` · ${cliente.referencia}`}
          </p>
        ) : (
          <p>Retirar em {config.endereco.logradouro}</p>
        )}
        <p>
          Pagamento: <strong>{pg?.nome}</strong>
          {cliente.pagamento === 'dinheiro' && (cliente.troco ? ` · troco para R$ ${cliente.troco}` : ' · sem troco')}
        </p>
      </section>
      <Totais modo={cliente.modo} bairro={cliente.bairro} />
    </div>
  )
}

/* ------------------------------------------------------------------------ */

export function Carrinho() {
  const carrinho = useCarrinho()
  const { itens, aberto, fechar, cupom, limpar, subtotal, desconto } = carrinho
  const { abrirMontador } = useUi()
  const dados = useDados()
  const { config } = dados
  const [etapaEscolhida, setEtapa] = useState<Etapa>('itens')
  // Volta ao início se o carrinho esvaziar
  const etapa: Etapa = !itens.length && etapaEscolhida !== 'enviado' ? 'itens' : etapaEscolhida
  const [clienteBruto, setClienteState] = useState<DadosCliente>(() => ({ ...clienteVazio, ...ler<Partial<DadosCliente>>('pdb:cliente', {}), observacao: '', troco: '' }))
  // Garante modo e pagamento válidos com a configuração atual da loja
  const pagamentosAtivos = config.pagamentos.filter((p) => p.ativo)
  const cliente: DadosCliente = {
    ...clienteBruto,
    modo: config.entrega.permiteRetirada ? clienteBruto.modo : 'entrega',
    pagamento: pagamentosAtivos.some((p) => p.id === clienteBruto.pagamento) ? clienteBruto.pagamento : (pagamentosAtivos[0]?.id ?? ''),
  }
  const [enviado, setEnviado] = useState<{ codigo: string; link: string; registrado: boolean } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const corpoRef = useRef<HTMLDivElement>(null)
  const valores = useValores(cliente.modo, cliente.bairro)

  const setCliente = (c: DadosCliente) => {
    setClienteState(c)
    const { observacao: _o, troco: _t, ...persistir } = c
    gravar('pdb:cliente', persistir)
  }

  useEffect(() => {
    corpoRef.current?.scrollTo({ top: 0 })
  }, [etapa])

  function aoFechar() {
    fechar()
    if (etapa === 'enviado' || etapa === 'itens') window.setTimeout(() => setEtapa('itens'), 250)
  }

  const minimo = cliente.modo === 'entrega' ? config.entrega.pedidoMinimo : null
  const abaixoMinimo = minimo !== null && subtotal - desconto < minimo

  async function enviarPedido() {
    setErroEnvio(null)
    setEnviando(true)
    // Abre a aba já no clique (navegadores bloqueiam janelas abertas depois de uma espera)
    const janela = window.open('', '_blank')
    let codigo = novoUid().slice(0, 5).toUpperCase()
    let itensMsg = itensLocais(dados, itens)
    let vals = valores
    let registrado = false
    try {
      const r = await registrarPedido(dados, itens, cliente, cupom?.codigo ?? null)
      if (r) {
        codigo = r.numero
        itensMsg = r.itens
        vals = { subtotal: r.subtotal, desconto: r.desconto, taxa: cliente.modo === 'retirada' ? 0 : r.taxa, total: r.total }
        registrado = true
      }
    } catch (e) {
      if (e instanceof ErroPedido) {
        // Problema no pedido (ex.: item ficou indisponível): o cliente corrige
        janela?.close()
        setErroEnvio(e.message)
        setEnviando(false)
        return
      }
      // Falha de conexão com o banco: o pedido segue normalmente pelo WhatsApp
    }
    const msg = montarMensagem(dados, codigo, itensMsg, cliente, vals, cupom)
    const link = linkWhatsApp(config.contato.whatsapp, msg)
    if (janela) {
      janela.opener = null
      janela.location.href = link
    } else {
      window.location.href = link
    }
    setEnviado({ codigo, link, registrado })
    setEtapa('enviado')
    setEnviando(false)
    limpar()
  }

  const indice = etapas.findIndex((e) => e.id === etapa)

  return (
    <Dialogo aberto={aberto} aoFechar={aoFechar} rotulo="Seu pedido" variante="gaveta" className="dialogo--carrinho">
      <div className="carrinho">
        <header className="carrinho__topo">
          {indice > 0 && etapa !== 'enviado' ? (
            <button className="icone-btn" onClick={() => setEtapa(etapas[indice - 1].id)} aria-label="Voltar">
              <ArrowLeft size={20} />
            </button>
          ) : (
            <span className="carrinho__icone">
              <ShoppingBag size={20} />
            </span>
          )}
          <h2>{etapa === 'enviado' ? 'Pedido enviado' : etapa === 'itens' ? 'Seu pedido' : etapa === 'dados' ? 'Entrega e pagamento' : 'Confirme seu pedido'}</h2>
          <button className="icone-btn" onClick={aoFechar} aria-label="Fechar">
            <X size={22} />
          </button>
        </header>

        {itens.length > 0 && etapa !== 'enviado' && (
          <ol className="progresso" aria-label="Etapas">
            {etapas.map((e, i) => (
              <li key={e.id} className={i < indice ? 'feito' : i === indice ? 'atual' : ''} aria-current={i === indice ? 'step' : undefined}>
                <span>{i < indice ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
                {e.nome}
              </li>
            ))}
          </ol>
        )}

        <div className="carrinho__corpo" ref={corpoRef}>
          {etapa === 'enviado' && enviado ? (
            <div className="sucesso">
              <span className="sucesso__icone">
                <Check size={30} strokeWidth={2.6} />
              </span>
              <h3>Quase lá!</h3>
              <p>
                Abrimos o WhatsApp com o pedido <strong>#{enviado.codigo}</strong> pronto. É só tocar em <strong>enviar</strong> na conversa para a pizzaria receber.
              </p>
              <a className="btn btn--verde" href={enviado.link} target="_blank" rel="noopener noreferrer">
                <IconeWhatsApp size={18} /> Abrir o WhatsApp de novo
              </a>
              <button className="btn btn--claro" onClick={aoFechar}>
                Voltar ao site
              </button>
            </div>
          ) : itens.length === 0 ? (
            <div className="carrinho__vazio">
              <div className="carrinho__vazio-ilustra" aria-hidden="true">
                <ShoppingBag size={34} strokeWidth={1.5} />
              </div>
              <h3>Seu pedido está vazio</h3>
              <p>Escolha um sabor no cardápio ou monte sua pizza com até 3 sabores.</p>
              <button
                className="btn btn--vermelho"
                onClick={() => {
                  fechar()
                  window.setTimeout(() => abrirMontador(), 250)
                }}
              >
                Montar minha pizza
              </button>
              <a className="link" href="#cardapio" onClick={fechar}>
                Ver cardápio
              </a>
            </div>
          ) : etapa === 'itens' ? (
            <>
              <ul className="itens">
                {itens.map((i) => (
                  <LinhaItem key={i.uid} item={i} editavel />
                ))}
              </ul>
              <button
                className="adicionar-mais"
                onClick={() => {
                  fechar()
                  window.setTimeout(() => abrirMontador(), 250)
                }}
              >
                + Adicionar outra pizza
              </button>
              <Cupom />
              <Totais modo={cliente.modo} bairro={cliente.bairro} />
              {abaixoMinimo && (
                <p className="alerta">Pedido mínimo de {moeda(minimo!)} para entrega.</p>
              )}
            </>
          ) : etapa === 'dados' ? (
            <Formulario cliente={cliente} setCliente={setCliente} aoContinuar={() => setEtapa('revisao')} />
          ) : (
            <Revisao cliente={cliente} irPara={setEtapa} />
          )}
        </div>

        {itens.length > 0 && etapa !== 'enviado' && (
          <footer className="carrinho__rodape">
            {etapa === 'itens' && (
              <button className="btn btn--vermelho btn--bloco" disabled={abaixoMinimo} onClick={() => setEtapa('dados')}>
                Continuar <span className="carrinho__valor">{moeda(valores.total)}</span>
              </button>
            )}
            {etapa === 'dados' && (
              <button className="btn btn--vermelho btn--bloco" type="submit" form="form-dados">
                Revisar pedido
              </button>
            )}
            {etapa === 'revisao' && (
              <>
                {erroEnvio && (
                  <p className="carrinho__erro" role="alert">
                    {erroEnvio}
                  </p>
                )}
                <button className="btn btn--verde btn--bloco" onClick={enviarPedido} disabled={enviando}>
                  <IconeWhatsApp size={20} /> {enviando ? 'Enviando…' : 'Enviar pedido pelo WhatsApp'}
                </button>
                <p className="carrinho__nota">
                  <ExternalLink size={12} /> Você confirma o envio na conversa do WhatsApp.
                </p>
              </>
            )}
          </footer>
        )}
      </div>
    </Dialogo>
  )
}
