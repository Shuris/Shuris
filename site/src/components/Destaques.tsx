import { Gift, MessageCircle, PieChart, Users } from 'lucide-react'

const itens = [
  { icone: PieChart, titulo: 'Até 3 sabores', texto: 'Divida a pizza do jeito da sua mesa.' },
  { icone: Users, titulo: 'Tamanhos pra dividir', texto: 'Do casal à família inteira.' },
  { icone: Gift, titulo: 'Tampa premiada', texto: 'Confira a tampa da sua caixa.' },
  { icone: MessageCircle, titulo: 'Pedido no WhatsApp', texto: 'Monte aqui, confirme com a gente.' },
]

export function Destaques() {
  return (
    <section className="destaques" aria-label="Por que pedir na Pizza do Banana">
      <ul className="container destaques__lista">
        {itens.map(({ icone: Icone, titulo, texto }) => (
          <li key={titulo}>
            <Icone size={22} strokeWidth={1.8} aria-hidden="true" />
            <div>
              <strong>{titulo}</strong>
              <span>{texto}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
