import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Loader2, X } from 'lucide-react'

/* --- Avisos (toasts) ------------------------------------------------------ */

interface Toast {
  id: number
  texto: string
  tipo: 'ok' | 'erro'
}
const ToastCtx = createContext<(texto: string, tipo?: 'ok' | 'erro') => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([])
  const mostrar = useCallback((texto: string, tipo: 'ok' | 'erro' = 'ok') => {
    const id = Date.now() + Math.random()
    setLista((l) => [...l.slice(-2), { id, texto, tipo }])
    window.setTimeout(() => setLista((l) => l.filter((t) => t.id !== id)), tipo === 'erro' ? 6000 : 3000)
  }, [])
  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      <div className="adm-toasts" aria-live="polite">
        {lista.map((t) => (
          <div key={t.id} className={`adm-toast adm-toast--${t.tipo}`} role={t.tipo === 'erro' ? 'alert' : 'status'}>
            {t.tipo === 'ok' ? <Check size={17} strokeWidth={3} /> : <AlertTriangle size={17} />}
            {t.texto}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/* --- Confirmação ---------------------------------------------------------- */

interface PedidoConfirmacao {
  titulo: string
  texto?: ReactNode
  confirmar?: string
  perigo?: boolean
  resolver: (ok: boolean) => void
}
const ConfirmarCtx = createContext<(p: Omit<PedidoConfirmacao, 'resolver'>) => Promise<boolean>>(async () => false)

export function ConfirmarProvider({ children }: { children: ReactNode }) {
  const [pedido, setPedido] = useState<PedidoConfirmacao | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  const confirmar = useCallback(
    (p: Omit<PedidoConfirmacao, 'resolver'>) => new Promise<boolean>((resolver) => setPedido({ ...p, resolver })),
    [],
  )
  useEffect(() => {
    if (pedido && ref.current && !ref.current.open) ref.current.showModal()
  }, [pedido])
  const responder = (ok: boolean) => {
    pedido?.resolver(ok)
    ref.current?.close()
    setPedido(null)
  }
  return (
    <ConfirmarCtx.Provider value={confirmar}>
      {children}
      <dialog
        ref={ref}
        className="adm-confirmar"
        aria-labelledby="adm-confirmar-titulo"
        onCancel={(e) => {
          e.preventDefault()
          responder(false)
        }}
      >
        {pedido && (
          <>
            <h2 id="adm-confirmar-titulo">{pedido.titulo}</h2>
            {pedido.texto && <div className="adm-confirmar__texto">{pedido.texto}</div>}
            <div className="adm-confirmar__botoes">
              <Botao variante="claro" onClick={() => responder(false)} autoFocus>
                Cancelar
              </Botao>
              <Botao variante={pedido.perigo ? 'perigo' : 'principal'} onClick={() => responder(true)}>
                {pedido.confirmar ?? 'Confirmar'}
              </Botao>
            </div>
          </>
        )}
      </dialog>
    </ConfirmarCtx.Provider>
  )
}

export const useConfirmar = () => useContext(ConfirmarCtx)

/* --- Elementos ------------------------------------------------------------ */

type BotaoProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'principal' | 'claro' | 'perigo' | 'texto'
  carregando?: boolean
  icone?: ReactNode
}

export function Botao({ variante = 'principal', carregando, icone, children, className = '', disabled, ...resto }: BotaoProps) {
  return (
    <button
      type="button"
      className={`adm-btn adm-btn--${variante} ${className}`}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...resto}
    >
      {carregando ? <Loader2 size={17} className="girando" aria-hidden="true" /> : icone}
      {children}
    </button>
  )
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="adm-carregando" role="status">
      <Loader2 size={22} className="girando" aria-hidden="true" /> {texto}
    </div>
  )
}

export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="adm-cab">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {acoes && <div className="adm-cab__acoes">{acoes}</div>}
    </header>
  )
}

export function Cartao({ titulo, descricao, children, className = '' }: { titulo?: string; descricao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`adm-cartao ${className}`}>
      {titulo && (
        <header className="adm-cartao__cab">
          <h2>{titulo}</h2>
          {descricao && <p>{descricao}</p>}
        </header>
      )}
      {children}
    </section>
  )
}

interface CampoProps {
  rotulo: string
  dica?: ReactNode
  erro?: string | null
  opcional?: boolean
  className?: string
  children: (id: string, attrs: { 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode
}

/** Campo com rótulo, dica e erro acessíveis. */
export function Campo({ rotulo, dica, erro, opcional, className = '', children }: CampoProps) {
  const id = useId()
  const desc = [dica ? `${id}-dica` : '', erro ? `${id}-erro` : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className={`adm-campo ${erro ? 'adm-campo--erro' : ''} ${className}`}>
      <label htmlFor={id}>
        {rotulo} {opcional && <small>(opcional)</small>}
      </label>
      {children(id, { 'aria-invalid': erro ? true : undefined, 'aria-describedby': desc })}
      {dica && !erro && (
        <span className="adm-campo__dica" id={`${id}-dica`}>
          {dica}
        </span>
      )}
      {erro && (
        <span className="adm-campo__erro" id={`${id}-erro`}>
          {erro}
        </span>
      )}
    </div>
  )
}

export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  descricao,
  disabled,
  compacto,
}: {
  ligado: boolean
  aoMudar: (v: boolean) => void
  rotulo: string
  descricao?: string
  disabled?: boolean
  compacto?: boolean
}) {
  return (
    <label className={`adm-switch ${compacto ? 'adm-switch--compacto' : ''} ${disabled ? 'adm-switch--off' : ''}`}>
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} disabled={disabled} />
      <span className="adm-switch__trilho" aria-hidden="true" />
      <span className={compacto ? 'sr-only' : 'adm-switch__txt'}>
        <strong>{rotulo}</strong>
        {descricao && <small>{descricao}</small>}
      </span>
    </label>
  )
}

/** Converte texto digitado ("32,90", "R$ 32.90") em número; vazio = null. */
export function lerPreco(v: string): number | null {
  const limpo = v.replace(/[^\d,.]/g, '')
  if (!limpo) return null
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  const n = Number(normal)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

export const precoParaTexto = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : n.toFixed(2).replace('.', ',')

/** Campo de preço com prefixo R$ (aceita vírgula). Guarda o texto até sair do campo. */
export function EntradaPreco({
  valor,
  aoMudar,
  id,
  placeholder,
  ...attrs
}: {
  valor: number | null
  aoMudar: (n: number | null) => void
  id?: string
  placeholder?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-label'?: string
}) {
  const [texto, setTexto] = useState(precoParaTexto(valor))
  const [focado, setFocado] = useState(false)
  const exibido = focado ? texto : precoParaTexto(valor)
  return (
    <div className="adm-preco">
      <span aria-hidden="true">R$</span>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder ?? '0,00'}
        value={exibido}
        onFocus={() => {
          setTexto(precoParaTexto(valor))
          setFocado(true)
        }}
        onBlur={() => setFocado(false)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d,.]/g, '')
          setTexto(t)
          const n = lerPreco(t)
          aoMudar(n === null || Number.isNaN(n) ? null : n)
        }}
        {...attrs}
      />
    </div>
  )
}

export function Selo({ tipo, children }: { tipo: 'ok' | 'off' | 'alerta' | 'info' | 'promo'; children: ReactNode }) {
  return <span className={`adm-selo adm-selo--${tipo}`}>{children}</span>
}

export function BotaoFechar({ onClick, rotulo = 'Fechar' }: { onClick: () => void; rotulo?: string }) {
  return (
    <button type="button" className="adm-icone" onClick={onClick} aria-label={rotulo}>
      <X size={20} />
    </button>
  )
}

/** Mensagem de erro amigável a partir de erros do Supabase. */
export function mensagemErro(e: unknown): string {
  const err = e as { message?: string; code?: string; status?: number }
  const m = err?.message ?? ''
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sem conexão com a internet. Verifique e tente de novo.'
  if (err?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'Sua conta não tem permissão para esta alteração.'
  if (err?.code === '23503') return 'Este item está em uso e não pode ser excluído.'
  if (err?.code === 'PGRST301' || /JWT/i.test(m)) return 'Sua sessão expirou. Entre novamente.'
  if (/Payload too large|exceeded the maximum/i.test(m)) return 'A imagem é grande demais.'
  if (/mime type/i.test(m)) return 'Formato de imagem não aceito. Use JPG, PNG ou WebP.'
  return m ? `Não foi possível salvar: ${m}` : 'Algo deu errado. Tente de novo.'
}

/** Janela modal acessível (usa <dialog> nativo: foco preso, Esc fecha). */
export function Modal({ aberto, aoFechar, titulo, children, rodape }: { aberto: boolean; aoFechar: () => void; titulo: string; children: ReactNode; rodape?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])
  return (
    <dialog
      ref={ref}
      className="adm-modal"
      aria-labelledby="adm-modal-titulo"
      onCancel={(e) => {
        e.preventDefault()
        aoFechar()
      }}
    >
      {aberto && (
        <>
          <header className="adm-modal__cab">
            <h2 id="adm-modal-titulo">{titulo}</h2>
            <BotaoFechar onClick={aoFechar} />
          </header>
          <div className="adm-modal__corpo">{children}</div>
          {rodape && <footer className="adm-modal__rodape">{rodape}</footer>}
        </>
      )}
    </dialog>
  )
}
