import { Check, ShoppingBag } from 'lucide-react'
import { moeda } from '../lib/format'
import { useCarrinho } from '../store/carrinho'

/** Barra fixa no rodapé (mobile) que leva direto ao pedido. */
export function BarraPedido() {
  const { quantidadeTotal, subtotal, desconto, abrir, aberto } = useCarrinho()
  if (!quantidadeTotal) return null
  return (
    <div className={`barra-pedido ${aberto ? 'barra-pedido--oculta' : ''}`}>
      <button className="barra-pedido__btn" onClick={abrir}>
        <span className="barra-pedido__qtd">
          <ShoppingBag size={18} />
          {quantidadeTotal}
        </span>
        <span>Ver pedido</span>
        <strong>{moeda(subtotal - desconto)}</strong>
      </button>
    </div>
  )
}

export function Aviso() {
  const { aviso } = useCarrinho()
  return (
    <div className="aviso-wrap" aria-live="polite">
      {aviso && (
        <div className="aviso" key={aviso.id}>
          <Check size={16} strokeWidth={3} /> {aviso.texto}
        </div>
      )}
    </div>
  )
}
