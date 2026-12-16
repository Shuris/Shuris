import { Gift, MessageCircle, PieChart, Users } from 'lucide-react'
import { useDados } from '../store/dados'

export function Destaques() {
  const { config, categorias } = useDados()
  const temPizza = categorias.some((c) => c.tipo === 'pizza')
  const max = Math.max(1, ...config.cardapio.tamanhos.map((t) => t.maxSabores))
  const itens = [
    temPizza && max > 1 && { icone: PieChart, titulo: `Até ${max} sabores`, texto: 'Divida a pizza do jeito da sua mesa.' },
    temPizza && config.cardapio.tamanhos.length > 1 && { icone: Users, titulo: 'Tamanhos pra dividir', texto: 'Do casal à família inteira.' },
    config.aparencia.tampa.ativo && { icone: Gift, titulo: 'Tampa premiada', texto: 'Confira a tampa da sua caixa.' },
    { icone: MessageCircle, titulo: 'Pedido no WhatsApp', texto: 'Monte aqui, confirme com a gente.' },
  ].filter(Boolean) as { icone: typeof Gift; titulo: string; texto: string }[]

  return (
    <section className="destaques" aria-label={`Por que pedir na ${config.loja.nome}`}>
      <ul className="container destaques__lista" style={{ ['--colunas' as string]: itens.length }}>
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
