import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Borda, Config, Tamanho } from '../../dados/tipos'
import { ErroConflito, useAdmin } from '../dados'
import { Botao, Cartao, EntradaPreco, mensagemErro, useConfirmar, useToast } from '../ui'

const idNovo = (prefixo: string) => `${prefixo}-${crypto.randomUUID().slice(0, 8)}`

/** Edita os tamanhos de pizza, as bordas e a regra de preço de pizzas com mais de um sabor. */
export function TamanhosBordas() {
  const { config, produtos, salvarConfig } = useAdmin()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [c, setC] = useState<Config['cardapio']>(() => structuredClone(config.cardapio))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const alterado = JSON.stringify(c) !== JSON.stringify(config.cardapio)

  const mudarTam = (i: number, campos: Partial<Tamanho>) => setC((x) => ({ ...x, tamanhos: x.tamanhos.map((t, k) => (k === i ? { ...t, ...campos } : t)) }))
  const mudarBorda = (i: number, campos: Partial<Borda>) => setC((x) => ({ ...x, bordas: x.bordas.map((b, k) => (k === i ? { ...b, ...campos } : b)) }))

  async function removerTamanho(i: number) {
    const t = c.tamanhos[i]
    const usados = produtos.filter((p) => p.precos[t.id] !== undefined).length
    const ok = await confirmar({
      titulo: `Remover o tamanho “${t.nome}”?`,
      texto: usados
        ? `${usados} sabor(es) têm preço nesse tamanho. Os preços ficam guardados, mas o tamanho deixa de aparecer no site.`
        : 'O tamanho deixa de aparecer no site.',
      confirmar: 'Remover',
      perigo: true,
    })
    if (ok) setC((x) => ({ ...x, tamanhos: x.tamanhos.filter((_, k) => k !== i) }))
  }

  async function salvar() {
    if (c.tamanhos.some((t) => !t.nome.trim())) return setErro('Todo tamanho precisa de um nome.')
    if (c.bordas.some((b) => !b.nome.trim())) return setErro('Toda borda precisa de um nome.')
    if (!c.tamanhos.length) return setErro('Mantenha pelo menos um tamanho.')
    setErro(null)
    setSalvando(true)
    try {
      await salvarConfig((atual) => ({ ...atual, cardapio: { ...c, tamanhos: c.tamanhos.map((t) => ({ ...t, nome: t.nome.trim() })) } }))
      toast('Tamanhos e bordas salvos')
    } catch (e) {
      toast(e instanceof ErroConflito ? e.message : mensagemErro(e), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="adm-pilha">
      <Cartao titulo="Tamanhos de pizza" descricao="O preço de cada sabor por tamanho é definido no cadastro do sabor.">
        <ul className="adm-lista-edit">
          {c.tamanhos.map((t, i) => (
            <li key={t.id} className="adm-lista-edit__item">
              <label>
                <span>Nome</span>
                <input value={t.nome} maxLength={30} onChange={(e) => mudarTam(i, { nome: e.target.value })} />
              </label>
              <label className="adm-lista-edit__largo">
                <span>Descrição curta</span>
                <input value={t.descricao} maxLength={80} placeholder="Ex.: 8 fatias" onChange={(e) => mudarTam(i, { descricao: e.target.value })} />
              </label>
              <label>
                <span>Até quantos sabores</span>
                <select value={t.maxSabores} onChange={(e) => mudarTam(i, { maxSabores: Number(e.target.value) })}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="adm-icone adm-icone--perigo" onClick={() => void removerTamanho(i)} aria-label={`Remover tamanho ${t.nome}`}>
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
        <Botao
          variante="claro"
          icone={<Plus size={17} />}
          onClick={() => setC((x) => ({ ...x, tamanhos: [...x.tamanhos, { id: idNovo('tam'), nome: '', descricao: '', maxSabores: 2 }] }))}
          disabled={c.tamanhos.length >= 8}
        >
          Adicionar tamanho
        </Botao>
      </Cartao>

      <Cartao titulo="Bordas recheadas" descricao="Deixe o preço em branco nos tamanhos em que a borda não é oferecida.">
        <ul className="adm-lista-edit">
          {c.bordas.map((b, i) =>
            b.id === 'sem' ? (
              <li key={b.id} className="adm-lista-edit__item adm-lista-edit__item--fixo">
                <label className="adm-lista-edit__largo">
                  <span>Opção sem borda (sempre disponível)</span>
                  <input value={b.nome} maxLength={40} onChange={(e) => mudarBorda(i, { nome: e.target.value })} />
                </label>
              </li>
            ) : (
              <li key={b.id} className="adm-lista-edit__item">
                <label>
                  <span>Nome</span>
                  <input value={b.nome} maxLength={40} placeholder="Ex.: Catupiry" onChange={(e) => mudarBorda(i, { nome: e.target.value })} />
                </label>
                {c.tamanhos.map((t) => (
                  <label key={t.id}>
                    <span>{t.nome || 'Tamanho'}</span>
                    <EntradaPreco
                      valor={b.precos[t.id] ?? null}
                      placeholder="—"
                      aoMudar={(v) => {
                        const precos = { ...b.precos }
                        if (v === null) delete precos[t.id]
                        else precos[t.id] = v
                        mudarBorda(i, { precos })
                      }}
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="adm-icone adm-icone--perigo"
                  onClick={() => setC((x) => ({ ...x, bordas: x.bordas.filter((_, k) => k !== i) }))}
                  aria-label={`Remover borda ${b.nome}`}
                >
                  <Trash2 size={17} />
                </button>
              </li>
            ),
          )}
        </ul>
        <Botao
          variante="claro"
          icone={<Plus size={17} />}
          onClick={() => setC((x) => ({ ...x, bordas: [...x.bordas, { id: idNovo('borda'), nome: '', precos: {} }] }))}
          disabled={c.bordas.length >= 12}
        >
          Adicionar borda
        </Botao>
      </Cartao>

      <Cartao titulo="Pizza com mais de um sabor" descricao="Como calcular o preço quando o cliente escolhe sabores diferentes.">
        <div className="adm-opcoes" role="radiogroup" aria-label="Regra de preço">
          <label className={c.regraPreco === 'maior' ? 'on' : ''}>
            <input type="radio" name="regra" checked={c.regraPreco === 'maior'} onChange={() => setC((x) => ({ ...x, regraPreco: 'maior' }))} />
            <strong>Vale o sabor mais caro</strong>
            <span>O mais comum nas pizzarias.</span>
          </label>
          <label className={c.regraPreco === 'media' ? 'on' : ''}>
            <input type="radio" name="regra" checked={c.regraPreco === 'media'} onChange={() => setC((x) => ({ ...x, regraPreco: 'media' }))} />
            <strong>Média dos sabores</strong>
            <span>Soma os preços e divide pelo número de sabores.</span>
          </label>
        </div>
      </Cartao>

      {erro && (
        <p className="adm-campo__erro" role="alert">
          {erro}
        </p>
      )}
      <div className="adm-barra-salvar">
        <span className="adm-barra-salvar__espaco">{alterado ? 'Há alterações não salvas.' : ''}</span>
        <Botao variante="claro" onClick={() => setC(structuredClone(config.cardapio))} disabled={!alterado || salvando}>
          Desfazer
        </Botao>
        <Botao onClick={() => void salvar()} carregando={salvando} disabled={!alterado}>
          Salvar
        </Botao>
      </div>
    </div>
  )
}
