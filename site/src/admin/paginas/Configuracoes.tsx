import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { LogOut, Pencil, Plus, Trash2 } from 'lucide-react'
import { moeda } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth'
import { ErroConflito, useAdmin } from '../dados'
import { NovaSenha } from './Acesso'
import { Botao, CabecalhoPagina, Campo, Carregando, Cartao, EntradaPreco, Interruptor, Modal, Selo, mensagemErro, useConfirmar, useToast } from '../ui'

interface CupomBanco {
  id?: string
  codigo: string
  tipo: 'percentual' | 'valor'
  valor: number | null
  descricao: string
  minimo: number | null
  ativo: boolean
}

function Cupons() {
  const toast = useToast()
  const confirmar = useConfirmar()
  const [lista, setLista] = useState<CupomBanco[] | null>(null)
  const [erroLista, setErroLista] = useState<string | null>(null)
  const [editando, setEditando] = useState<CupomBanco | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase!.from('cupons').select('id, codigo, tipo, valor, descricao, minimo, ativo').order('codigo')
    if (error) setErroLista(mensagemErro(error))
    else {
      setErroLista(null)
      setLista(data as CupomBanco[])
    }
  }, [])
  useEffect(() => {
    void carregar()
  }, [carregar])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    const c = { ...editando, codigo: editando.codigo.trim().toUpperCase() }
    const er: Record<string, string> = {}
    if (!/^[A-Z0-9_-]{3,20}$/.test(c.codigo)) er.codigo = 'Use de 3 a 20 letras ou números, sem espaço.'
    else if (lista?.some((x) => x.codigo === c.codigo && x.id !== c.id)) er.codigo = 'Já existe um cupom com esse código.'
    if (!c.valor || c.valor <= 0) er.valor = 'Informe o desconto.'
    else if (c.tipo === 'percentual' && c.valor > 100) er.valor = 'O máximo é 100%.'
    setErros(er)
    if (Object.keys(er).length) return
    setSalvando(true)
    const linha = { codigo: c.codigo, tipo: c.tipo, valor: c.valor, descricao: c.descricao.trim(), minimo: c.minimo, ativo: c.ativo }
    const { error } = c.id ? await supabase!.from('cupons').update(linha).eq('id', c.id) : await supabase!.from('cupons').insert(linha)
    setSalvando(false)
    if (error) return toast(error.code === '23505' ? 'Já existe um cupom com esse código.' : mensagemErro(error), 'erro')
    toast(c.id ? 'Cupom atualizado' : 'Cupom criado')
    setEditando(null)
    void carregar()
  }

  async function alternar(c: CupomBanco, ativo: boolean) {
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, ativo } : x)) ?? null)
    const { error } = await supabase!.from('cupons').update({ ativo }).eq('id', c.id!)
    if (error) {
      toast(mensagemErro(error), 'erro')
      void carregar()
    } else toast(ativo ? `Cupom ${c.codigo} ligado` : `Cupom ${c.codigo} desligado`)
  }

  async function excluir(c: CupomBanco) {
    const ok = await confirmar({ titulo: `Excluir o cupom ${c.codigo}?`, texto: 'Quem tentar usar esse código verá “cupom inválido”.', confirmar: 'Excluir', perigo: true })
    if (!ok) return
    const { error } = await supabase!.from('cupons').delete().eq('id', c.id!)
    if (error) return toast(mensagemErro(error), 'erro')
    toast('Cupom excluído')
    void carregar()
  }

  const descreve = (c: CupomBanco) =>
    `${c.tipo === 'percentual' ? `${c.valor}% de desconto` : `${moeda(c.valor ?? 0)} de desconto`}${c.minimo ? ` · pedidos a partir de ${moeda(c.minimo)}` : ''}`

  return (
    <Cartao titulo="Cupons de desconto" descricao="O cliente digita o código no carrinho. O desconto é conferido pelo sistema ao enviar o pedido.">
      {erroLista ? (
        <p className="adm-campo__erro">{erroLista}</p>
      ) : !lista ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <p className="adm-dica">Nenhum cupom cadastrado.</p>
      ) : (
        <ul className="adm-cupons">
          {lista.map((c) => (
            <li key={c.id} className={c.ativo ? '' : 'off'}>
              <span className="adm-cupons__info">
                <strong className="adm-cupons__codigo">{c.codigo}</strong>
                <span>{descreve(c)}</span>
                {!c.ativo && <Selo tipo="off">Desligado</Selo>}
              </span>
              <Interruptor compacto ligado={c.ativo} rotulo={`Cupom ${c.codigo} ativo`} aoMudar={(v) => void alternar(c, v)} />
              <button className="adm-icone" onClick={() => (setErros({}), setEditando({ ...c }))} aria-label={`Editar cupom ${c.codigo}`}>
                <Pencil size={17} />
              </button>
              <button className="adm-icone adm-icone--perigo" onClick={() => void excluir(c)} aria-label={`Excluir cupom ${c.codigo}`}>
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Botao variante="claro" icone={<Plus size={17} />} onClick={() => (setErros({}), setEditando({ codigo: '', tipo: 'percentual', valor: null, descricao: '', minimo: null, ativo: true }))}>
        Novo cupom
      </Botao>

      <Modal aberto={!!editando} aoFechar={() => setEditando(null)} titulo={editando?.id ? 'Editar cupom' : 'Novo cupom'}>
        {editando && (
          <form onSubmit={salvar} noValidate className="adm-pilha">
            <Campo rotulo="Código" erro={erros.codigo} dica="O que o cliente digita. Ex.: BEMVINDO10">
              {(id, a) => (
                <input
                  id={id}
                  value={editando.codigo}
                  maxLength={20}
                  autoCapitalize="characters"
                  autoFocus
                  onChange={(e) => setEditando({ ...editando, codigo: e.target.value.toUpperCase().replace(/\s/g, '') })}
                  {...a}
                />
              )}
            </Campo>
            <fieldset className="adm-opcoes adm-opcoes--linha">
              <legend>Tipo de desconto</legend>
              <label className={editando.tipo === 'percentual' ? 'on' : ''}>
                <input type="radio" name="tipo-cupom" checked={editando.tipo === 'percentual'} onChange={() => setEditando({ ...editando, tipo: 'percentual' })} />
                <strong>Porcentagem (%)</strong>
              </label>
              <label className={editando.tipo === 'valor' ? 'on' : ''}>
                <input type="radio" name="tipo-cupom" checked={editando.tipo === 'valor'} onChange={() => setEditando({ ...editando, tipo: 'valor' })} />
                <strong>Valor fixo (R$)</strong>
              </label>
            </fieldset>
            <div className="adm-linha-2">
              <Campo rotulo={editando.tipo === 'percentual' ? 'Desconto (%)' : 'Desconto (R$)'} erro={erros.valor}>
                {(id, a) =>
                  editando.tipo === 'percentual' ? (
                    <input
                      id={id}
                      inputMode="numeric"
                      value={editando.valor ?? ''}
                      onChange={(e) => {
                        const n = Number(e.target.value.replace(/\D/g, '').slice(0, 3))
                        setEditando({ ...editando, valor: n || null })
                      }}
                      {...a}
                    />
                  ) : (
                    <EntradaPreco id={id} valor={editando.valor} aoMudar={(v) => setEditando({ ...editando, valor: v })} {...a} />
                  )
                }
              </Campo>
              <Campo rotulo="Pedido mínimo" opcional>
                {(id, a) => <EntradaPreco id={id} valor={editando.minimo} aoMudar={(v) => setEditando({ ...editando, minimo: v })} placeholder="—" {...a} />}
              </Campo>
            </div>
            <Campo rotulo="Descrição" opcional dica="Aparece para o cliente quando o cupom é aplicado.">
              {(id, a) => <input id={id} value={editando.descricao} maxLength={120} placeholder="Ex.: 10% de desconto" onChange={(e) => setEditando({ ...editando, descricao: e.target.value })} {...a} />}
            </Campo>
            <Interruptor ligado={editando.ativo} aoMudar={(v) => setEditando({ ...editando, ativo: v })} rotulo="Cupom ativo" />
            <div className="adm-modal__rodape">
              <Botao variante="claro" onClick={() => setEditando(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" carregando={salvando}>
                Salvar cupom
              </Botao>
            </div>
          </form>
        )}
      </Modal>
    </Cartao>
  )
}

export function PaginaConfiguracoes() {
  const { sessao, sair } = useAuth()
  const { config, salvarConfig } = useAdmin()
  const toast = useToast()
  const confirmar = useConfirmar()
  const [trocandoSenha, setTrocandoSenha] = useState(false)
  const [salvandoReg, setSalvandoReg] = useState(false)

  async function alternarRegistro(v: boolean) {
    setSalvandoReg(true)
    try {
      await salvarConfig((c) => ({ ...c, pedidos: { ...c.pedidos, registrar: v } }))
      toast(v ? 'Pedidos voltarão a ser registrados no painel' : 'Pedidos seguirão só pelo WhatsApp')
    } catch (e) {
      toast(e instanceof ErroConflito ? e.message : mensagemErro(e), 'erro')
    } finally {
      setSalvandoReg(false)
    }
  }

  async function sairDeTudo() {
    const ok = await confirmar({
      titulo: 'Sair de todos os aparelhos?',
      texto: 'Use se perdeu o celular ou entrou em um computador de outra pessoa. Será preciso entrar de novo em todos os aparelhos, inclusive neste.',
      confirmar: 'Sair de todos',
      perigo: true,
    })
    if (!ok) return
    await supabase!.auth.signOut({ scope: 'global' })
    await sair()
  }

  return (
    <>
      <CabecalhoPagina titulo="Configurações" />
      <div className="adm-form-grade">
        <div className="adm-form-col">
          <Cartao titulo="Sua conta">
            <p>
              Você entrou como <strong>{sessao?.user.email}</strong>.
            </p>
            {trocandoSenha ? (
              <div className="adm-sub">
                <h3>Trocar senha</h3>
                <NovaSenha aoConcluir={() => setTrocandoSenha(false)} />
                <Botao variante="texto" onClick={() => setTrocandoSenha(false)}>
                  Cancelar
                </Botao>
              </div>
            ) : (
              <div className="adm-botoes">
                <Botao variante="claro" onClick={() => setTrocandoSenha(true)}>
                  Trocar senha
                </Botao>
                <Botao variante="texto" icone={<LogOut size={17} />} onClick={() => void sairDeTudo()}>
                  Sair de todos os aparelhos
                </Botao>
              </div>
            )}
          </Cartao>

          <Cartao titulo="Pedidos">
            <Interruptor
              ligado={config.pedidos.registrar}
              disabled={salvandoReg}
              aoMudar={(v) => void alternarRegistro(v)}
              rotulo="Registrar pedidos no painel"
              descricao="Guarda uma cópia de cada pedido enviado pelo site na página Pedidos. Desligado, o pedido vai só para o WhatsApp."
            />
          </Cartao>

          <Cartao titulo="Outras pessoas com acesso">
            <p>Por segurança, novos administradores não são criados pelo painel. Peça a quem configurou o site para:</p>
            <ol className="adm-passos">
              <li>convidar o e-mail da pessoa no Supabase (Authentication → Users → Invite user);</li>
              <li>liberar o acesso dela ao painel, conforme o guia de configuração (GUIA-PAINEL.md).</li>
            </ol>
            <p className="adm-dica">Esqueceu a senha? Na tela de entrada, use “Esqueci minha senha”.</p>
          </Cartao>
        </div>
        <div className="adm-form-col">
          <Cupons />
        </div>
      </div>
    </>
  )
}
