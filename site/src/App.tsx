import { useRevelar } from './lib/hooks'
import { CarrinhoProvider } from './store/carrinho'
import { UiProvider } from './store/ui'
import { Abertura } from './components/Abertura'
import { Cardapio } from './components/Cardapio'
import { Carrinho } from './components/Carrinho'
import { Destaques } from './components/Destaques'
import { Aviso, BarraPedido } from './components/Flutuantes'
import { Montador } from './components/Montador'
import { ComoPedir, Contato, Rodape, Sobre, Tampa } from './components/Secoes'
import { FaixaDemo, Topo } from './components/Topo'

function Pagina() {
  useRevelar()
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

export default function App() {
  return (
    <UiProvider>
      <CarrinhoProvider>
        <Pagina />
      </CarrinhoProvider>
    </UiProvider>
  )
}
