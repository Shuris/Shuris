import { loja, type DiaSemana, type Turno } from '../data/loja'

export const nomesDias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const paraMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Dia da semana e minutos desde 00:00 no fuso da loja. */
export function agoraNaLoja(data = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: loja.fusoHorario,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(data)
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? ''
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')) as DiaSemana
  return { dia, minutos: Number(get('hour')) * 60 + Number(get('minute')) }
}

export interface Status {
  aberto: boolean
  /** Texto curto: "Aberto agora" / "Fechado" */
  rotulo: string
  /** Complemento: "fecha às 23:00" / "abre hoje às 18:00" */
  detalhe: string
}

const turnos = (dia: number): Turno[] => loja.horarios[(((dia % 7) + 7) % 7) as DiaSemana] ?? []

export function statusLoja(data = new Date()): Status {
  const { dia, minutos } = agoraNaLoja(data)

  // Turno de ontem que atravessa a meia-noite
  for (const t of turnos(dia - 1)) {
    if (paraMin(t.fecha) < paraMin(t.abre) && minutos < paraMin(t.fecha)) {
      return { aberto: true, rotulo: 'Aberto agora', detalhe: `fecha às ${t.fecha}` }
    }
  }
  for (const t of turnos(dia)) {
    const a = paraMin(t.abre)
    const f = paraMin(t.fecha)
    const dentro = f > a ? minutos >= a && minutos < f : minutos >= a
    if (dentro) return { aberto: true, rotulo: 'Aberto agora', detalhe: `fecha às ${t.fecha}` }
  }
  const hojeDepois = turnos(dia).find((t) => paraMin(t.abre) > minutos)
  if (hojeDepois) return { aberto: false, rotulo: 'Fechado', detalhe: `abre hoje às ${hojeDepois.abre}` }
  for (let i = 1; i <= 7; i++) {
    const t = turnos(dia + i)[0]
    if (t) {
      const quando = i === 1 ? 'amanhã' : nomesDias[(dia + i) % 7].toLowerCase()
      return { aberto: false, rotulo: 'Fechado', detalhe: `abre ${quando} às ${t.abre}` }
    }
  }
  return { aberto: false, rotulo: 'Fechado', detalhe: '' }
}

/** Linhas da tabela de horários, começando na segunda-feira. */
export function tabelaHorarios() {
  return [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    dia: d,
    nome: nomesDias[d],
    texto: turnos(d).length ? turnos(d).map((t) => `${t.abre} – ${t.fecha}`).join(' · ') : 'Fechado',
  }))
}
