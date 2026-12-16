import { cuponsPadrao } from '../dados/normalizar'
import type { Cupom } from '../dados/tipos'
import { supabase } from './supabase'

/** Valida um código de cupom. Os cupons ficam no banco e não são públicos. */
export async function buscarCupom(codigo: string): Promise<Cupom | null> {
  const c = codigo.trim().toUpperCase()
  if (!c) return null
  if (!supabase) return cuponsPadrao().find((x) => x.codigo === c) ?? null
  const { data, error } = await supabase.rpc('validar_cupom', { p_codigo: c })
  if (error) throw error
  const r = Array.isArray(data) ? data[0] : null
  if (!r) return null
  return {
    codigo: String(r.codigo),
    tipo: r.tipo === 'valor' ? 'valor' : 'percentual',
    valor: Number(r.valor),
    descricao: String(r.descricao ?? ''),
    minimo: r.minimo === null ? null : Number(r.minimo),
  }
}
