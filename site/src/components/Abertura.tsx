import { ArrowDown, Pizza, Phone } from 'lucide-react'
import { loja } from '../data/loja'
import { useUi } from '../store/ui'
import { Blocos } from './Blocos'
import { Chapeu } from './Logo'
import { Status } from './Topo'

export function Abertura() {
  const { abrirMontador } = useUi()
  return (
    <section className="abertura" id="inicio" aria-labelledby="titulo-inicio">
      <div className="container abertura__grid">
        <div className="abertura__texto">
          <div className="abertura__selo">
            <Blocos partes={['DE', 'LIV', 'ERY']} />
            <span>
              {loja.cidade} · {loja.uf}
            </span>
          </div>

          <h1 id="titulo-inicio" className="abertura__titulo">
            <span className="abertura__chapeu" aria-hidden="true">
              <Chapeu size={46} />
            </span>
            <span className="abertura__script">Pizza do</span>
            <span className="abertura__nome">Banana</span>
            <span className="sr-only"> — delivery de pizza em {loja.cidade}</span>
          </h1>

          <p className="abertura__slogan">
            A fatia de alegria que faltava na sua <span>noite em {loja.cidade}.</span>
          </p>

          <div className="abertura__ctas">
            <a href="#cardapio" className="btn btn--vermelho">
              Ver cardápio <ArrowDown size={18} />
            </a>
            <button className="btn btn--claro" onClick={() => abrirMontador()}>
              <Pizza size={18} /> Monte sua pizza
            </button>
          </div>

          <div className="abertura__info">
            <Status />
            <a href={`tel:+${loja.contato.whatsapp}`} className="abertura__tel">
              <Phone size={15} /> {loja.contato.telefoneExibicao}
            </a>
          </div>
        </div>

        <div className="abertura__foto">
          <div className="abertura__tampa">
            <img
              src="/img/hero-950.webp"
              srcSet="/img/hero-560.webp 560w, /img/hero-950.webp 950w"
              sizes="(max-width: 900px) 90vw, 520px"
              width={950}
              height={1188}
              alt="Pizza grande dividida em três sabores — calabresa, batata palha e chocolate com morango — na caixa da Pizza do Banana"
              fetchPriority="high"
            />
          </div>
          <svg className="abertura__carimbo" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <path id="circulo" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
            </defs>
            <circle cx="60" cy="60" r="58" />
            <text>
              <textPath href="#circulo" textLength="272" lengthAdjust="spacing">FATIA DE ALEGRIA • PALOTINA • PR • </textPath>
            </text>
            <g transform="translate(44 42) scale(1)" className="abertura__carimbo-chapeu">
              <path d="M9 19.5c-3.2-.6-5-3-5-5.6 0-3.1 2.6-5.6 5.8-5.4C11 5.9 13.3 4.5 16 4.5s5 1.4 6.2 4c3.2-.2 5.8 2.3 5.8 5.4 0 2.6-1.8 5-5 5.6V26H9v-6.5Z" />
              <path d="M9 22.5h14" />
            </g>
          </svg>
          <p className="abertura__nota" aria-hidden="true">
            até 3 sabores <br />
            na mesma pizza
          </p>
        </div>
      </div>
    </section>
  )
}
