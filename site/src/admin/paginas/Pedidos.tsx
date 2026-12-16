import { useCallback, useEffect, useMemo, useState } from 'react'
import { Info, MessageCircle, RefreshCw } from 'lucide-react'
import { moeda } from '../../lib/format'
import { linkWhatsApp } from '../../lib/whatsapp'
import { supabase } from '../../lib/supabase'
import { useAdmin } from '../dados'
import { link } from '../rota'
import { Botao, CabecalhoPagina, Carregando, Modal, Selo, mensagemErro, useToast } from '../ui'

type Status = 'novo' | 'confirmado' | 'preparo' | 'entrega' | 'concluido' | 'cancelado'

interface Pedido {
  id: string
  numero: number
  criado_em: string
  status: Status
  cliente_nome: string
  cliente_telefone: string
  modo: 'entrega' | 'retirada'
  endereco: { rua?: string; numero?: string; bairro?: string; complemento?: string; referencia?: string }
  pagamento: string
  troco: number | null
  observacao: string
  itens: { titulo: string; detalhes: string[]; qtd: number; total: number }[]
  subtotal: number
  desconto: number
  taxa_entrega: number | null
  total: number
  cupom: string | null
}

const STATUS: { id: Status; nome: string; selo: 'ok' | 'off' | 'alerta' | 'info' | 'promo' }[] = [
  { id: 'novo', nome: 'Novo', selo: 'promo' },
  { id: 'confirmado', nome: 'Confirmado', selo: 'info' },
  { id: 'preparo', nome: 'Em preparo', selo: 'alerta' },
  { id: 'entrega', nome: 'Saiu para entrega', selo: 'alerta' },
  { id: 'concluido', nome: 'Concluído', selo: 'ok' },
  { id: 'cancelado', nome: 'Cancelado', selo: 'off' },
]
const nomeStatus = (s: Status) => STATUS.find((x) => x.id === s)!

const FILTROS: { id: string; nome: string; status: Status[] }[] = [
  { id: 'abertos', nome: 'Em andamento', status: ['novo', 'confirmado', 'preparo', 'entrega'] },
  { id: 'concluidos', nome: 'Concluídos', status: ['concluido'] },
  { id: 'cancelados', nome: 'Cancelados', status: ['cancelado'] },
]

const dataHora = (iso: string) => {
  const d = new Date(iso)
  const hoje = new Date()
  const mesmoDia = d.toDateString() === hoje.toDateString()
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return mesmoDia ? `hoje, ${hora}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${hora}`
}

const numeroCliente = (tel: string) => {
  const d = tel.replace(/\D/g, '')
  return d.length <= 11 ? `55${d}` : d
}

export function PaginaPedidos() {
  const { config } = useAdmin()
  const toast = useToast()
  const [filtro, setFiltro] = useState('abertos')
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<Pedido | null>(null)
  const [mudando, setMudando] = useState<string | null>(null)
  const registrar = config.pedidos.registrar

  const carregar = useCallback(async () => {
    if (!supabase) return
    const desde = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString()
    const { data, error } = await supabase.from('pedidos').select('*').gte('criado_em', desde).order('criado_em', { ascending: false }).limit(300)
    if (error) setErro(mensagemErro(error))
    else {
      setErro(null)
      setPedidos(data as Pedido[])
    }
  }, [])

  // Carrega, escuta novos pedidos em tempo real e recarrega a cada minuto como reserva
  useEffect(() => {
    if (!supabase) return
    void carregar()
    const canal = supabase
      .channel('pedidos-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => void carregar())
      .subscribe()
    const t = window.setInterval(() => void carregar(), 60_000)
    return () => {
      window.clearInterval(t)
      void supabase?.removeChannel(canal)
    }
  }, [carregar])

  const lista = useMemo(() => {
    const st = FILTROS.find((f) => f.id === filtro)!.status
    return (pedidos ?? []).filter((p) => st.includes(p.status))
  }, [pedidos, filtro])

  async function mudarStatus(p: Pedido, status: Status) {
    if (!supabase) return
    setMudando(p.id)
    const anterior = pedidos
    setPedidos((l) => l?.map((x) => (x.id === p.id ? { ...x, status } : x)) ?? null)
    setAberto((a) => (a?.id === p.id ? { ...a, status } : a))
    const { error } = await supabase.from('pedidos').update({ status }).eq('id', p.id)
    setMudando(null)
    if (error) {
      setPedidos(anterior)
      toast(mensagemErro(error), 'erro')
    } else toast(`Pedido #${p.numero}: ${nomeStatus(status).nome.toLowerCase()}`)
  }

  const nomePagamento = (id: string) => config.pagamentos.find((f) => f.id === id)?.nome ?? id

  return (
    <>
      <CabecalhoPagina
        titulo="Pedidos"
        acoes={
          registrar && (
            <Botao variante="claro" icone={<RefreshCw size={17} />} onClick={() => void carregar()}>
              Atualizar
            </Botao>
          )
        }
      />

      <div className="adm-aviso">
        <Info size={20} aria-hidden="true" />
        <div>
          <strong>Como os pedidos chegam</strong>
          <p>
            Quando o cliente toca em “Enviar pedido”, o site grava uma cópia aqui (com os preços conferidos pelo sistema) e abre o WhatsApp com a mensagem pronta. O pedido só é
            combinado de fato quando a mensagem chega no WhatsApp da loja — se o cliente desistir antes de enviar, ele pode aparecer aqui sem ter chegado lá. O site não recebe
            pagamentos.
          </p>
          {!registrar && (
            <p>
              <strong>O registro está desligado</strong>: os pedidos seguem só pelo WhatsApp. Para ligar, vá em <a {...link('/admin/configuracoes')}>Configurações</a>.
            </p>
          )}
        </div>
      </div>

      {registrar && (
        <>
          <div className="adm-abas" role="tablist">
            {FILTROS.map((f) => {
              const n = (pedidos ?? []).filter((p) => f.status.includes(p.status)).length
              return (
                <button key={f.id} role="tab" aria-selected={filtro === f.id} className={filtro === f.id ? 'on' : ''} onClick={() => setFiltro(f.id)}>
                  {f.nome} {pedidos && <span className="adm-abas__n">{n}</span>}
                </button>
              )
            })}
          </div>

          {erro ? (
            <div className="adm-vazio">
              <p>{erro}</p>
              <Botao onClick={() => void carregar()}>Tentar de novo</Botao>
            </div>
          ) : !pedidos ? (
            <Carregando texto="Carregando pedidos…" />
          ) : lista.length === 0 ? (
            <div className="adm-vazio">
              <p>{filtro === 'abertos' ? 'Nenhum pedido em andamento. Os novos aparecem aqui sozinhos.' : 'Nada por aqui nos últimos 30 dias.'}</p>
            </div>
          ) : (
            <ul className="adm-pedidos">
              {lista.map((p) => (
                <li key={p.id} className={`adm-pedido adm-pedido--${p.status}`}>
                  <button className="adm-pedido__resumo" onClick={() => setAberto(p)}>
                    <span className="adm-pedido__num">#{p.numero}</span>
                    <span className="adm-pedido__info">
                      <strong>{p.cliente_nome}</strong>
                      <span>
                        {dataHora(p.criado_em)} · {p.modo === 'entrega' ? `Entrega${p.endereco.bairro ? ` · ${p.endereco.bairro}` : ''}` : 'Retirada'} ·{' '}
                        {p.itens.reduce((s, i) => s + i.qtd, 0)} item(ns)
                      </span>
                    </span>
                    <span className="adm-pedido__valor">
                      <strong>{moeda(p.total)}</strong>
                      <Selo tipo={nomeStatus(p.status).selo}>{nomeStatus(p.status).nome}</Selo>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="adm-dica">Mostrando pedidos dos últimos 30 dias.</p>
        </>
      )}

      <Modal aberto={!!aberto} aoFechar={() => setAberto(null)} titulo={aberto ? `Pedido #${aberto.numero}` : ''}>
        {aberto && (
          <div className="adm-pilha adm-detalhe">
            <p className="adm-detalhe__quando">{new Date(aberto.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>

            <label className="adm-campo">
              <span className="adm-campo__rotulo">Situação</span>
              <select value={aberto.status} disabled={mudando === aberto.id} onChange={(e) => void mudarStatus(aberto, e.target.value as Status)}>
                {STATUS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>

            <section>
              <h3>Cliente</h3>
              <p>
                {aberto.cliente_nome} · {aberto.cliente_telefone}
              </p>
              <a className="adm-btn adm-btn--claro" href={linkWhatsApp(numeroCliente(aberto.cliente_telefone))} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={17} /> Conversar no WhatsApp
              </a>
            </section>

            <section>
              <h3>{aberto.modo === 'entrega' ? 'Entrega' : 'Retirada na loja'}</h3>
              {aberto.modo === 'entrega' && (
                <p>
                  {aberto.endereco.rua}, {aberto.endereco.numero} — {aberto.endereco.bairro}
                  {aberto.endereco.complemento && <>, {aberto.endereco.complemento}</>}
                  {aberto.endereco.referencia && (
                    <>
                      <br />
                      Ref.: {aberto.endereco.referencia}
                    </>
                  )}
                </p>
              )}
            </section>

            <section>
              <h3>Itens</h3>
              <ul className="adm-detalhe__itens">
                {aberto.itens.map((i, k) => (
                  <li key={k}>
                    <span>
                      <strong>
                        {i.qtd}× {i.titulo}
                      </strong>
                      {i.detalhes.map((d, j) => (
                        <small key={j}>{d}</small>
                      ))}
                    </span>
                    <span>{moeda(i.total)}</span>
                  </li>
                ))}
              </ul>
              <dl className="adm-detalhe__totais">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{moeda(aberto.subtotal)}</dd>
                </div>
                {aberto.desconto > 0 && (
                  <div>
                    <dt>Desconto{aberto.cupom ? ` (${aberto.cupom})` : ''}</dt>
                    <dd>− {moeda(aberto.desconto)}</dd>
                  </div>
                )}
                {aberto.modo === 'entrega' && (
                  <div>
                    <dt>Entrega</dt>
                    <dd>{aberto.taxa_entrega === null ? 'a combinar' : moeda(aberto.taxa_entrega)}</dd>
                  </div>
                )}
                <div className="total">
                  <dt>Total</dt>
                  <dd>{moeda(aberto.total)}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>Pagamento</h3>
              <p>
                {nomePagamento(aberto.pagamento)}
                {aberto.troco ? ` · troco para ${moeda(aberto.troco)}` : ''}
              </p>
              {aberto.observacao && (
                <p>
                  <strong>Obs.:</strong> {aberto.observacao}
                </p>
              )}
            </section>
          </div>
        )}
      </Modal>
    </>
  )
}
