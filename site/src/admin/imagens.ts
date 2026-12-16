import { BUCKET_IMAGENS, supabase } from '../lib/supabase'

export const TAMANHO_MAX_ENTRADA = 15 * 1024 * 1024 // arquivo original (antes de otimizar)

export interface OpcoesImagem {
  /** Maior lado, em pixels, depois de redimensionar */
  max: number
  qualidade?: number
  /** Logos podem ter fundo transparente */
  transparencia?: boolean
}

export class ErroImagem extends Error {}

async function carregar(arquivo: File): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
    } catch {
      /* tenta pelo <img> */
    }
  }
  const url = URL.createObjectURL(arquivo)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

const paraBlob = (c: HTMLCanvasElement, tipo: string, q: number) =>
  new Promise<Blob | null>((r) => c.toBlob(r, tipo, q))

/**
 * Redimensiona e comprime a foto no próprio navegador antes do envio:
 * uma foto de celular de 4–8 MB vira algo em torno de 100–300 KB.
 * Gera WebP; se o navegador não souber gerar WebP, usa JPEG (ou PNG para logos).
 */
export async function otimizarImagem(arquivo: File, op: OpcoesImagem): Promise<Blob> {
  if (!arquivo.type.startsWith('image/')) throw new ErroImagem('Este arquivo não é uma imagem.')
  if (arquivo.size > TAMANHO_MAX_ENTRADA) throw new ErroImagem('A imagem passa de 15 MB. Escolha uma foto menor.')
  let img: ImageBitmap | HTMLImageElement
  try {
    img = await carregar(arquivo)
  } catch {
    throw new ErroImagem('Não foi possível abrir esta imagem. Envie uma foto em JPG, PNG ou WebP.')
  }
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  if (!w || !h) throw new ErroImagem('Imagem vazia ou corrompida.')
  const escala = Math.min(1, op.max / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * escala)
  canvas.height = Math.round(h * escala)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ErroImagem('Seu navegador não conseguiu processar a imagem.')
  if (!op.transparencia) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  if ('close' in img) img.close()

  const q = op.qualidade ?? 0.82
  let blob = await paraBlob(canvas, 'image/webp', q)
  if (!blob || blob.type !== 'image/webp') {
    blob = await paraBlob(canvas, op.transparencia ? 'image/png' : 'image/jpeg', q)
  }
  if (!blob) throw new ErroImagem('Não foi possível otimizar a imagem.')
  return blob
}

const extensao = (tipo: string) => (tipo === 'image/webp' ? 'webp' : tipo === 'image/png' ? 'png' : 'jpg')

/** Envia para o Supabase Storage (pasta/arquivo-unico.ext) e devolve a URL pública. */
export async function enviarImagem(blob: Blob, pasta: string): Promise<{ url: string; caminho: string }> {
  if (!supabase) throw new ErroImagem('Banco de dados não configurado.')
  const caminho = `${pasta}/${crypto.randomUUID()}.${extensao(blob.type)}`
  const { error } = await supabase.storage.from(BUCKET_IMAGENS).upload(caminho, blob, {
    contentType: blob.type,
    cacheControl: '31536000', // nomes únicos: pode ficar em cache por 1 ano
    upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET_IMAGENS).getPublicUrl(caminho)
  return { url: data.publicUrl, caminho }
}

/** Remove uma imagem do Storage (falhas são ignoradas: não bloqueiam o usuário). */
export async function removerImagem(caminho: string | null | undefined) {
  if (!supabase || !caminho) return
  await supabase.storage.from(BUCKET_IMAGENS).remove([caminho]).catch(() => {})
}

/** Caminho no bucket a partir de uma URL pública (para apagar imagens antigas). */
export function caminhoDaUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const m = url.match(new RegExp(`/storage/v1/object/public/${BUCKET_IMAGENS}/(.+)$`))
  return m ? decodeURIComponent(m[1]) : null
}
