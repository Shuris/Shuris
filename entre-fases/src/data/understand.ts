/** Conteúdo da aba "Entenda": curto, visual e prático. */

export interface Topic {
  id: string;
  title: string;
  icon: 'cycle' | 'hormone' | 'pms' | 'cramp' | 'energy' | 'sleep' | 'appetite' | 'touch' | 'heart';
  short: string;
  points: string[];
  more: string;
}

export const TOPICS: Topic[] = [
  {
    id: 'ciclo', title: 'Ciclo menstrual', icon: 'cycle',
    short: 'Um ciclo vai do primeiro dia de uma menstruação até o dia anterior à próxima.',
    points: ['Costuma durar entre 21 e 35 dias.', 'Tem 4 fases: menstrual, folicular, ovulatória e lútea.', 'Varia de pessoa para pessoa — e de mês para mês.'],
    more: 'A fase que mais muda de duração é a folicular. Por isso a ovulação não acontece sempre no 14º dia.',
  },
  {
    id: 'hormonios', title: 'Hormônios', icon: 'hormone',
    short: 'Estrogênio, progesterona, LH e FSH sobem e descem ao longo do mês.',
    points: ['Estrogênio sobe na primeira metade.', 'LH tem um pico que dispara a ovulação.', 'Progesterona domina a segunda metade.'],
    more: 'Os hormônios influenciam o corpo, mas não definem quem ela é nem justificam tudo o que ela sente.',
  },
  {
    id: 'tpm', title: 'TPM', icon: 'pms',
    short: 'Sinais físicos e emocionais que podem surgir nos dias antes da menstruação.',
    points: ['Melhora quando a menstruação começa.', 'Nem todas têm; a intensidade muda.', 'É real — não é frescura.'],
    more: 'Quando os sintomas emocionais são tão fortes que atrapalham a vida, pode ser TDPM (transtorno disfórico pré-menstrual), que tem tratamento. Vale procurar um profissional.',
  },
  {
    id: 'colicas', title: 'Cólicas', icon: 'cramp',
    short: 'Contrações do útero durante a menstruação.',
    points: ['Podem ir de leves a muito fortes.', 'Calor local e descanso ajudam algumas pessoas.', 'Dor incapacitante não é "normal" e merece avaliação.'],
    more: 'Pergunte a ela o que costuma ajudar. Cada pessoa tem seu jeito — e ela é quem sabe.',
  },
  {
    id: 'disposicao', title: 'Disposição', icon: 'energy',
    short: 'A energia pode variar ao longo do mês.',
    points: ['Pode subir na primeira metade do ciclo.', 'Pode cair perto da menstruação.', 'Trabalho, sono e estresse pesam tanto quanto o ciclo.'],
    more: 'Use isso para oferecer opções, nunca para decidir por ela.',
  },
  {
    id: 'sono', title: 'Sono', icon: 'sleep',
    short: 'Algumas pessoas dormem pior nos dias antes da menstruação.',
    points: ['Pode haver mais sono durante o dia.', 'Ou dificuldade para pegar no sono.', 'Rotina tranquila à noite pode ajudar.'],
    more: 'Se ela estiver dormindo mal, evite programas muito tarde e ofereça uma noite calma.',
  },
  {
    id: 'apetite', title: 'Fome e apetite', icon: 'appetite',
    short: 'Algumas sentem mais fome ou vontade de doce na fase lútea.',
    points: ['É uma variação comum.', 'Nunca comente sobre o que ou quanto ela come.', 'Ter um lanche favorito por perto é um carinho.'],
    more: 'Nenhum alimento "conserta" hormônio. Comida aqui é sobre prazer e cuidado.',
  },
  {
    id: 'sensibilidade', title: 'Sensibilidade física', icon: 'touch',
    short: 'Seios, barriga e costas podem ficar mais sensíveis.',
    points: ['Toques que ela costuma gostar podem incomodar.', 'Pergunte antes e respeite.', 'Roupas confortáveis fazem diferença.'],
    more: 'Carinho delicado e sem expectativa é sempre bem-vindo.',
  },
  {
    id: 'emocoes', title: 'Emoções', icon: 'heart',
    short: 'Algumas pessoas sentem emoções mais intensas em certas fases.',
    points: ['Isso não torna o que ela sente menos válido.', 'Ela pode estar chateada por um motivo real.', 'Escutar é melhor que explicar.'],
    more: 'Nunca use o ciclo para invalidar um sentimento. Se ela está chateada com você, provavelmente há um motivo — ouça.',
  },
];

export interface Dont {
  dont: string;
  instead: string;
}

export const DONTS: Dont[] = [
  { dont: 'Invalidar o que ela sente', instead: '"Faz sentido você se sentir assim."' },
  { dont: 'Atribuir qualquer irritação à TPM', instead: 'Pergunte o que aconteceu e ouça.' },
  { dont: 'Presumir que ela está triste por causa do ciclo', instead: '"Percebi você mais quieta. Quer conversar?"' },
  { dont: 'Tratar a menstruação como vergonhosa', instead: 'Fale com naturalidade e compre o que ela precisar.' },
  { dont: 'Insistir em programas quando ela não quer', instead: '"Podemos remarcar. O que você prefere hoje?"' },
  { dont: 'Tentar resolver tudo quando ela só quer desabafar', instead: '"Você quer conselho ou só quer que eu escute?"' },
  { dont: 'Comentar sobre corpo, peso ou comida', instead: 'Ofereça conforto, não opinião.' },
  { dont: 'Usar o app para "prever" o humor dela', instead: 'Use as fases como pista para cuidar, não para rotular.' },
];

export interface Practice {
  id: string;
  title: string;
  how: string[];
  phrases: string[];
}

export const PRACTICES: Practice[] = [
  {
    id: 'ouvir', title: 'Ouvir sem julgar',
    how: ['Pare o que está fazendo.', 'Olhe para ela, celular longe.', 'Resuma o que entendeu antes de responder.'],
    phrases: ['"Me conta mais."', '"Entendi. Isso deve ter sido difícil."', '"Faz sentido você estar chateada."'],
  },
  {
    id: 'ajuda', title: 'Oferecer ajuda',
    how: ['Ofereça algo concreto, não genérico.', 'Aceite um "não" sem insistir.', 'Faça sem esperar reconhecimento.'],
    phrases: ['"Quer que eu cuide do jantar hoje?"', '"Posso resolver isso para você?"', '"Te busco amanhã?"'],
  },
  {
    id: 'perguntar', title: 'Perguntar do que ela precisa',
    how: ['Pergunte de forma aberta.', 'Dê opções quando ela estiver cansada.', 'Respeite a resposta, mesmo que seja "nada".'],
    phrases: ['"Do que você precisa agora?"', '"Prefere companhia ou um tempo só seu?"', '"Quer colo, comida ou silêncio?"'],
  },
  {
    id: 'espaco', title: 'Respeitar o espaço dela',
    how: ['Entenda que querer ficar só não é rejeição.', 'Avise que está por perto.', 'Volte a oferecer presença depois.'],
    phrases: ['"Tudo bem. Tô aqui se precisar."', '"Vou deixar você descansar. Me chama quando quiser."'],
  },
  {
    id: 'carinho', title: 'Carinho sem ser inconveniente',
    how: ['Observe se ela está receptiva.', 'Prefira gestos pequenos e frequentes.', 'Não espere nada em troca.'],
    phrases: ['"Posso te dar um abraço?"', '"Trouxe uma coisinha para você."', '"Lembrei de você hoje."'],
  },
  {
    id: 'conversar', title: 'Conversar sobre desconfortos',
    how: ['Escolha um momento calmo.', 'Fale com naturalidade, sem tabu.', 'Pergunte como você pode ajudar nos próximos ciclos.'],
    phrases: ['"O que costuma te ajudar quando você está com cólica?"', '"Tem algo que eu faço que piora? Pode falar."', '"Como posso ser mais parceiro nesses dias?"'],
  },
];

export const PRINCIPLES = [
  'Cada ciclo é único. Os sintomas variam muito de uma mulher para outra.',
  'O objetivo é empatia — não prever ou controlar o comportamento dela.',
  'Na dúvida, pergunte. Ela é a maior especialista nela mesma.',
];
