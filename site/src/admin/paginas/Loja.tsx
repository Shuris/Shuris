import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Config, Turno } from '../../dados/tipos'
import { mascaraTelefone } from '../../lib/format'
import { BarraSalvar, ErroValidacao, useRascunhoConfig } from '../rascunho'
import { CabecalhoPagina, Campo, Cartao, EntradaPreco, Interruptor } from '../ui'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0]
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

type Erros = Record<string, string>

function validar(c: Config): Erros {
  const e: Erros = {}
  const zap = c.contato.whatsapp.replace(/\D/g, '')
  if (zap.length < 12 || zap.length > 13) e.whatsapp = 'Use o número completo com DDI e DDD, ex.: 55 44 99999-9999.'
  if (c.contato.facebook && !/^https:\/\//.test(c.contato.facebook)) e.facebook = 'Cole o link completo, começando com https://'
  if (c.endereco.mapsUrl && !/^https:\/\//.test(c.endereco.mapsUrl)) e.mapsUrl = 'Cole o link completo, começando com https://'
  for (const d of Object.keys(c.horarios))
    if (c.horarios[d].some((t) => !HORA.test(t.abre) || !HORA.test(t.fecha) || t.abre === t.fecha)) e[`h${d}`] = 'Confira os horários deste dia.'
  if (c.entrega.taxasPorBairro.some((t) => !t.bairro.trim())) e.taxas = 'Há uma linha de bairro sem nome.'
  const nomes = c.entrega.taxasPorBairro.map((t) => t.bairro.trim().toLowerCase())
  if (new Set(nomes).size !== nomes.length) e.taxas = 'Há bairros repetidos na lista.'
  if (!c.pagamentos.some((p) => p.ativo)) e.pagamentos = 'Deixe pelo menos uma forma de pagamento ligada.'
  return e
}

export function PaginaLoja() {
  const { rascunho: c, setRascunho, alterado, salvando, salvar, desfazer } = useRascunhoConfig()
  const [erros, setErros] = useState<Erros>({})

  const set = <K extends keyof Config>(k: K, campos: Partial<Config[K]>) => setRascunho((x) => ({ ...x, [k]: { ...(x[k] as object), ...campos } }))
  const setTurnos = (d: string, turnos: Turno[]) => setRascunho((x) => ({ ...x, horarios: { ...x.horarios, [d]: turnos } }))
  const taxas = c.entrega.taxasPorBairro
  const setTaxas = (t: typeof taxas) => set('entrega', { taxasPorBairro: t })

  async function aoSalvar() {
    await salvar((r) => {
      const e = validar(r)
      setErros(e)
      if (Object.keys(e).length) throw new ErroValidacao('Confira os campos destacados.')
      return {
        ...r,
        contato: { ...r.contato, whatsapp: r.contato.whatsapp.replace(/\D/g, ''), instagram: r.contato.instagram.replace(/^@/, '').trim() },
        entrega: { ...r.entrega, taxasPorBairro: r.entrega.taxasPorBairro.map((t) => ({ ...t, bairro: t.bairro.trim() })) },
      }
    })
  }

  return (
    <>
      <CabecalhoPagina titulo="Informações da loja" descricao="Contato, endereço, horários, entrega e pagamento. O carrinho e a mensagem do WhatsApp usam estas informações." />

      <div className="adm-form-grade">
        <div className="adm-form-col">
          <Cartao titulo="Contato">
            <div className="adm-linha-2">
              <Campo rotulo="WhatsApp que recebe os pedidos" erro={erros.whatsapp} dica="Com 55 e DDD. Ex.: 5544998483931">
                {(id, a) => <input id={id} inputMode="tel" value={c.contato.whatsapp} maxLength={20} onChange={(e) => set('contato', { whatsapp: e.target.value.replace(/[^\d ]/g, '') })} {...a} />}
              </Campo>
              <Campo rotulo="Telefone exibido no site">
                {(id, a) => <input id={id} inputMode="tel" value={c.contato.telefoneExibicao} maxLength={30} onChange={(e) => set('contato', { telefoneExibicao: mascaraTelefone(e.target.value) })} {...a} />}
              </Campo>
            </div>
            <div className="adm-linha-2">
              <Campo rotulo="Instagram" opcional dica="Só o nome de usuário, sem @">
                {(id, a) => <input id={id} value={c.contato.instagram} maxLength={40} onChange={(e) => set('contato', { instagram: e.target.value.replace(/[@\s]/g, '') })} {...a} />}
              </Campo>
              <Campo rotulo="Facebook" opcional erro={erros.facebook}>
                {(id, a) => <input id={id} type="url" value={c.contato.facebook} maxLength={200} placeholder="https://facebook.com/…" onChange={(e) => set('contato', { facebook: e.target.value.trim() })} {...a} />}
              </Campo>
            </div>
          </Cartao>

          <Cartao titulo="Endereço">
            <Campo rotulo="Rua, número e complemento">
              {(id, a) => <input id={id} value={c.endereco.logradouro} maxLength={140} onChange={(e) => set('endereco', { logradouro: e.target.value })} {...a} />}
            </Campo>
            <div className="adm-linha-3">
              <Campo rotulo="Bairro">
                {(id, a) => <input id={id} value={c.endereco.bairro} maxLength={60} onChange={(e) => set('endereco', { bairro: e.target.value })} {...a} />}
              </Campo>
              <Campo rotulo="Cidade">
                {(id, a) => <input id={id} value={c.endereco.cidade} maxLength={60} onChange={(e) => set('endereco', { cidade: e.target.value })} {...a} />}
              </Campo>
              <Campo rotulo="UF">
                {(id, a) => <input id={id} value={c.endereco.uf} maxLength={2} onChange={(e) => set('endereco', { uf: e.target.value.toUpperCase() })} {...a} />}
              </Campo>
            </div>
            <div className="adm-linha-2">
              <Campo rotulo="CEP">
                {(id, a) => <input id={id} inputMode="numeric" value={c.endereco.cep} maxLength={10} onChange={(e) => set('endereco', { cep: e.target.value })} {...a} />}
              </Campo>
              <Campo rotulo="Link do Google Maps" opcional erro={erros.mapsUrl} dica="No Maps: Compartilhar → Copiar link">
                {(id, a) => <input id={id} type="url" value={c.endereco.mapsUrl} maxLength={600} onChange={(e) => set('endereco', { mapsUrl: e.target.value.trim() })} {...a} />}
              </Campo>
            </div>
          </Cartao>

          <Cartao titulo="Horário de funcionamento" descricao="Se fechar depois da meia-noite, é só colocar o horário (ex.: abre 18:00, fecha 01:00).">
            <ul className="adm-horarios">
              {ORDEM_DIAS.map((n) => {
                const d = String(n)
                const turnos = c.horarios[d] ?? []
                const aberto = turnos.length > 0
                return (
                  <li key={d} className={erros[`h${d}`] ? 'erro' : ''}>
                    <Interruptor
                      ligado={aberto}
                      rotulo={DIAS[n]}
                      descricao={aberto ? undefined : 'Fechado'}
                      aoMudar={(v) => setTurnos(d, v ? [{ abre: '18:00', fecha: '23:00' }] : [])}
                    />
                    {aberto && (
                      <div className="adm-horarios__turnos">
                        {turnos.map((t, i) => (
                          <div key={i} className="adm-horarios__turno">
                            <label>
                              <span className="sr-only">
                                {DIAS[n]}, abre às
                              </span>
                              <input type="time" value={t.abre} onChange={(e) => setTurnos(d, turnos.map((x, k) => (k === i ? { ...x, abre: e.target.value } : x)))} />
                            </label>
                            <span aria-hidden="true">às</span>
                            <label>
                              <span className="sr-only">
                                {DIAS[n]}, fecha às
                              </span>
                              <input type="time" value={t.fecha} onChange={(e) => setTurnos(d, turnos.map((x, k) => (k === i ? { ...x, fecha: e.target.value } : x)))} />
                            </label>
                            {turnos.length > 1 && (
                              <button type="button" className="adm-icone adm-icone--perigo" onClick={() => setTurnos(d, turnos.filter((_, k) => k !== i))} aria-label={`Remover horário de ${DIAS[n]}`}>
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        ))}
                        {turnos.length < 3 && (
                          <button type="button" className="adm-link" onClick={() => setTurnos(d, [...turnos, { abre: '11:00', fecha: '14:00' }])}>
                            + outro horário
                          </button>
                        )}
                      </div>
                    )}
                    {erros[`h${d}`] && <span className="adm-campo__erro">{erros[`h${d}`]}</span>}
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              className="adm-link"
              onClick={() => {
                const seg = c.horarios['1'] ?? []
                const h = { ...c.horarios }
                for (const d of ['2', '3', '4']) h[d] = structuredClone(seg)
                setRascunho((x) => ({ ...x, horarios: h }))
              }}
            >
              Copiar o horário de segunda para terça a quinta
            </button>
          </Cartao>
        </div>

        <div className="adm-form-col">
          <Cartao titulo="Entrega">
            <Interruptor ligado={c.entrega.permiteRetirada} aoMudar={(v) => set('entrega', { permiteRetirada: v })} rotulo="Cliente pode retirar na loja" />
            <div className="adm-linha-2">
              <Campo rotulo="Pedido mínimo" opcional dica="Para entrega. Em branco: sem mínimo">
                {(id, a) => <EntradaPreco id={id} valor={c.entrega.pedidoMinimo} aoMudar={(v) => set('entrega', { pedidoMinimo: v })} placeholder="—" {...a} />}
              </Campo>
              <Campo rotulo="Tempo estimado" opcional dica="Ex.: 40–60 min">
                {(id, a) => <input id={id} value={c.entrega.tempoEstimado} maxLength={30} onChange={(e) => set('entrega', { tempoEstimado: e.target.value })} {...a} />}
              </Campo>
            </div>

            <div className="adm-sub">
              <h3>Taxa por bairro</h3>
              <p className="adm-dica">
                {taxas.length
                  ? 'O cliente só consegue pedir entrega para os bairros desta lista. Taxa R$ 0,00 = entrega grátis.'
                  : 'Lista vazia: o cliente digita qualquer bairro e a taxa aparece como “a combinar” no WhatsApp.'}
              </p>
              {taxas.length > 0 && (
                <ul className="adm-taxas">
                  {taxas.map((t, i) => (
                    <li key={i}>
                      <label>
                        <span className="sr-only">Bairro</span>
                        <input value={t.bairro} placeholder="Nome do bairro" maxLength={60} onChange={(e) => setTaxas(taxas.map((x, k) => (k === i ? { ...x, bairro: e.target.value } : x)))} />
                      </label>
                      <EntradaPreco aria-label={`Taxa ${t.bairro}`} valor={t.taxa} aoMudar={(v) => setTaxas(taxas.map((x, k) => (k === i ? { ...x, taxa: v ?? 0 } : x)))} />
                      <button type="button" className="adm-icone adm-icone--perigo" onClick={() => setTaxas(taxas.filter((_, k) => k !== i))} aria-label={`Remover ${t.bairro || 'bairro'}`}>
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {erros.taxas && <p className="adm-campo__erro">{erros.taxas}</p>}
              <button type="button" className="adm-btn adm-btn--claro" onClick={() => setTaxas([...taxas, { bairro: '', taxa: 0 }])} disabled={taxas.length >= 200}>
                <Plus size={16} /> Adicionar bairro
              </button>
            </div>
          </Cartao>

          <Cartao titulo="Formas de pagamento" descricao="Pagamento é feito na entrega ou retirada. O site não cobra nada on-line.">
            <ul className="adm-pagamentos">
              {c.pagamentos.map((p, i) => (
                <li key={p.id}>
                  <Interruptor
                    ligado={p.ativo}
                    rotulo={p.nome}
                    aoMudar={(v) => setRascunho((x) => ({ ...x, pagamentos: x.pagamentos.map((y, k) => (k === i ? { ...y, ativo: v } : y)) }))}
                  />
                  {p.ativo && (
                    <label className="adm-pagamentos__detalhe">
                      <span className="sr-only">Observação sobre {p.nome}</span>
                      <input
                        value={p.detalhe}
                        maxLength={80}
                        placeholder="Observação opcional (ex.: chave Pix enviada no WhatsApp)"
                        onChange={(e) => setRascunho((x) => ({ ...x, pagamentos: x.pagamentos.map((y, k) => (k === i ? { ...y, detalhe: e.target.value } : y)) }))}
                      />
                    </label>
                  )}
                </li>
              ))}
            </ul>
            {erros.pagamentos && <p className="adm-campo__erro">{erros.pagamentos}</p>}
          </Cartao>
        </div>
      </div>

      <BarraSalvar
        alterado={alterado}
        salvando={salvando}
        aoSalvar={() => void aoSalvar()}
        aoDesfazer={() => {
          desfazer()
          setErros({})
        }}
      />
    </>
  )
}
