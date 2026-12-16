const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const moeda = (valor: number) => brl.format(valor)

/** Mantém só dígitos e aplica máscara (00) 00000-0000. */
export function mascaraTelefone(valor: string) {
  const d = valor.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const telefoneValido = (valor: string) => {
  const d = valor.replace(/\D/g, '')
  return d.length === 10 || d.length === 11
}

/** Converte "50", "50,00", "R$ 50,5" em número. */
export function parseMoeda(valor: string): number | null {
  const limpo = valor.replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.')
  if (!limpo) return null
  const n = Number(limpo)
  return Number.isFinite(n) ? n : null
}

/** Link tel: a partir do telefone exibido, ex.: "(44) 99848-3931" → "tel:+5544998483931". */
export function linkTelefone(telefone: string) {
  const d = telefone.replace(/\D/g, '')
  return `tel:+${d.length <= 11 ? `55${d}` : d}`
}
