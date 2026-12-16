import { useEffect, useState } from 'react'
import { ShoppingBag, X } from 'lucide-react'
import { useStatusLoja } from '../lib/hooks'
import { useCarrinho } from '../store/carrinho'
import { useDados } from '../store/dados'
import { Logo } from './Logo'

export function FaixaDemo() {
  const { config } = useDados()
  const [fechada, setFechada] = useState(() => {
    try {
      return sessionStorage.getItem('pdb:demo') === '0'
    } catch {
      return false
    }
  })
  if (!config.aparencia.faixaDemo || fechada) return null
  return (
    <div className="faixa-demo" role="note">
      <p>
        <strong>Proposta de site.</strong> Cardápio e preços são ilustrativos até a confirmação com a loja.
      </p>
      <button
        className="icone-btn"
        aria-label="Fechar aviso"
        onClick={() => {
          setFechada(true)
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
  const { config } = useDados()
  const s = useStatusLoja(config)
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
  const { config } = useDados()
  const { quantidadeTotal, abrir } = useCarrinho()
  const [rolou, setRolou] = useState(false)
  const [pulso, setPulso] = useState(0)

  useEffect(() => {
    const onScroll = () => setRolou(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const [anterior, setAnterior] = useState(quantidadeTotal)
  if (anterior !== quantidadeTotal) {
    setAnterior(quantidadeTotal)
    if (quantidadeTotal > anterior) setPulso((n) => n + 1)
  }

  return (
    <header className={`topo ${rolou ? 'topo--rolou' : ''}`}>
      <div className="container topo__in">
        <a href="#inicio" className="topo__marca" aria-label={`${config.loja.nome} — início`}>
          <Logo nome={config.loja.nome} imagem={config.aparencia.logoUrl || undefined} />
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
            key={pulso}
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
