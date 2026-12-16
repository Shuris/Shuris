import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { loja } from './src/data/loja.ts'

/** Gera os dados estruturados (SEO) a partir de src/data/loja.ts. */
function dadosEstruturados(): Plugin {
  const dias = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const json = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: `${loja.nome} ${loja.cidade}`,
    servesCuisine: 'Pizza',
    telephone: `+${loja.contato.whatsapp}`,
    priceRange: 'R$ 60–140',
    image: '/img/og.jpg',
    address: {
      '@type': 'PostalAddress',
      streetAddress: loja.endereco.logradouro,
      addressLocality: loja.endereco.cidade,
      addressRegion: loja.endereco.uf,
      postalCode: loja.endereco.cep,
      addressCountry: 'BR',
    },
    sameAs: [`https://instagram.com/${loja.contato.instagram}`],
    openingHoursSpecification: Object.entries(loja.horarios as Record<string, { abre: string; fecha: string }[]>).flatMap(([d, turnos]) =>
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
