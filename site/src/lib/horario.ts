import type { Config, Turno } from '../dados/tipos'

export const nomesDias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const paraMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Dia da semana e minutos desde 00:00 no fuso da loja. */
export function agoraNaLoja(fuso: string, data = new Date()) {
  let partes: Intl.DateTimeFormatPart[]
  try {
    partes = new Intl.DateTimeFormat('en-US', { timeZone: fuso, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(data)
  } catch {
    partes = new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(data)
  }
  const get = (t: string) => partes.find((p) => p.type === t)?.value ?? ''
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { dia, minutos: Number(get('hour')) * 60 + Number(get('minute')) }
}

export interface Status {
  aberto: boolean
  rotulo: string
  detalhe: string
}

export function statusLoja(cfg: Config, data = new Date()): Status {
  const turnos = (dia: number): Turno[] => cfg.horarios[(((dia % 7) + 7) % 7).toString()] ?? []
  const { dia, minutos } = agoraNaLoja(cfg.fusoHorario, data)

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
export function tabelaHorarios(cfg: Config) {
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const t = cfg.horarios[String(d)] ?? []
    return { dia: d, nome: nomesDias[d], texto: t.length ? t.map((x) => `${x.abre} – ${x.fecha}`).join(' · ') : 'Fechado' }
  })
}

/** "Todos os dias a partir das 18h" — usado em textos curtos. */
export function resumoHorario(cfg: Config) {
  const aberturas = Object.values(cfg.horarios).flat().map((t) => t.abre)
  if (!aberturas.length) return ''
  const dias = Object.values(cfg.horarios).filter((t) => t.length).length
  const menor = aberturas.sort()[0]
  return `${dias === 7 ? 'Todos os dias' : 'Abrimos'} a partir das ${menor.replace(':00', 'h')}`
}
