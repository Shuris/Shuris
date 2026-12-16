import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { CampoImagem, type ValorImagem } from '../CampoImagem'
import { resolverImagem } from '../dados'
import { caminhoDaUrl, removerImagem } from '../imagens'
import { BarraSalvar, ErroValidacao, useRascunhoConfig } from '../rascunho'
import { CabecalhoPagina, Campo, Cartao, Interruptor } from '../ui'

type Chave = 'logo' | 'banner' | 'sobre'

export function PaginaAparencia() {
  const { rascunho: c, setRascunho, alterado, salvando, salvar, desfazer } = useRascunhoConfig()
  const urls = { logo: c.aparencia.logoUrl, banner: c.aparencia.bannerUrl, sobre: c.aparencia.sobre.imagemUrl }
  const [imgs, setImgs] = useState<Record<Chave, ValorImagem>>(() => ({
    logo: { url: urls.logo || null },
    banner: { url: urls.banner || null },
    sobre: { url: urls.sobre || null },
  }))
  const [erroNome, setErroNome] = useState<string | null>(null)
  const imgsAlteradas = (Object.keys(imgs) as Chave[]).some((k) => imgs[k].novo || (imgs[k].url ?? '') !== urls[k])

  const loja = (campos: Partial<typeof c.loja>) => setRascunho((x) => ({ ...x, loja: { ...x.loja, ...campos } }))
  const ap = (campos: Partial<typeof c.aparencia>) => setRascunho((x) => ({ ...x, aparencia: { ...x.aparencia, ...campos } }))
  const sobre = (campos: Partial<typeof c.aparencia.sobre>) => ap({ sobre: { ...c.aparencia.sobre, ...campos } })
  const tampa = (campos: Partial<typeof c.aparencia.tampa>) => ap({ tampa: { ...c.aparencia.tampa, ...campos } })

  async function aoSalvar() {
    const antigos: string[] = []
    const ok = await salvar(async (r) => {
      if (!r.loja.nome.trim()) {
        setErroNome('O nome da loja não pode ficar vazio.')
        throw new ErroValidacao('Confira o nome da loja.')
      }
      const final = structuredClone(r)
      const res: Record<Chave, string> = { logo: '', banner: '', sobre: '' }
      for (const k of Object.keys(imgs) as Chave[]) {
        const v = await resolverImagem(imgs[k], 'site')
        res[k] = v.url ?? ''
        const velho = caminhoDaUrl(urls[k])
        if (velho && velho !== caminhoDaUrl(res[k])) antigos.push(velho)
      }
      final.aparencia.logoUrl = res.logo
      final.aparencia.bannerUrl = res.banner
      final.aparencia.sobre.imagemUrl = res.sobre
      setImgs({ logo: { url: res.logo || null }, banner: { url: res.banner || null }, sobre: { url: res.sobre || null } })
      return final
    })
    if (ok) for (const p of antigos) await removerImagem(p)
  }

  function aoDesfazer() {
    desfazer()
    setErroNome(null)
    setImgs({ logo: { url: urls.logo || null }, banner: { url: urls.banner || null }, sobre: { url: urls.sobre || null } })
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Aparência do site"
        descricao="Nome, imagens e textos da página inicial. Os textos têm limite de tamanho para o layout continuar bonito no celular."
        acoes={
          <a className="adm-btn adm-btn--claro" href="/" target="_blank" rel="noopener">
            <ExternalLink size={17} /> Ver o site
          </a>
        }
      />

      <div className="adm-form-grade">
        <div className="adm-form-col">
          <Cartao titulo="Identidade">
            <Campo rotulo="Nome da loja" erro={erroNome} dica={`${c.loja.nome.length}/40`}>
              {(id, a) => <input id={id} value={c.loja.nome} maxLength={40} onChange={(e) => (setErroNome(null), loja({ nome: e.target.value }))} {...a} />}
            </Campo>
            <Campo rotulo="Frase de destaque (slogan)" opcional dica={`${c.loja.slogan.length}/120 · aparece no topo da página inicial`}>
              {(id, a) => <input id={id} value={c.loja.slogan} maxLength={120} onChange={(e) => loja({ slogan: e.target.value })} {...a} />}
            </Campo>
            <Campo rotulo="Descrição da loja" opcional dica={`${c.loja.descricao.length}/300 · usada também no Google e ao compartilhar o link`}>
              {(id, a) => <textarea id={id} rows={3} value={c.loja.descricao} maxLength={300} onChange={(e) => loja({ descricao: e.target.value })} {...a} />}
            </Campo>
          </Cartao>

          <Cartao titulo="Seção “Sobre”">
            <Campo rotulo="Título" dica={`${c.aparencia.sobre.titulo.length}/70 · o trecho depois da última vírgula ganha destaque`}>
              {(id, a) => <input id={id} value={c.aparencia.sobre.titulo} maxLength={70} onChange={(e) => sobre({ titulo: e.target.value })} {...a} />}
            </Campo>
            <Campo rotulo="Texto" dica={`${c.aparencia.sobre.texto.length}/600`}>
              {(id, a) => <textarea id={id} rows={5} value={c.aparencia.sobre.texto} maxLength={600} onChange={(e) => sobre({ texto: e.target.value })} {...a} />}
            </Campo>
            <div className="adm-linha-2">
              <Campo rotulo="Frase em destaque" opcional dica={`${c.aparencia.sobre.citacao.length}/160`}>
                {(id, a) => <textarea id={id} rows={2} value={c.aparencia.sobre.citacao} maxLength={160} onChange={(e) => sobre({ citacao: e.target.value })} {...a} />}
              </Campo>
              <Campo rotulo="Autor da frase" opcional>
                {(id, a) => <input id={id} value={c.aparencia.sobre.citacaoAutor} maxLength={80} onChange={(e) => sobre({ citacaoAutor: e.target.value })} {...a} />}
              </Campo>
            </div>
            <CampoImagem
              rotulo="Foto da seção"
              valor={imgs.sobre}
              aoMudar={(v) => setImgs((x) => ({ ...x, sobre: v }))}
              opcoes={{ max: 1000 }}
              proporcao="3 / 4"
              dica="Foto vertical. Sem foto, o site usa a imagem da fachada."
            />
          </Cartao>

          <Cartao titulo="Promoção “Tampa premiada”">
            <Interruptor ligado={c.aparencia.tampa.ativo} aoMudar={(v) => tampa({ ativo: v })} rotulo="Mostrar a seção no site" />
            {c.aparencia.tampa.ativo && (
              <>
                <Campo rotulo="Título" dica={`${c.aparencia.tampa.titulo.length}/60`}>
                  {(id, a) => <input id={id} value={c.aparencia.tampa.titulo} maxLength={60} onChange={(e) => tampa({ titulo: e.target.value })} {...a} />}
                </Campo>
                <Campo rotulo="Texto" dica={`${c.aparencia.tampa.texto.length}/300 · explique a regra da promoção`}>
                  {(id, a) => <textarea id={id} rows={3} value={c.aparencia.tampa.texto} maxLength={300} onChange={(e) => tampa({ texto: e.target.value })} {...a} />}
                </Campo>
              </>
            )}
          </Cartao>
        </div>

        <div className="adm-form-col">
          <Cartao titulo="Logo">
            <CampoImagem
              rotulo="Logo"
              valor={imgs.logo}
              aoMudar={(v) => setImgs((x) => ({ ...x, logo: v }))}
              opcoes={{ max: 600, transparencia: true, qualidade: 0.9 }}
              proporcao="2 / 1"
              dica="De preferência PNG com fundo transparente. Sem logo, o site mostra o nome com o chapéu de chef."
            />
          </Cartao>
          <Cartao titulo="Imagem principal">
            <CampoImagem
              rotulo="Foto da página inicial"
              valor={imgs.banner}
              aoMudar={(v) => setImgs((x) => ({ ...x, banner: v }))}
              opcoes={{ max: 1400 }}
              proporcao="4 / 5"
              dica="Foto vertical de pizza. Sem imagem, o site usa a foto atual."
            />
          </Cartao>
          <Cartao titulo="Aviso de proposta">
            <Interruptor
              ligado={c.aparencia.faixaDemo}
              aoMudar={(v) => ap({ faixaDemo: v })}
              rotulo="Mostrar faixa “Proposta de site”"
              descricao="Desligue depois de conferir cardápio e preços: a faixa avisa que os dados são ilustrativos."
            />
          </Cartao>
        </div>
      </div>

      <BarraSalvar alterado={alterado || imgsAlteradas} salvando={salvando} aoSalvar={() => void aoSalvar()} aoDesfazer={aoDesfazer} />
    </>
  )
}
