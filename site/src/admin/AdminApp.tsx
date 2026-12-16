import { useEffect, useState, type ReactNode } from 'react'
import {
  ExternalLink,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Receipt,
  Settings,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Chapeu } from '../components/Logo'
import { AuthProvider, useAuth } from './auth'
import { AdminDadosProvider, useAdmin } from './dados'
import { link, navegar, useRota } from './rota'
import { Botao, Carregando, ConfirmarProvider, ToastProvider } from './ui'
import { Login, NovaSenha } from './paginas/Acesso'
import { VisaoGeral } from './paginas/VisaoGeral'
import { PaginaCardapio } from './paginas/Cardapio'
import { FormProduto } from './paginas/FormProduto'
import { PaginaCategorias } from './paginas/Categorias'
import { PaginaPedidos } from './paginas/Pedidos'
import { PaginaAparencia } from './paginas/Aparencia'
import { PaginaLoja } from './paginas/Loja'
import { PaginaConfiguracoes } from './paginas/Configuracoes'
import '../styles/admin.css'

const menu = [
  { href: '/admin', rotulo: 'Visão geral', icone: LayoutDashboard },
  { href: '/admin/cardapio', rotulo: 'Cardápio', icone: UtensilsCrossed },
  { href: '/admin/categorias', rotulo: 'Categorias', icone: FolderOpen },
  { href: '/admin/pedidos', rotulo: 'Pedidos', icone: Receipt },
  { href: '/admin/aparencia', rotulo: 'Aparência do site', icone: Palette },
  { href: '/admin/loja', rotulo: 'Informações da loja', icone: Store },
  { href: '/admin/configuracoes', rotulo: 'Configurações', icone: Settings },
]

function Pagina({ caminho }: { caminho: string }) {
  if (caminho === '/admin') return <VisaoGeral />
  if (caminho === '/admin/cardapio') return <PaginaCardapio />
  if (caminho === '/admin/cardapio/novo') return <FormProduto />
  const m = caminho.match(/^\/admin\/cardapio\/([0-9a-f-]{36})$/)
  if (m) return <FormProduto id={m[1]} />
  if (caminho === '/admin/categorias') return <PaginaCategorias />
  if (caminho === '/admin/pedidos') return <PaginaPedidos />
  if (caminho === '/admin/aparencia') return <PaginaAparencia />
  if (caminho === '/admin/loja') return <PaginaLoja />
  if (caminho === '/admin/configuracoes') return <PaginaConfiguracoes />
  return (
    <div className="adm-vazio">
      <h1>Página não encontrada</h1>
      <Botao onClick={() => navegar('/admin')}>Ir para a visão geral</Botao>
    </div>
  )
}

function Painel() {
  const caminho = useRota()
  const { sair, sessao } = useAuth()
  const { carregando, erro, recarregar, config } = useAdmin()
  const [menuAberto, setMenuAberto] = useState(false)

  useEffect(() => {
    document.title = `Painel · ${config.loja.nome}`
  }, [config.loja.nome])

  const ativo = (href: string) => (href === '/admin' ? caminho === '/admin' : caminho.startsWith(href))
  const fecharMenu = () => setMenuAberto(false)

  return (
    <div className="adm">
      <header className="adm-barra">
        <button className="adm-icone" onClick={() => setMenuAberto(true)} aria-label="Abrir menu" aria-expanded={menuAberto}>
          <Menu size={22} />
        </button>
        <span className="adm-barra__marca">
          <Chapeu size={20} /> Painel
        </span>
        <a className="adm-icone" href="/" target="_blank" rel="noopener" aria-label="Ver o site">
          <ExternalLink size={20} />
        </a>
      </header>

      <aside className={`adm-lateral ${menuAberto ? 'aberta' : ''}`} aria-label="Menu do painel">
        <div className="adm-lateral__topo">
          <div className="adm-lateral__marca">
            <Chapeu size={26} />
            <div>
              <strong>{config.loja.nome}</strong>
              <span>Painel administrativo</span>
            </div>
          </div>
          <button className="adm-icone adm-lateral__fechar" onClick={fecharMenu} aria-label="Fechar menu">
            <X size={22} />
          </button>
        </div>
        <nav className="adm-nav">
          {menu.map(({ href, rotulo, icone: Icone }) => (
            <a key={href} {...link(href)} onClickCapture={fecharMenu} className={ativo(href) ? 'ativo' : ''} aria-current={ativo(href) ? 'page' : undefined}>
              <Icone size={19} /> {rotulo}
            </a>
          ))}
        </nav>
        <div className="adm-lateral__rodape">
          <a className="adm-nav__extra" href="/" target="_blank" rel="noopener">
            <ExternalLink size={18} /> Ver o site
          </a>
          <button className="adm-nav__extra" onClick={() => void sair()}>
            <LogOut size={18} /> Sair
          </button>
          <span className="adm-lateral__usuario" title={sessao?.user.email}>
            {sessao?.user.email}
          </span>
        </div>
      </aside>
      {menuAberto && <div className="adm-fundo" onClick={fecharMenu} aria-hidden="true" />}

      <main className="adm-conteudo">
        {carregando ? (
          <Carregando texto="Carregando seus dados…" />
        ) : erro ? (
          <div className="adm-vazio" role="alert">
            <h1>Não foi possível carregar os dados</h1>
            <p>Verifique sua conexão com a internet.</p>
            <Botao onClick={() => void recarregar()}>Tentar de novo</Botao>
          </div>
        ) : (
          <Pagina caminho={caminho} />
        )}
      </main>
    </div>
  )
}

function TelaCentro({ children }: { children: ReactNode }) {
  return (
    <div className="adm-centro">
      <div className="adm-centro__caixa">
        <div className="adm-centro__marca">
          <Chapeu size={34} />
          <span>Painel</span>
        </div>
        {children}
      </div>
    </div>
  )
}

function Portao() {
  const { carregando, sessao, ehAdmin, definirSenha, sair } = useAuth()

  if (!supabase) {
    return (
      <TelaCentro>
        <h1>Painel ainda não conectado</h1>
        <p>
          O banco de dados não foi configurado neste site. Siga o guia <code>GUIA-PAINEL.md</code> (passo 1 a 4) e defina as variáveis{' '}
          <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>.
        </p>
        <a className="adm-btn adm-btn--claro" href="/">
          Voltar ao site
        </a>
      </TelaCentro>
    )
  }
  if (carregando) return <Carregando />
  if (definirSenha && sessao) {
    return (
      <TelaCentro>
        <NovaSenha />
      </TelaCentro>
    )
  }
  if (!sessao) {
    return (
      <TelaCentro>
        <Login />
      </TelaCentro>
    )
  }
  if (ehAdmin === null) return <Carregando texto="Verificando acesso…" />
  if (!ehAdmin) {
    return (
      <TelaCentro>
        <h1>Acesso não autorizado</h1>
        <p>
          A conta <strong>{sessao.user.email}</strong> não tem permissão para usar o painel. Fale com o responsável pelo site.
        </p>
        <Botao onClick={() => void sair()}>Sair e entrar com outra conta</Botao>
      </TelaCentro>
    )
  }
  return (
    <AdminDadosProvider>
      <Painel />
    </AdminDadosProvider>
  )
}

export default function AdminApp() {
  useEffect(() => {
    document.title = 'Painel administrativo'
    // O painel não deve aparecer no Google
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
  }, [])
  return (
    <ToastProvider>
      <ConfirmarProvider>
        <AuthProvider>
          <Portao />
        </AuthProvider>
      </ConfirmarProvider>
    </ToastProvider>
  )
}
