import { useEffect, useState } from 'react'
import { Clock, ExternalLink, Plus, Receipt, Store, Tag, UtensilsCrossed } from 'lucide-react'
import { moeda } from '../../lib/format'
import { statusLoja } from '../../lib/horario'
import { supabase } from '../../lib/supabase'
import { useAdmin } from '../dados'
import { link } from '../rota'
import { CabecalhoPagina, Cartao, Selo } from '../ui'

interface ResumoPedidos {
  hoje: number
  totalHoje: number
  novos: number
}

export function VisaoGeral() {
  const { config, produtos, categorias } = useAdmin()
  const [pedidos, setPedidos] = useState<ResumoPedidos | null>(null)
  const status = statusLoja(config)

  useEffect(() => {
    if (!supabase || !config.pedidos.registrar) return
    const inicio = new Date()
    inicio.setHours(0, 0, 0, 0)
    Promise.all([
      supabase.from('pedidos').select('total, status').gte('criado_em', inicio.toISOString()).neq('status', 'cancelado'),
      supabase.from('pedidos').select('id', { count: 'exact', head: true }).eq('status', 'novo'),
    ]).then(([hoje, novos]) => {
      if (hoje.error || novos.error) return
      setPedidos({
        hoje: hoje.data.length,
        totalHoje: hoje.data.reduce((s, p) => s + Number(p.total), 0),
        novos: novos.count ?? 0,
      })
    })
  }, [config.pedidos.registrar])

  const noSite = produtos.filter((p) => p.ativo).length
  const indisponiveis = produtos.filter((p) => p.ativo && !p.disponivel)
  const promocoes = produtos.filter((p) => p.ativo && (p.precoPromocional !== null || Object.keys(p.precosPromocionais).length > 0))
  const hora = new Date().getHours()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <>
      <CabecalhoPagina
        titulo={`${saudacao}!`}
        descricao={
          <>
            Pelo horário cadastrado, a loja está{' '}
            <Selo tipo={status.aberto ? 'ok' : 'off'}>
              {status.aberto ? 'aberta' : 'fechada'}
              {status.detalhe && ` · ${status.detalhe}`}
            </Selo>
          </>
        }
        acoes={
          <a className="adm-btn adm-btn--claro" href="/" target="_blank" rel="noopener">
            <ExternalLink size={17} /> Ver o site
          </a>
        }
      />

      <div className="adm-numeros">
        <a {...link('/admin/cardapio')} className="adm-numero">
          <UtensilsCrossed size={20} />
          <strong>{noSite}</strong>
          <span>produtos no site</span>
        </a>
        <a {...link('/admin/categorias')} className="adm-numero">
          <Store size={20} />
          <strong>{categorias.length}</strong>
          <span>categorias</span>
        </a>
        <a {...link('/admin/cardapio')} className={`adm-numero ${indisponiveis.length ? 'adm-numero--alerta' : ''}`}>
          <Clock size={20} />
          <strong>{indisponiveis.length}</strong>
          <span>indisponíveis hoje</span>
        </a>
        {config.pedidos.registrar && (
          <a {...link('/admin/pedidos')} className={`adm-numero ${pedidos?.novos ? 'adm-numero--destaque' : ''}`}>
            <Receipt size={20} />
            <strong>{pedidos ? pedidos.hoje : '–'}</strong>
            <span>
              pedidos hoje{pedidos && pedidos.hoje > 0 ? ` · ${moeda(pedidos.totalHoje)}` : ''}
              {pedidos?.novos ? ` · ${pedidos.novos} novo(s)` : ''}
            </span>
          </a>
        )}
      </div>

      <div className="adm-grade-2">
        <Cartao titulo="Atalhos">
          <div className="adm-atalhos">
            <a {...link('/admin/cardapio/novo')} className="adm-atalho">
              <Plus size={18} /> Cadastrar produto
            </a>
            <a {...link('/admin/cardapio')} className="adm-atalho">
              <Tag size={18} /> Alterar preços
            </a>
            <a {...link('/admin/loja')} className="adm-atalho">
              <Clock size={18} /> Horários de funcionamento
            </a>
            <a {...link('/admin/aparencia')} className="adm-atalho">
              <Store size={18} /> Fotos e textos do site
            </a>
          </div>
        </Cartao>
        <Cartao titulo="Para ficar de olho">
          <ul className="adm-lista-simples">
            {indisponiveis.length > 0 ? (
              <li>
                <strong>Indisponíveis hoje:</strong> {indisponiveis.map((p) => p.nome).join(', ')}
              </li>
            ) : (
              <li>Todos os produtos do site estão disponíveis.</li>
            )}
            {promocoes.length > 0 && (
              <li>
                <strong>Em promoção:</strong> {promocoes.map((p) => p.nome).join(', ')}
              </li>
            )}
            {config.aparencia.faixaDemo && (
              <li>
                A faixa “Proposta de site” está aparecendo no topo do site. Desligue em <a {...link('/admin/aparencia')}>Aparência</a> quando o cardápio
                estiver conferido.
              </li>
            )}
          </ul>
        </Cartao>
      </div>
    </>
  )
}
