import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

/**
 * Dados estruturados (SEO) iniciais, gerados de src/dados/padrao.json.
 * No navegador, o site substitui pelos dados atuais vindos do banco.
 */
function dadosEstruturados(): Plugin {
  const { config } = JSON.parse(readFileSync(new URL('./src/dados/padrao.json', import.meta.url), 'utf8'))
  const dias = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const json = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: config.loja.nome,
    servesCuisine: 'Pizza',
    telephone: config.contato.telefoneExibicao,
    address: {
      '@type': 'PostalAddress',
      streetAddress: config.endereco.logradouro,
      addressLocality: config.endereco.cidade,
      addressRegion: config.endereco.uf,
      postalCode: config.endereco.cep,
      addressCountry: 'BR',
    },
    sameAs: [`https://instagram.com/${config.contato.instagram}`],
    openingHoursSpecification: Object.entries(config.horarios as Record<string, { abre: string; fecha: string }[]>).flatMap(([d, turnos]) =>
      turnos.map((t) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: dias[Number(d)], opens: t.abre, closes: t.fecha })),
    ),
  }
  return {
    name: 'dados-estruturados',
    transformIndexHtml: (html) =>
      html.replace('<!--json-ld-->', `<script type="application/ld+json">${JSON.stringify(json)}</script>`),
  }
}

export default defineConfig({
  plugins: [react(), dadosEstruturados()],
})
