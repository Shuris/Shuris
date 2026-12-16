import type { Dados } from '../dados/tipos'
import { buscarProduto } from '../lib/pedido'

interface Props {
  dados: Dados
  saboresIds: string[]
  slots: number
  slotAtivo?: number
  aoClicarSlot?: (i: number) => void
}

const R = 88 // raio do recheio
const C = 100 // centro

function setor(i: number, n: number, r = R) {
  if (n === 1) return `M ${C - r} ${C} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`
  const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n
  const a1 = a0 + (2 * Math.PI) / n
  const p = (a: number) => `${C + r * Math.cos(a)} ${C + r * Math.sin(a)}`
  return `M ${C} ${C} L ${p(a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z`
}

function centroSetor(i: number, n: number) {
  if (n === 1) return { x: C, y: C }
  const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n
  return { x: C + R * 0.5 * Math.cos(a), y: C + R * 0.5 * Math.sin(a) }
}

/** Pizza vista de cima, dividida em fatias por sabor — como o divisor da caixa. */
export function Diagrama({ dados, saboresIds, slots, slotAtivo, aoClicarSlot }: Props) {
  return (
    <svg className="diagrama" viewBox="0 0 200 200" role="img" aria-label={descricao(dados, saboresIds, slots)}>
      <defs>
        <pattern id={`textura`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
          <circle cx="3" cy="4" r="1.6" fill="rgba(255,255,255,.28)" />
          <circle cx="10" cy="10" r="1.1" fill="rgba(0,0,0,.12)" />
        </pattern>
      </defs>
      <circle cx={C} cy={C} r={98} className="diagrama__borda" />
      <circle cx={C} cy={C} r={R + 2} className="diagrama__massa" />
      {Array.from({ length: slots }, (_, i) => {
        const sabor = saboresIds[i] ? buscarProduto(dados, saboresIds[i]) : undefined
        const centro = centroSetor(i, slots)
        const clicavel = !!aoClicarSlot
        return (
          <g
            key={`${slots}-${i}`}
            className={`diagrama__setor ${sabor ? 'cheio' : 'vazio'} ${slotAtivo === i ? 'ativo' : ''} ${clicavel ? 'clicavel' : ''}`}
            onClick={clicavel ? () => aoClicarSlot(i) : undefined}
          >
            <path d={setor(i, slots)} style={{ fill: sabor?.cor }} />
            {sabor && <path d={setor(i, slots)} fill="url(#textura)" />}
            {!sabor && (
              <g transform={`translate(${centro.x} ${centro.y})`} className="diagrama__mais">
                <path d="M-7 0h14M0 -7v14" />
              </g>
            )}
          </g>
        )
      })}
      {slots > 1 &&
        Array.from({ length: slots }, (_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / slots
          return (
            <line
              key={`d${slots}-${i}`}
              x1={C}
              y1={C}
              x2={C + (R + 3) * Math.cos(a)}
              y2={C + (R + 3) * Math.sin(a)}
              className="diagrama__divisor"
            />
          )
        })}
    </svg>
  )
}

function descricao(dados: Dados, ids: string[], slots: number) {
  const nomes = ids.map((id) => buscarProduto(dados, id)?.nome).filter(Boolean)
  const faltam = slots - nomes.length
  return `Pizza dividida em ${slots} ${slots === 1 ? 'parte' : 'partes'}${nomes.length ? `: ${nomes.join(', ')}` : ''}${faltam > 0 ? `; ${faltam} a escolher` : ''}`
}
