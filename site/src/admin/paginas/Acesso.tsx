import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth'
import { navegar } from '../rota'
import { Botao, Campo, useToast } from '../ui'

function CampoSenha({
  id,
  valor,
  aoMudar,
  autoComplete,
  attrs,
}: {
  id: string
  valor: string
  aoMudar: (v: string) => void
  autoComplete: string
  attrs: object
}) {
  const [ver, setVer] = useState(false)
  return (
    <div className="adm-senha">
      <input id={id} type={ver ? 'text' : 'password'} value={valor} onChange={(e) => aoMudar(e.target.value)} autoComplete={autoComplete} required {...attrs} />
      <button type="button" className="adm-icone" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'}>
        {ver ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

export function Login() {
  const [modo, setModo] = useState<'entrar' | 'esqueci' | 'enviado'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErro(null)
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) {
      setErro(
        /invalid login|invalid credentials/i.test(error.message)
          ? 'E-mail ou senha incorretos.'
          : /rate|too many/i.test(error.message)
            ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
            : /fetch|network/i.test(error.message)
              ? 'Sem conexão com a internet.'
              : 'Não foi possível entrar. Tente de novo.',
      )
      return
    }
    navegar('/admin', true)
  }

  async function recuperar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErro(null)
    setEnviando(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/admin`,
    })
    setEnviando(false)
    if (error && /rate|too many|seconds/i.test(error.message)) {
      setErro('Aguarde um minuto antes de pedir outro e-mail.')
      return
    }
    // Mesma resposta exista ou não a conta (não revela quais e-mails estão cadastrados)
    setModo('enviado')
  }

  if (modo === 'enviado') {
    return (
      <>
        <h1>Confira seu e-mail</h1>
        <p>
          Se <strong>{email}</strong> tiver acesso ao painel, você vai receber um link para criar uma nova senha. Ele vale por 1 hora.
        </p>
        <Botao variante="claro" onClick={() => setModo('entrar')}>
          Voltar para o login
        </Botao>
      </>
    )
  }

  return (
    <form onSubmit={modo === 'entrar' ? entrar : recuperar} className="adm-form-acesso" noValidate>
      <h1>{modo === 'entrar' ? 'Entrar no painel' : 'Recuperar senha'}</h1>
      <p>{modo === 'entrar' ? 'Use o e-mail e a senha cadastrados.' : 'Informe seu e-mail para receber um link de nova senha.'}</p>
      <Campo rotulo="E-mail">
        {(id, a) => (
          <input id={id} type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required {...a} />
        )}
      </Campo>
      {modo === 'entrar' && (
        <Campo rotulo="Senha">{(id, a) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="current-password" attrs={a} />}</Campo>
      )}
      {erro && (
        <p className="adm-erro" role="alert">
          {erro}
        </p>
      )}
      <Botao type="submit" carregando={enviando} disabled={!email.includes('@') || (modo === 'entrar' && !senha)} icone={modo === 'entrar' ? <LogIn size={18} /> : undefined}>
        {modo === 'entrar' ? 'Entrar' : 'Enviar link'}
      </Botao>
      <button
        type="button"
        className="adm-link"
        onClick={() => {
          setErro(null)
          setModo(modo === 'entrar' ? 'esqueci' : 'entrar')
        }}
      >
        {modo === 'entrar' ? 'Esqueci minha senha' : 'Voltar para o login'}
      </button>
    </form>
  )
}

export function validarSenha(s: string): string | null {
  if (s.length < 8) return 'Use pelo menos 8 caracteres.'
  if (!/[a-zA-Z]/.test(s) || !/\d/.test(s)) return 'Misture letras e números.'
  return null
}

/** Definir nova senha (link de recuperação ou convite) ou trocar a senha logado. */
export function NovaSenha({ aoConcluir }: { aoConcluir?: () => void }) {
  const { concluirSenha } = useAuth()
  const toast = useToast()
  const [senha, setSenha] = useState('')
  const [repetir, setRepetir] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const v = validarSenha(senha)
    if (v) return setErro(v)
    if (senha !== repetir) return setErro('As senhas não são iguais.')
    setEnviando(true)
    const { error } = await supabase!.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) {
      setErro(/same|different/i.test(error.message) ? 'Escolha uma senha diferente da anterior.' : 'Não foi possível salvar a senha. Tente de novo.')
      return
    }
    toast('Senha salva com sucesso')
    setSenha('')
    setRepetir('')
    concluirSenha()
    aoConcluir?.()
    if (window.location.hash) window.history.replaceState(null, '', '/admin')
  }

  return (
    <form onSubmit={salvar} className="adm-form-acesso" noValidate>
      {!aoConcluir && (
        <>
          <h1>Crie sua senha</h1>
          <p>Escolha uma senha com pelo menos 8 caracteres, misturando letras e números.</p>
        </>
      )}
      <Campo rotulo="Nova senha">{(id, a) => <CampoSenha id={id} valor={senha} aoMudar={setSenha} autoComplete="new-password" attrs={a} />}</Campo>
      <Campo rotulo="Repita a nova senha">{(id, a) => <CampoSenha id={id} valor={repetir} aoMudar={setRepetir} autoComplete="new-password" attrs={a} />}</Campo>
      {erro && (
        <p className="adm-erro" role="alert">
          {erro}
        </p>
      )}
      <Botao type="submit" carregando={enviando}>
        Salvar senha
      </Botao>
    </form>
  )
}
