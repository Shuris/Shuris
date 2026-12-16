#!/usr/bin/env node
/**
 * Gerencia quem pode entrar no painel (/admin).
 *
 *   npm run admin -- convidar dono@email.com     envia convite por e-mail (a pessoa cria a senha)
 *   npm run admin -- criar dono@email.com        cria a conta pedindo a senha aqui, sem e-mail
 *   npm run admin -- remover dono@email.com      tira o acesso ao painel (a conta continua existindo)
 *   npm run admin -- listar                      mostra quem tem acesso
 *
 * Usa SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY do arquivo .env.local (ou do ambiente).
 * A chave service_role dá acesso total ao banco: ela fica só no seu computador e
 * nunca vai para o site. Nenhuma senha é gravada neste projeto.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

// --- .env.local --------------------------------------------------------------
for (const arquivo of ['.env.local', '.env']) {
  if (!existsSync(arquivo)) continue
  for (const linha of readFileSync(arquivo, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
}

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SITE_URL } = process.env
const [acao, email] = process.argv.slice(2)

function sair(msg, codigo = 1) {
  console.error(msg)
  process.exit(codigo)
}

if (!['convidar', 'criar', 'remover', 'listar'].includes(acao ?? '')) {
  sair('Uso: npm run admin -- <convidar|criar|remover|listar> [email]')
}
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  sair('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no arquivo .env.local (veja GUIA-PAINEL.md, passo 5).')
}
if (acao !== 'listar' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) sair('Informe um e-mail válido.')

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

async function buscarUsuario(e) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const u = data.users.find((x) => x.email?.toLowerCase() === e.toLowerCase())
    if (u) return u
    if (data.users.length < 200) return null
  }
  return null
}

function perguntarSenha(texto) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    // esconde o que é digitado
    rl._writeToOutput = (s) => {
      if (s.includes(texto)) rl.output.write(s)
      else rl.output.write('*'.repeat(s.length ? 1 : 0))
    }
    rl.question(texto, (r) => {
      rl.close()
      process.stdout.write('\n')
      resolve(r)
    })
  })
}

async function liberar(userId) {
  const { error } = await sb.from('administradores').upsert({ user_id: userId }, { onConflict: 'user_id' })
  if (error) throw error
}

try {
  if (acao === 'listar') {
    const { data, error } = await sb.from('administradores').select('user_id, criado_em')
    if (error) throw error
    if (!data.length) console.log('Ninguém tem acesso ao painel ainda.')
    for (const a of data) {
      const { data: u } = await sb.auth.admin.getUserById(a.user_id)
      console.log(`- ${u?.user?.email ?? a.user_id}  (desde ${new Date(a.criado_em).toLocaleDateString('pt-BR')})`)
    }
  } else if (acao === 'remover') {
    const u = await buscarUsuario(email)
    if (!u) sair('Não existe conta com esse e-mail.')
    const { error } = await sb.from('administradores').delete().eq('user_id', u.id)
    if (error) throw error
    // O banco confere a lista a cada operação: o bloqueio vale na hora, mesmo com o painel aberto.
    console.log(`Acesso de ${email} ao painel removido.`)
  } else if (acao === 'convidar') {
    let u = await buscarUsuario(email)
    if (!u) {
      const redirectTo = SITE_URL ? `${SITE_URL.replace(/\/$/, '')}/admin` : undefined
      const { data, error } = await sb.auth.admin.inviteUserByEmail(email, { redirectTo })
      if (error) throw error
      u = data.user
      console.log(`Convite enviado para ${email}. A pessoa abre o link do e-mail e cria a própria senha.`)
    } else {
      console.log(`${email} já tem conta; liberando o acesso ao painel.`)
    }
    await liberar(u.id)
    console.log('Acesso ao painel liberado.')
  } else if (acao === 'criar') {
    if (!process.stdin.isTTY) sair('Execute em um terminal interativo para digitar a senha.')
    const senha = await perguntarSenha('Senha (mín. 8 caracteres, letras e números): ')
    if (senha.length < 8 || !/[a-z]/i.test(senha) || !/\d/.test(senha)) sair('Senha fraca: use 8+ caracteres com letras e números.')
    const repetir = await perguntarSenha('Repita a senha: ')
    if (senha !== repetir) sair('As senhas não são iguais.')
    let u = await buscarUsuario(email)
    if (u) {
      const { error } = await sb.auth.admin.updateUserById(u.id, { password: senha, email_confirm: true })
      if (error) throw error
      console.log('Conta já existia: senha redefinida.')
    } else {
      const { data, error } = await sb.auth.admin.createUser({ email, password: senha, email_confirm: true })
      if (error) throw error
      u = data.user
      console.log('Conta criada.')
    }
    await liberar(u.id)
    console.log(`Pronto: ${email} já pode entrar em /admin.`)
  }
} catch (e) {
  sair(`Erro: ${e?.message ?? e}`)
}
