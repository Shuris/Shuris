import { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import type { Config } from './dados/tipos'
import { useRevelar } from './lib/hooks'
import { CarrinhoProvider } from './store/carrinho'
import { DadosProvider, useDados, useEstadoDados } from './store/dados'
import { UiProvider } from './store/ui'
import { Abertura } from './components/Abertura'
import { Cardapio } from './components/Cardapio'
import { Carrinho } from './components/Carrinho'
import { Destaques } from './components/Destaques'
import { Aviso, BarraPedido } from './components/Flutuantes'
import { Chapeu } from './components/Logo'
import { Montador } from './components/Montador'
import { ComoPedir, Contato, Rodape, Sobre, Tampa } from './components/Secoes'
import { FaixaDemo, Topo } from './components/Topo'

/** Atualiza título, descrição e dados estruturados (SEO) com os dados do banco. */
function useSeo(config: Config) {
  useEffect(() => {
    const { loja, endereco, contato } = config
    document.title = `${loja.nome} · Delivery em ${endereco.cidade} – ${endereco.uf}`
    document.querySelector('meta[name="description"]')?.setAttribute('content', loja.descricao || loja.slogan)
    const dias = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: loja.nome,
      description: loja.descricao,
      servesCuisine: 'Pizza',
      telephone: contato.telefoneExibicao,
      address: {
        '@type': 'PostalAddress',
        streetAddress: endereco.logradouro,
        addressLocality: endereco.cidade,
        addressRegion: endereco.uf,
        postalCode: endereco.cep,
        addressCountry: 'BR',
      },
      sameAs: contato.instagram ? [`https://instagram.com/${contato.instagram}`] : [],
      openingHoursSpecification: Object.entries(config.horarios).flatMap(([d, turnos]) =>
        turnos.map((t) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: dias[Number(d)], opens: t.abre, closes: t.fecha })),
      ),
    }
    let el = document.querySelector('script[type="application/ld+json"]')
    if (!el) {
      el = document.createElement('script')
      el.setAttribute('type', 'application/ld+json')
      document.head.appendChild(el)
    }
    el.textContent = JSON.stringify(ld)
  }, [config])
}

function Pagina() {
  const { config } = useDados()
  useRevelar()
  useSeo(config)
  return (
    <>
      <a className="pular" href="#cardapio">
        Pular para o cardápio
      </a>
      <FaixaDemo />
      <Topo />
      <main>
        <Abertura />
        <Destaques />
        <Cardapio />
        <Tampa />
        <ComoPedir />
        <Sobre />
        <Contato />
      </main>
      <Rodape />
      <BarraPedido />
      <Aviso />
      <Montador />
      <Carrinho />
    </>
  )
}

function Portao() {
  const { status, recarregar } = useEstadoDados()
  if (status === 'carregando') {
    return (
      <div className="tela-estado" role="status" aria-live="polite">
        <span className="tela-estado__chapeu">
          <Chapeu size={44} />
        </span>
        <p>Carregando o cardápio…</p>
      </div>
    )
  }
  if (status === 'erro') {
    return (
      <div className="tela-estado" role="alert">
        <span className="tela-estado__chapeu">
          <Chapeu size={44} />
        </span>
        <h1>Não conseguimos carregar o cardápio</h1>
        <p>Verifique sua conexão com a internet e tente de novo.</p>
        <button className="btn btn--vermelho" onClick={recarregar}>
          <RefreshCw size={18} /> Tentar de novo
        </button>
      </div>
    )
  }
  return (
    <CarrinhoProvider>
      <Pagina />
    </CarrinhoProvider>
  )
}

export default function App() {
  return (
    <DadosProvider>
      <UiProvider>
        <Portao />
      </UiProvider>
    </DadosProvider>
  )
}
