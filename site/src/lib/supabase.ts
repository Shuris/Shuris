import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Cliente do Supabase. Usa apenas a chave PÚBLICA (anon), que é segura no
 * navegador: o que cada visitante pode ler ou alterar é decidido pelas
 * políticas RLS do banco. A chave de serviço NUNCA deve ir para o frontend.
 *
 * Sem as variáveis de ambiente, o site funciona em "modo demonstração" com os
 * dados de src/dados/padrao.json e o painel mostra como configurar.
 */
/**
 * Links de e-mail do Supabase (convite e recuperação de senha) chegam com
 * "#...&type=invite" ou "type=recovery". Guardamos o tipo antes que o cliente
 * processe e limpe o endereço, para o painel pedir a nova senha.
 */
export const tipoLinkAuth: string | null = (() => {
  try {
    const p = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    return p.get('type') ?? new URLSearchParams(window.location.search).get('type')
  } catch {
    return null
  }
})()

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null =
  url && chave
    ? createClient(url, chave, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null

export const BUCKET_IMAGENS = 'imagens'
