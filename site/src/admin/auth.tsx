import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, tipoLinkAuth } from '../lib/supabase'

interface Ctx {
  carregando: boolean
  sessao: Session | null
  ehAdmin: boolean | null // null = verificando
  /** Veio de um link de convite/recuperação: precisa definir senha */
  definirSenha: boolean
  concluirSenha: () => void
  sair: () => Promise<void>
}

const AuthCtx = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null)
  const [definirSenha, setDefinirSenha] = useState(tipoLinkAuth === 'recovery' || tipoLinkAuth === 'invite')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s)
      if (evento === 'PASSWORD_RECOVERY') setDefinirSenha(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = sessao?.user.id
  useEffect(() => {
    if (!supabase || !uid) return
    let ativo = true
    setEhAdmin(null)
    // A tabela só devolve a linha do próprio usuário (RLS). Sem linha = sem acesso.
    supabase
      .from('administradores')
      .select('user_id')
      .eq('user_id', uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (ativo) setEhAdmin(!error && !!data)
      })
    return () => {
      ativo = false
    }
  }, [uid])

  const sair = useCallback(async () => {
    await supabase?.auth.signOut()
    setEhAdmin(null)
    setDefinirSenha(false)
  }, [])

  return (
    <AuthCtx.Provider
      value={{
        carregando: supabase ? carregando : false,
        sessao,
        ehAdmin: uid ? ehAdmin : null,
        definirSenha,
        concluirSenha: () => setDefinirSenha(false),
        sair,
      }}
    >
      {children}
    </AuthCtx.Provider>
  )
}

export function useAuth() {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('useAuth fora do AuthProvider')
  return c
}
