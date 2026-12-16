import { Clock, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
import { linkTelefone } from '../lib/format'
import { agoraNaLoja, tabelaHorarios } from '../lib/horario'
import { linkWhatsApp } from '../lib/whatsapp'
import { useDados } from '../store/dados'
import { Blocos } from './Blocos'
import { IconeInstagram, IconeWhatsApp } from './Icones'
import { Logo } from './Logo'
import { Status } from './Topo'

const linkInstagram = (u: string) => `https://instagram.com/${u}`

export function ComoPedir() {
  const { config } = useDados()
  const max = Math.max(1, ...config.cardapio.tamanhos.map((t) => t.maxSabores))
  const passos = [
    { n: '01', t: 'Escolha', d: `Tamanho, até ${max} sabores e a borda. O preço aparece na hora.` },
    { n: '02', t: 'Informe', d: 'Endereço e forma de pagamento. Seus dados ficam salvos para a próxima.' },
    { n: '03', t: 'Envie', d: 'O pedido chega pronto no nosso WhatsApp. É só confirmar.' },
  ]
  return (
    <section className="secao como" id="como-pedir" aria-labelledby="titulo-como">
      <div className="container">
        <header className="titulo-secao revelar">
          <h2 id="titulo-como">
            Pedir é <em>rapidinho</em>
          </h2>
        </header>
        <ol className="como__lista">
          {passos.map((p, i) => (
            <li key={p.n} className="revelar" style={{ transitionDelay: `${i * 90}ms` }}>
              <span className="como__n">{p.n}</span>
              <h3>{p.t}</h3>
              <p>{p.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Tampa() {
  const { config } = useDados()
  const t = config.aparencia.tampa
  if (!t.ativo) return null
  return (
    <section className="tampa" aria-labelledby="titulo-tampa">
      <div className="container tampa__in revelar">
        <div className="tampa__octogono" aria-hidden="true">
          <span>?</span>
        </div>
        <div className="tampa__texto">
          <Blocos partes={['TAM', 'PA', ' PRE', 'MI', 'ADA']} claro />
          <h2 id="titulo-tampa">{t.titulo}</h2>
          <p>{t.texto}</p>
          {config.contato.instagram && (
            <a className="btn btn--claro" href={linkInstagram(config.contato.instagram)} target="_blank" rel="noopener noreferrer">
              <IconeInstagram size={18} /> Ver no Instagram
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

/** Título com a última parte em letra cursiva: "Pizza de família, do jeito de Palotina". */
function TituloComDestaque({ texto }: { texto: string }) {
  const i = texto.lastIndexOf(',')
  if (i < 0) return <>{texto}</>
  return (
    <>
      {texto.slice(0, i + 1)} <em>{texto.slice(i + 1).trim()}</em>
    </>
  )
}

export function Sobre() {
  const { config } = useDados()
  const s = config.aparencia.sobre
  const imagem = s.imagemUrl || '/img/fachada.webp'
  return (
    <section className="secao sobre" id="sobre" aria-labelledby="titulo-sobre">
      <div className="container sobre__grid">
        <figure className="sobre__foto revelar">
          <img src={imagem} alt={`Foto da ${config.loja.nome}`} loading="lazy" width={435} height={581} />
          <figcaption>
            {config.endereco.bairro} · {config.endereco.cidade}
          </figcaption>
        </figure>
        <div className="sobre__texto revelar">
          <header className="titulo-secao">
            <h2 id="titulo-sobre">
              <TituloComDestaque texto={s.titulo} />
            </h2>
          </header>
          {s.texto && <p>{s.texto}</p>}
          {s.citacao && (
            <blockquote className="sobre__recado">
              <p>“{s.citacao}”</p>
              {s.citacaoAutor && <cite>{s.citacaoAutor}</cite>}
            </blockquote>
          )}
          {config.contato.instagram && (
            <a className="link link--forte" href={linkInstagram(config.contato.instagram)} target="_blank" rel="noopener noreferrer">
              <IconeInstagram size={17} /> @{config.contato.instagram}
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

export function Contato() {
  const { config } = useDados()
  const hoje = agoraNaLoja(config.fusoHorario).dia
  const e = config.endereco
  const tel = config.contato.telefoneExibicao
  return (
    <section className="secao contato" id="contato" aria-labelledby="titulo-contato">
      <div className="container">
        <header className="titulo-secao revelar">
          <h2 id="titulo-contato">
            Horários <em>e contato</em>
          </h2>
          <Status />
        </header>
        <div className="contato__grid">
          <div className="contato__card revelar">
            <h3>
              <Clock size={18} /> Funcionamento
            </h3>
            <table className="horarios">
              <caption className="sr-only">Horário de funcionamento</caption>
              <tbody>
                {tabelaHorarios(config).map((h) => (
                  <tr key={h.dia} className={h.dia === hoje ? 'hoje' : ''}>
                    <th scope="row">
                      {h.nome}
                      {h.dia === hoje && <span className="horarios__hoje">hoje</span>}
                    </th>
                    <td>{h.texto}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="contato__card revelar">
            <h3>
              <MapPin size={18} /> Onde estamos
            </h3>
            <address>
              {e.logradouro}
              <br />
              {e.bairro} · {e.cidade} – {e.uf}
              {e.cep && (
                <>
                  <br />
                  CEP {e.cep}
                </>
              )}
            </address>
            <a className="btn btn--claro" href={e.mapsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation size={17} /> Como chegar
            </a>
          </div>
          <div className="contato__card contato__card--escuro revelar">
            <h3>
              <MessageCircle size={18} /> Fale com a gente
            </h3>
            {tel && (
              <a className="contato__tel" href={linkTelefone(tel)}>
                {tel}
              </a>
            )}
            <div className="contato__botoes">
              <a
                className="btn btn--verde"
                href={linkWhatsApp(config.contato.whatsapp, `Olá! Vim pelo site da ${config.loja.nome}.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IconeWhatsApp size={18} /> WhatsApp
              </a>
              {tel && (
                <a className="btn btn--claro" href={linkTelefone(tel)}>
                  <Phone size={17} /> Ligar
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Rodape() {
  const { config } = useDados()
  return (
    <footer className="rodape">
      <div className="container rodape__in">
        <div className="rodape__marca">
          <Logo claro nome={config.loja.nome} imagem={config.aparencia.logoUrl || undefined} />
          <Blocos partes={['DE', 'LIV', 'ERY']} claro />
        </div>
        <nav aria-label="Rodapé" className="rodape__nav">
          <a href="#cardapio">Cardápio</a>
          <a href="#como-pedir">Como pedir</a>
          <a href="#contato">Horários</a>
          {config.contato.instagram && (
            <a href={linkInstagram(config.contato.instagram)} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
          {config.contato.facebook && (
            <a href={config.contato.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
          )}
          <a href={linkWhatsApp(config.contato.whatsapp)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </nav>
        <p className="rodape__legal">
          © {new Date().getFullYear()} {config.loja.nome} · {config.endereco.cidade} – {config.endereco.uf}
        </p>
      </div>
    </footer>
  )
}
