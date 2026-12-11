import type { PhaseId } from './types';

/**
 * "Seu guia de hoje": frases curtas, sorteadas por dia.
 * Linguagem de possibilidade — nunca de certeza.
 */
export interface GuidePool {
  sensations: string[];
  act: string[];
  avoid: string[];
  affection: string[];
  special: string[];
}

export const GUIDE: Record<PhaseId | 'geral', GuidePool> = {
  menstrual: {
    sensations: [
      'Pode ter cólica ou dor nas costas.',
      'Algumas mulheres sentem mais cansaço nesses dias.',
      'Pode preferir ficar mais em casa.',
      'Dor de cabeça pode aparecer.',
      'Pode sentir alívio se a TPM foi forte.',
      'A disposição pode oscilar ao longo do dia.',
    ],
    act: [
      'Pergunte: "Quer companhia ou prefere descansar?"',
      'Deixe os planos de hoje flexíveis.',
      'Ofereça algo quentinho: chá, sopa, cobertor.',
      'Assuma uma tarefa da casa sem ela pedir.',
      'Mantenha água e um lanche por perto.',
      'Se ela quiser sair, escolha algo tranquilo.',
    ],
    avoid: [
      'Piadas sobre menstruação.',
      'Insistir em programas cansativos.',
      'Reclamar se os planos mudarem.',
      'Tratar como algo vergonhoso.',
    ],
    affection: [
      'Cafuné sem pressa.',
      'Ofereça uma massagem nas costas, se ela quiser.',
      'Uma mensagem: "Precisa de algo? Tô aqui."',
      'Deixe ela escolher o filme da noite.',
      'Leve o doce que ela gosta.',
    ],
    special: [
      'Deixe uma bolsa térmica pronta, se ela costuma usar.',
      'Separe o cobertor favorito dela no sofá.',
      'Prepare um chá e entregue sem perguntar.',
      'Repare se falta algum item que ela usa e providencie.',
    ],
  },
  folicular: {
    sensations: [
      'A energia pode estar voltando.',
      'Algumas mulheres sentem mais vontade de sair e fazer planos.',
      'Pode estar mais disposta a novidades.',
      'O sono pode estar mais tranquilo.',
      'Ou pode não notar diferença nenhuma — tudo bem.',
    ],
    act: [
      'Proponha um programa novo e deixe ela decidir.',
      'Converse sobre planos para as próximas semanas.',
      'Acompanhe o ritmo dela, seja qual for.',
      'Pergunte o que ela gostaria de fazer no fim de semana.',
      'Que tal um passeio ao ar livre?',
    ],
    avoid: [
      'Presumir que ela "tem que" estar animada.',
      'Lotar a agenda sem perguntar.',
      'Desmarcar planos em cima da hora.',
    ],
    affection: [
      'Elogie algo específico que ela fez.',
      'Mande uma mensagem no meio do dia.',
      'Chame para dançar na sala.',
      'Pergunte sobre um projeto dela e escute.',
    ],
    special: [
      'Sugira algo que ela comentou querer fazer.',
      'Planeje juntos a próxima viagem ou passeio.',
      'Dê uma flor sem motivo.',
    ],
  },
  ovulatoria: {
    sensations: [
      'Pode sentir uma leve dor de um lado da barriga.',
      'Algumas mulheres se sentem mais sociáveis.',
      'Pode ter um pouco de inchaço.',
      'Muitas não percebem sinal nenhum.',
    ],
    act: [
      'Proponha tempo de qualidade a dois.',
      'Um programa especial pode cair bem hoje.',
      'Siga o que ela demonstrar querer.',
      'Valorize uma boa conversa.',
    ],
    avoid: [
      'Presumir desejo ou disponibilidade por causa da fase.',
      'Usar a estimativa para decisões contraceptivas.',
      'Criar expectativas sobre como ela "deveria" estar.',
    ],
    affection: [
      'Um elogio sincero e específico.',
      'Um abraço demorado.',
      'Relembrem um momento bom de vocês.',
      'Uma playlist com músicas de vocês.',
    ],
    special: [
      'Reserve aquele lugar que ela comentou.',
      'Leve ela para ver o pôr do sol.',
      'Faça uma surpresa pequena fora da rotina.',
    ],
  },
  lutea: {
    sensations: [
      'Pode sentir inchaço ou seios sensíveis.',
      'Algumas mulheres sentem mais fome ou vontade de doce.',
      'O cansaço pode aumentar no fim da fase.',
      'Pode ficar mais sensível emocionalmente.',
      'O sono pode mudar.',
      'Algumas sentem irritação mais fácil — ou nada diferente.',
    ],
    act: [
      'Escute mais, opine menos.',
      'Pergunte: "Como posso te ajudar hoje?"',
      'Ofereça ajuda prática com a rotina dela.',
      'Respeite se ela quiser ficar mais quieta.',
      'Tenha paciência extra com imprevistos.',
      'Prefira programas tranquilos, se ela topar.',
    ],
    avoid: [
      'Perguntar "é TPM?" diante de um incômodo.',
      'Comentários sobre corpo ou o que ela come.',
      'Minimizar o que ela sente.',
      'Começar discussões difíceis sem necessidade.',
    ],
    affection: [
      'Leve o doce favorito dela, sem motivo.',
      'Um bilhete carinhoso.',
      'Ofereça uma massagem, se ela quiser.',
      'Uma noite aconchegante em casa.',
      'Diga: "Tô do seu lado, seja o que for."',
    ],
    special: [
      'Prepare um kit conforto para os próximos dias.',
      'Deixe o lanche favorito dela em casa.',
      'Assuma uma tarefa chata da semana dela.',
      'Separe um filme leve para a noite.',
    ],
  },
  geral: {
    sensations: [
      'Observe como ela está hoje.',
      'Cada dia é diferente — e tudo bem.',
      'O humor dela tem muitas causas: trabalho, sono, vida.',
    ],
    act: [
      'Pergunte como foi o dia dela, de verdade.',
      'Ofereça ajuda com algo prático.',
      'Esteja presente: celular longe por um tempo.',
      'Proponha um programa leve juntos.',
    ],
    avoid: [
      'Supor o que ela sente sem perguntar.',
      'Atribuir o humor dela aos hormônios.',
      'Resolver tudo quando ela só quer desabafar.',
    ],
    affection: [
      'Um elogio específico.',
      'Uma mensagem sem motivo.',
      'Um abraço demorado.',
      'Cafuné enquanto conversam.',
    ],
    special: [
      'Lembre algo que ela contou e pergunte como foi.',
      'Anote algo que ela comentou nos Pequenos detalhes.',
      'Prepare a bebida favorita dela.',
    ],
  },
};

/** Dicas extras quando ela costuma relatar certos sintomas (só sugestões gentis). */
export const SYMPTOM_TIPS: Record<string, { phases: PhaseId[]; tip: string }> = {
  colica: { phases: ['menstrual', 'lutea'], tip: 'Ela costuma ter cólica: pergunte se calor local ou descanso ajudam.' },
  cansaco: { phases: ['menstrual', 'lutea'], tip: 'Ela costuma sentir cansaço: proponha algo tranquilo hoje.' },
  'dor-cabeca': { phases: ['menstrual', 'lutea'], tip: 'Se ela tiver dor de cabeça, ofereça um ambiente calmo e água.' },
  inchaco: { phases: ['lutea', 'ovulatoria'], tip: 'Pode haver inchaço: roupas confortáveis e zero comentários sobre corpo.' },
  sensibilidade: { phases: ['lutea'], tip: 'Seios podem estar sensíveis: carinho com delicadeza.' },
  humor: { phases: ['lutea'], tip: 'O humor pode oscilar: escute, e não leve tudo para o lado pessoal.' },
  ansiedade: { phases: ['lutea'], tip: 'Se ela estiver ansiosa, pergunte do que precisa — às vezes é só presença.' },
  apetite: { phases: ['lutea'], tip: 'Pode bater mais fome: tenha um lanche gostoso por perto.' },
  sono: { phases: ['lutea', 'menstrual'], tip: 'O sono pode estar ruim: evite programas tarde da noite.' },
  costas: { phases: ['menstrual'], tip: 'Dor nas costas é comum para ela: ofereça uma massagem leve.' },
  enjoo: { phases: ['menstrual'], tip: 'Se ela tiver enjoo, prefira comidas leves e sem cheiro forte.' },
  pele: { phases: ['lutea', 'menstrual'], tip: 'Pode haver mudança na pele: nada de comentários.' },
};

export const SYMPTOMS: { id: string; label: string }[] = [
  { id: 'colica', label: 'Cólica' },
  { id: 'cansaco', label: 'Cansaço' },
  { id: 'dor-cabeca', label: 'Dor de cabeça' },
  { id: 'costas', label: 'Dor nas costas' },
  { id: 'inchaco', label: 'Inchaço' },
  { id: 'sensibilidade', label: 'Seios sensíveis' },
  { id: 'humor', label: 'Oscilação de humor' },
  { id: 'ansiedade', label: 'Ansiedade' },
  { id: 'apetite', label: 'Mais fome' },
  { id: 'sono', label: 'Sono alterado' },
  { id: 'pele', label: 'Mudanças na pele' },
  { id: 'enjoo', label: 'Enjoo' },
];
