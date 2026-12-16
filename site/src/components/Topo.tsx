import { useEffect, useState } from 'react'
import { ShoppingBag, X } from 'lucide-react'
import { loja } from '../data/loja'
import { useStatusLoja } from '../lib/hooks'
import { useCarrinho } from '../store/carrinho'
import { Logo } from './Logo'

export function FaixaDemo() {
  const [visivel, setVisivel] = useState(() => {
    try {
      return loja.modoDemonstracao && sessionStorage.getItem('pdb:demo') !== '0'
    } catch {
      return loja.modoDemonstracao
    }
  })
  if (!visivel) return null
  return (
    <div className="faixa-demo" role="note">
      <p>
        <strong>Proposta de site.</strong> Cardápio e preços são ilustrativos até a confirmação com a loja.
      </p>
      <button
        className="icone-btn"
        aria-label="Fechar aviso"
        onClick={() => {
          setVisivel(false)
          try {
            sessionStorage.setItem('pdb:demo', '0')
          } catch {
            /* ignora */
          }
        }}
      >
        <X size={16} />
      </button>
    </div>
  )
}

export function Status({ claro }: { claro?: boolean }) {
  const s = useStatusLoja()
  return (
    <span className={`status ${s.aberto ? 'status--aberto' : ''} ${claro ? 'status--claro' : ''}`}>
      <span className="status__ponto" aria-hidden="true" />
      <strong>{s.rotulo}</strong>
      {s.detalhe && <span className="status__detalhe">· {s.detalhe}</span>}
    </span>
  )
}

const links = [
  { href: '#cardapio', rotulo: 'Cardápio' },
  { href: '#como-pedir', rotulo: 'Como pedir' },
  { href: '#sobre', rotulo: 'A casa' },
  { href: '#contato', rotulo: 'Horários e contato' },
]

export function Topo() {
  const { quantidadeTotal, abrir } = useCarrinho()
  const [rolou, setRolou] = useState(false)
  const [pulso, setPulso] = useState(false)

  useEffect(() => {
    const onScroll = () => setRolou(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!quantidadeTotal) return
    setPulso(true)
    const t = window.setTimeout(() => setPulso(false), 450)
    return () => window.clearTimeout(t)
  }, [quantidadeTotal])

  return (
    <header className={`topo ${rolou ? 'topo--rolou' : ''}`}>
      <div className="container topo__in">
        <a href="#inicio" className="topo__marca" aria-label="Pizza do Banana — início">
          <Logo />
        </a>
        <nav className="topo__nav" aria-label="Principal">
          {links.map((l) => (
            <a key={l.href} href={l.href}>
              {l.rotulo}
            </a>
          ))}
        </nav>
        <div className="topo__acoes">
          <span className="topo__status">
            <Status />
          </span>
          <button
            className={`topo__sacola ${pulso ? 'pulso' : ''}`}
            onClick={abrir}
            aria-label={`Abrir pedido, ${quantidadeTotal} ${quantidadeTotal === 1 ? 'item' : 'itens'}`}
          >
            <ShoppingBag size={20} />
            <span className="topo__sacola-txt">Pedido</span>
            {quantidadeTotal > 0 && <span className="topo__contador">{quantidadeTotal}</span>}
          </button>
        </div>
      </div>
    </header>
  )
}
