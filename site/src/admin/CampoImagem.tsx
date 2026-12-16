import { useEffect, useId, useRef, useState } from 'react'
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { ErroImagem, otimizarImagem, type OpcoesImagem } from './imagens'

/** Estado de uma imagem no formulário: a atual (URL) ou uma nova ainda não enviada. */
export interface ValorImagem {
  url: string | null
  /** Nova imagem já otimizada, enviada ao salvar */
  novo?: Blob
  previa?: string
}

interface Props {
  rotulo: string
  valor: ValorImagem
  aoMudar: (v: ValorImagem) => void
  opcoes: OpcoesImagem
  dica?: string
  proporcao?: string // ex.: "4 / 3"
}

export function CampoImagem({ rotulo, valor, aoMudar, opcoes, dica, proporcao = '4 / 3' }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const src = valor.previa ?? valor.url

  // Libera a memória da pré-visualização
  useEffect(() => () => {
    if (valor.previa) URL.revokeObjectURL(valor.previa)
  }, [valor.previa])

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    setErro(null)
    setProcessando(true)
    try {
      const blob = await otimizarImagem(arquivo, opcoes)
      aoMudar({ url: valor.url, novo: blob, previa: URL.createObjectURL(blob) })
    } catch (e) {
      setErro(e instanceof ErroImagem ? e.message : 'Não foi possível usar esta imagem. Tente outra foto.')
    } finally {
      setProcessando(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="adm-campo adm-imagem">
      <span className="adm-imagem__rotulo" id={`${id}-rotulo`}>
        {rotulo}
      </span>
      <div
        className={`adm-imagem__area ${src ? 'tem' : ''}`}
        style={{ aspectRatio: proporcao }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void escolher(e.dataTransfer.files[0])
        }}
      >
        {src ? (
          <img src={src} alt={`Pré-visualização: ${rotulo}`} />
        ) : (
          <button type="button" className="adm-imagem__vazia" onClick={() => input.current?.click()} aria-describedby={`${id}-rotulo`}>
            <ImagePlus size={28} />
            <span>Toque para escolher uma foto</span>
            <small>do celular ou do computador</small>
          </button>
        )}
        {processando && <div className="adm-imagem__processando">Otimizando…</div>}
        {valor.novo && <span className="adm-imagem__nova">Nova · será salva</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/*"
        className="sr-only"
        tabIndex={-1}
        aria-labelledby={`${id}-rotulo`}
        onChange={(e) => void escolher(e.target.files?.[0])}
      />
      {src && (
        <div className="adm-imagem__acoes">
          <button type="button" className="adm-btn adm-btn--claro" onClick={() => input.current?.click()} disabled={processando}>
            <RefreshCw size={16} /> Trocar foto
          </button>
          <button type="button" className="adm-btn adm-btn--texto adm-btn--perigo-texto" onClick={() => aoMudar({ url: null })} disabled={processando}>
            <Trash2 size={16} /> Remover
          </button>
        </div>
      )}
      {erro ? (
        <span className="adm-campo__erro" role="alert">
          {erro}
        </span>
      ) : (
        dica && <span className="adm-campo__dica">{dica}</span>
      )}
    </div>
  )
}
