import { ArrowDown, Phone, Pizza } from 'lucide-react'
import { linkTelefone } from '../lib/format'
import { useDados } from '../store/dados'
import { useUi } from '../store/ui'
import { Blocos } from './Blocos'
import { Chapeu, partesNome } from './Logo'
import { Status } from './Topo'

export function Abertura() {
  const { config, categorias } = useDados()
  const { abrirMontador } = useUi()
  const { script, destaque } = partesNome(config.loja.nome)
  const temPizza = categorias.some((c) => c.tipo === 'pizza')
  const maxSabores = Math.max(1, ...config.cardapio.tamanhos.map((t) => t.maxSabores))
  const banner = config.aparencia.bannerUrl
  const cidade = config.endereco.cidade

  return (
    <section className="abertura" id="inicio" aria-labelledby="titulo-inicio">
      <div className="container abertura__grid">
        <div className="abertura__texto">
          <div className="abertura__selo">
            <Blocos partes={['DE', 'LIV', 'ERY']} />
            <span>
              {cidade} · {config.endereco.uf}
            </span>
          </div>

          <h1 id="titulo-inicio" className="abertura__titulo">
            <span className="abertura__chapeu" aria-hidden="true">
              <Chapeu size={46} />
            </span>
            {script && <span className="abertura__script">{script}</span>}
            <span className={`abertura__nome ${destaque.length > 7 ? 'abertura__nome--longo' : ''}`}>{destaque}</span>
            <span className="sr-only"> — delivery em {cidade}</span>
          </h1>

          {config.loja.slogan && <p className="abertura__slogan">{config.loja.slogan}</p>}

          <div className="abertura__ctas">
            <a href="#cardapio" className="btn btn--vermelho">
              Ver cardápio <ArrowDown size={18} />
            </a>
            {temPizza && (
              <button className="btn btn--claro" onClick={() => abrirMontador()}>
                <Pizza size={18} /> Monte sua pizza
              </button>
            )}
          </div>

          <div className="abertura__info">
            <Status />
            {config.contato.telefoneExibicao && (
              <a href={linkTelefone(config.contato.telefoneExibicao)} className="abertura__tel">
                <Phone size={15} /> {config.contato.telefoneExibicao}
              </a>
            )}
          </div>
        </div>

        <div className="abertura__foto">
          <div className="abertura__tampa">
            {banner ? (
              <img src={banner} width={950} height={1188} alt={`Pizza da ${config.loja.nome}`} fetchPriority="high" />
            ) : (
              <img
                src="/img/hero-950.webp"
                srcSet="/img/hero-560.webp 560w, /img/hero-950.webp 950w"
                sizes="(max-width: 900px) 90vw, 520px"
                width={950}
                height={1188}
                alt="Pizza grande dividida em três sabores na caixa da Pizza do Banana"
                fetchPriority="high"
              />
            )}
          </div>
          <svg className="abertura__carimbo" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <path id="circulo" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
            </defs>
            <circle cx="60" cy="60" r="58" />
            <text>
              <textPath href="#circulo" textLength="272" lengthAdjust="spacing">
                {`FATIA DE ALEGRIA • ${cidade.toUpperCase()} • ${config.endereco.uf} • `}
              </textPath>
            </text>
            <g transform="translate(44 42)" className="abertura__carimbo-chapeu">
              <path d="M9 19.5c-3.2-.6-5-3-5-5.6 0-3.1 2.6-5.6 5.8-5.4C11 5.9 13.3 4.5 16 4.5s5 1.4 6.2 4c3.2-.2 5.8 2.3 5.8 5.4 0 2.6-1.8 5-5 5.6V26H9v-6.5Z" />
              <path d="M9 22.5h14" />
            </g>
          </svg>
          {temPizza && maxSabores > 1 && (
            <p className="abertura__nota" aria-hidden="true">
              até {maxSabores} sabores <br />
              na mesma pizza
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
