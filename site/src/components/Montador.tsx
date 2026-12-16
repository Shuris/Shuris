import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { bordas, categorias, regraPrecoSabores, sabores, tamanhos } from '../data/cardapio'
import { moeda } from '../lib/format'
import { buscarSabor, precoPizza, precoSabor } from '../lib/pedido'
import { useCarrinho } from '../store/carrinho'
import { useUi } from '../store/ui'
import { Diagrama } from './Diagrama'
import { Dialogo } from './Dialogo'
import { Quantidade } from './Quantidade'

const ordinal = ['1ª', '2ª', '3ª', '4ª']

function Conteudo({ saborInicial, tamanhoInicial }: { saborInicial?: string; tamanhoInicial?: string }) {
  const { fecharMontador } = useUi()
  const { adicionar, abrir } = useCarrinho()

  const [tamanhoId, setTamanhoId] = useState(tamanhoInicial ?? (tamanhos[1] ?? tamanhos[0]).id)
  const tamanho = tamanhos.find((t) => t.id === tamanhoId)!
  const [partes, setPartes] = useState(1)
  const [escolhidos, setEscolhidos] = useState<(string | undefined)[]>(saborInicial ? [saborInicial] : [])
  const [slotAtivo, setSlotAtivo] = useState(0)
  const [bordaId, setBordaId] = useState(bordas[0].id)
  const [observacao, setObservacao] = useState('')
  const [qtd, setQtd] = useState(1)
  const [tentou, setTentou] = useState(false)

  const lista = escolhidos.slice(0, partes)
  const completos = lista.filter(Boolean) as string[]
  const faltam = partes - completos.length
  const preco = precoPizza(tamanhoId, completos, bordaId)

  function mudarTamanho(id: string) {
    setTamanhoId(id)
    const max = tamanhos.find((t) => t.id === id)!.maxSabores
    if (partes > max) mudarPartes(max)
  }

  function mudarPartes(n: number) {
    setPartes(n)
    const vazio = Array.from({ length: n }, (_, i) => i).find((i) => !escolhidos[i])
    setSlotAtivo(vazio ?? n - 1)
  }

  function escolher(id: string) {
    const novo = [...escolhidos]
    // Em pizza de 1 sabor, trocar substitui
    const alvo = partes === 1 ? 0 : Math.min(slotAtivo, partes - 1)
    novo[alvo] = id
    setEscolhidos(novo)
    // avança para a próxima parte vazia
    for (let k = 1; k <= partes; k++) {
      const j = (alvo + k) % partes
      if (!novo[j]) {
        setSlotAtivo(j)
        return
      }
    }
  }

  function limparParte(i: number) {
    const novo = [...escolhidos]
    novo[i] = undefined
    setEscolhidos(novo)
    setSlotAtivo(i)
  }

  function confirmar() {
    if (faltam > 0) {
      setTentou(true)
      document.getElementById('montador-sabores')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    adicionar({ tipo: 'pizza', tamanhoId, saboresIds: completos, bordaId, observacao: observacao.trim() }, qtd)
    fecharMontador()
    window.setTimeout(abrir, 260)
  }

  return (
    <div className="montador">
      <header className="montador__topo">
        <div>
          <p className="montador__script">monte a sua</p>
          <h2>Pizza {tamanho.nome}</h2>
        </div>
        <button className="icone-btn" onClick={fecharMontador} aria-label="Fechar">
          <X size={22} />
        </button>
      </header>

      <div className="montador__corpo">
        <aside className="montador__visual">
          <Diagrama saboresIds={lista as string[]} slots={partes} slotAtivo={faltam ? slotAtivo : undefined} aoClicarSlot={(i) => setSlotAtivo(i)} />
          <ol className="montador__partes">
            {Array.from({ length: partes }, (_, i) => {
              const s = lista[i] ? buscarSabor(lista[i]!) : undefined
              return (
                <li key={i} className={`${slotAtivo === i && faltam ? 'ativo' : ''} ${s ? 'cheio' : ''}`}>
                  <button type="button" className="montador__parte" onClick={() => setSlotAtivo(i)}>
                    <span className="montador__bolinha" style={{ background: s?.cor }} />
                    <span>
                      <small>{partes === 1 ? 'Sabor' : `${ordinal[i]} parte`}</small>
                      {s ? s.nome : 'Escolha um sabor'}
                    </span>
                  </button>
                  {s && (
                    <button type="button" className="montador__limpar" onClick={() => limparParte(i)} aria-label={`Remover ${s.nome}`}>
                      <X size={14} />
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        </aside>

        <div className="montador__passos">
          <fieldset className="passo">
            <legend>
              <span className="passo__n">1</span> Tamanho
            </legend>
            <div className="opcoes opcoes--tamanho">
              {tamanhos.map((t) => (
                <label key={t.id} className={`opcao ${t.id === tamanhoId ? 'opcao--on' : ''}`}>
                  <input type="radio" name="tamanho" value={t.id} checked={t.id === tamanhoId} onChange={() => mudarTamanho(t.id)} />
                  <strong>{t.nome}</strong>
                  <span>{t.descricao}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="passo">
            <legend>
              <span className="passo__n">2</span> Quantos sabores?
            </legend>
            <div className="segmentado" role="radiogroup">
              {Array.from({ length: tamanho.maxSabores }, (_, i) => i + 1).map((n) => (
                <label key={n} className={partes === n ? 'on' : ''}>
                  <input type="radio" name="partes" checked={partes === n} onChange={() => mudarPartes(n)} />
                  {n === 1 ? 'Inteira' : `${n} sabores`}
                </label>
              ))}
            </div>
            {partes > 1 && (
              <p className="passo__nota">
                {regraPrecoSabores === 'maior'
                  ? 'Em pizzas com mais de um sabor, vale o preço do sabor mais caro.'
                  : 'Em pizzas com mais de um sabor, o preço é a média dos sabores.'}
              </p>
            )}
          </fieldset>

          <fieldset className="passo" id="montador-sabores">
            <legend>
              <span className="passo__n">3</span>
              {partes === 1 ? 'Sabor' : `Sabor da ${ordinal[Math.min(slotAtivo, partes - 1)]} parte`}
            </legend>
            {tentou && faltam > 0 && (
              <p className="passo__erro" role="alert">
                Falta escolher {faltam} {faltam === 1 ? 'sabor' : 'sabores'}.
              </p>
            )}
            {categorias
              .filter((c) => c.id !== 'bebidas')
              .map((c) => (
                <div key={c.id} className="sabores-grupo">
                  <h4>{c.nome}</h4>
                  <ul className="sabores-lista">
                    {sabores
                      .filter((s) => s.categoria === c.id)
                      .map((s) => {
                        const naParte = lista.findIndex((x) => x === s.id)
                        return (
                          <li key={s.id}>
                            <button
                              type="button"
                              className={`sabor-opcao ${naParte >= 0 ? 'on' : ''}`}
                              onClick={() => escolher(s.id)}
                              aria-pressed={naParte >= 0}
                            >
                              <span className="montador__bolinha" style={{ background: s.cor }} />
                              <span className="sabor-opcao__txt">
                                <strong>{s.nome}</strong>
                                <small>{s.descricao}</small>
                              </span>
                              <span className="sabor-opcao__preco">{moeda(precoSabor(s.id, tamanhoId))}</span>
                              {naParte >= 0 && <Check size={18} className="sabor-opcao__ok" />}
                            </button>
                          </li>
                        )
                      })}
                  </ul>
                </div>
              ))}
          </fieldset>

          <fieldset className="passo">
            <legend>
              <span className="passo__n">4</span> Borda
            </legend>
            <div className="opcoes">
              {bordas.map((b) => (
                <label key={b.id} className={`opcao opcao--linha ${b.id === bordaId ? 'opcao--on' : ''}`}>
                  <input type="radio" name="borda" value={b.id} checked={b.id === bordaId} onChange={() => setBordaId(b.id)} />
                  <strong>{b.nome}</strong>
                  <span>{b.precos[tamanhoId] ? `+ ${moeda(b.precos[tamanhoId])}` : 'incluso'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="passo">
            <label className="campo">
              <span className="campo__rotulo">
                Alguma observação? <small>(opcional)</small>
              </span>
              <textarea
                rows={2}
                maxLength={140}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: sem cebola, bem assada…"
              />
              <small className="campo__contador">{observacao.length}/140</small>
            </label>
          </div>
        </div>
      </div>

      <footer className="montador__rodape">
        <Quantidade valor={qtd} aoMudar={setQtd} rotulo="pizza" />
        <button className="btn btn--vermelho montador__add" onClick={confirmar} aria-disabled={faltam > 0}>
          {faltam > 0 ? (
            <span>
              Escolha {faltam === 1 ? 'mais 1 sabor' : `mais ${faltam} sabores`}
            </span>
          ) : (
            <>
              <span>Adicionar</span>
              <span className="montador__preco">{moeda(preco * qtd)}</span>
            </>
          )}
        </button>
      </footer>
    </div>
  )
}

export function Montador() {
  const { montador, fecharMontador } = useUi()
  return (
    <Dialogo aberto={montador.aberto} aoFechar={fecharMontador} rotulo="Monte sua pizza" className="dialogo--montador">
      <Conteudo key={montador.versao} saborInicial={montador.saborId} tamanhoInicial={montador.tamanhoId} />
    </Dialogo>
  )
}
