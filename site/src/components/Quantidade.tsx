import { Minus, Plus, Trash2 } from 'lucide-react'

interface Props {
  valor: number
  aoMudar: (n: number) => void
  min?: number
  rotulo: string
  compacto?: boolean
}

export function Quantidade({ valor, aoMudar, min = 1, rotulo, compacto }: Props) {
  const removeria = min === 0 && valor === 1
  return (
    <div className={`qtd ${compacto ? 'qtd--compacto' : ''}`} role="group" aria-label={`Quantidade de ${rotulo}`}>
      <button
        type="button"
        className="qtd__btn"
        onClick={() => aoMudar(valor - 1)}
        disabled={valor <= min && !removeria}
        aria-label={removeria ? `Remover ${rotulo}` : 'Diminuir quantidade'}
      >
        {removeria ? <Trash2 size={15} /> : <Minus size={16} />}
      </button>
      <output className="qtd__valor" aria-live="polite">
        {valor}
      </output>
      <button
        type="button"
        className="qtd__btn"
        onClick={() => aoMudar(valor + 1)}
        disabled={valor >= 99}
        aria-label="Aumentar quantidade"
      >
        <Plus size={16} />
      </button>
    </div>
  )
}
