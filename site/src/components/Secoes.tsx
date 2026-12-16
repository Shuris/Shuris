import { Clock, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react'
import { IconeInstagram, IconeWhatsApp } from './Icones'
import { loja } from '../data/loja'
import { agoraNaLoja, tabelaHorarios } from '../lib/horario'
import { linkWhatsApp } from '../lib/whatsapp'
import { Blocos } from './Blocos'
import { Logo } from './Logo'
import { Status } from './Topo'

export function ComoPedir() {
  const passos = [
    { n: '01', t: 'Escolha', d: 'Tamanho, até 3 sabores e a borda. O preço aparece na hora.' },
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
  return (
    <section className="tampa" aria-labelledby="titulo-tampa">
      <div className="container tampa__in revelar">
        <div className="tampa__octogono" aria-hidden="true">
          <span>?</span>
        </div>
        <div className="tampa__texto">
          <Blocos partes={['TAM', 'PA', ' PRE', 'MI', 'ADA']} claro />
          <h2 id="titulo-tampa">Abriu a caixa? Olha a tampa.</h2>
          <p>
            De vez em quando, a tampa da sua pizza vem premiada. Fique de olho nas nossas redes para saber as regras e os
            prêmios da vez.
          </p>
          <a className="btn btn--claro" href={`https://instagram.com/${loja.contato.instagram}`} target="_blank" rel="noopener noreferrer">
            <IconeInstagram size={18} /> Ver no Instagram
          </a>
        </div>
      </div>
    </section>
  )
}

export function Sobre() {
  return (
    <section className="secao sobre" id="sobre" aria-labelledby="titulo-sobre">
      <div className="container sobre__grid">
        <figure className="sobre__foto revelar">
          <img src="/img/fachada.webp" alt="Letreiro em neon vermelho e verde da Pizza do Banana" loading="lazy" width={435} height={581} />
          <figcaption>Bela Vista · {loja.cidade}</figcaption>
        </figure>
        <div className="sobre__texto revelar">
          <header className="titulo-secao">
            <h2 id="titulo-sobre">
              Pizza de família, <em>do jeito de Palotina</em>
            </h2>
          </header>
          <p>
            A Pizza do Banana nasceu para ser a parte boa da noite: pizza bem servida, em tamanhos que dão pra dividir com a
            casa inteira e sabores que fazem a mesa discutir qual vai ser a próxima.
          </p>
          <blockquote className="sobre__recado">
            <p>“Vou te mandar tantos clientes que será impossível não saber que fui eu.”</p>
            <cite>Ass.: Deus — recado pendurado na nossa fachada</cite>
          </blockquote>
          <a className="link link--forte" href={`https://instagram.com/${loja.contato.instagram}`} target="_blank" rel="noopener noreferrer">
            <IconeInstagram size={17} /> @{loja.contato.instagram}
          </a>
        </div>
      </div>
    </section>
  )
}

export function Contato() {
  const hoje = agoraNaLoja().dia
  const e = loja.endereco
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
                {tabelaHorarios().map((h) => (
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
              <br />
              CEP {e.cep}
            </address>
            <a className="btn btn--claro" href={e.mapsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation size={17} /> Como chegar
            </a>
          </div>
          <div className="contato__card contato__card--escuro revelar">
            <h3>
              <MessageCircle size={18} /> Fale com a gente
            </h3>
            <a className="contato__tel" href={`tel:+${loja.contato.whatsapp}`}>
              {loja.contato.telefoneExibicao}
            </a>
            <div className="contato__botoes">
              <a className="btn btn--verde" href={linkWhatsApp('Olá! Vim pelo site da Pizza do Banana.')} target="_blank" rel="noopener noreferrer">
                <IconeWhatsApp size={18} /> WhatsApp
              </a>
              <a className="btn btn--claro" href={`tel:+${loja.contato.whatsapp}`}>
                <Phone size={17} /> Ligar
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Rodape() {
  return (
    <footer className="rodape">
      <div className="container rodape__in">
        <div className="rodape__marca">
          <Logo claro />
          <Blocos partes={['DE', 'LIV', 'ERY']} claro />
        </div>
        <nav aria-label="Rodapé" className="rodape__nav">
          <a href="#cardapio">Cardápio</a>
          <a href="#como-pedir">Como pedir</a>
          <a href="#contato">Horários</a>
          <a href={`https://instagram.com/${loja.contato.instagram}`} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </nav>
        <p className="rodape__legal">
          © {new Date().getFullYear()} {loja.nome} · {loja.endereco.cidade} – {loja.endereco.uf}
        </p>
      </div>
    </footer>
  )
}
