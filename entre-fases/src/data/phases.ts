import type { PhaseId } from './types';

export type Trend = 'baixo' | 'subindo' | 'alto' | 'caindo' | 'pico';

export interface PhaseInfo {
  id: PhaseId;
  number: number;
  name: string;
  tagline: string;
  days: string;
  /** O que acontece, em 1–2 frases. */
  body: string;
  keywords: string[];
  hormones: { name: string; trend: Trend; note: string }[];
  signs: string[];
  support: string[];
  avoid: string[];
  surprise: string[];
  more: { title: string; text: string }[];
  warning?: { title: string; items: string[] };
}

export const PHASES: Record<PhaseId, PhaseInfo> = {
  menstrual: {
    id: 'menstrual',
    number: 1,
    name: 'Menstrual',
    tagline: 'Um novo ciclo começa.',
    days: 'Por volta dos dias 1 a 5',
    body: 'O revestimento do útero se desprende e sai como sangramento. Os hormônios estão no ponto mais baixo do ciclo.',
    keywords: ['Recolhimento', 'Conforto', 'Calma'],
    hormones: [
      { name: 'Estrogênio', trend: 'baixo', note: 'No ponto mais baixo, começa a subir no fim da fase.' },
      { name: 'Progesterona', trend: 'baixo', note: 'Caiu no fim do ciclo anterior, o que dispara a menstruação.' },
    ],
    signs: ['Cólicas', 'Cansaço', 'Dor nas costas', 'Dor de cabeça', 'Mais sensibilidade', 'Vontade de ficar quieta', 'Alívio após a TPM'],
    support: [
      'Pergunte como ela está, sem supor.',
      'Ofereça conforto prático: chá, cobertor, bolsa térmica, se ela gostar.',
      'Deixe os planos flexíveis.',
      'Assuma tarefas da casa sem esperar pedido.',
    ],
    avoid: [
      'Tratar a menstruação como algo nojento ou vergonhoso.',
      'Insistir em programas cansativos.',
      'Fazer piadas sobre "estar naqueles dias".',
    ],
    surprise: ['Kit conforto com meias, chá e chocolate', 'Noite de filme no comando dela', 'Comida quentinha pronta'],
    more: [
      { title: 'Por que o sangramento acontece', text: 'Todo mês o útero prepara um revestimento (endométrio). Sem gravidez, a progesterona cai e esse revestimento se desprende. Isso é o sangramento.' },
      { title: 'Sobre as cólicas', text: 'O útero se contrai para eliminar o revestimento. Em algumas pessoas isso dói pouco; em outras, bastante. A intensidade varia de mês a mês.' },
      { title: 'O que pode ajudar no conforto', text: 'Muitas pessoas preferem calor local, descanso, movimento leve ou banho quente. Cada uma descobre o que funciona para si — pergunte a ela.' },
    ],
    warning: {
      title: 'Merece avaliação profissional',
      items: [
        'Dor que impede trabalhar, estudar ou dormir.',
        'Sangramento que exige trocar absorvente a cada 1–2 horas.',
        'Menstruação que dura mais de 7 dias.',
        'Tontura, desmaio ou muito cansaço fora do comum.',
      ],
    },
  },
  folicular: {
    id: 'folicular',
    number: 2,
    name: 'Folicular',
    tagline: 'Energia que pode ir voltando.',
    days: 'Do fim da menstruação até perto da ovulação',
    body: 'O corpo prepara um óvulo para amadurecer. O estrogênio sobe aos poucos, e muitas pessoas notam mais disposição.',
    keywords: ['Disposição', 'Novidade', 'Planos'],
    hormones: [
      { name: 'FSH', trend: 'subindo', note: 'Estimula os folículos dos ovários a se desenvolverem.' },
      { name: 'Estrogênio', trend: 'subindo', note: 'Sobe com o crescimento do folículo principal.' },
    ],
    signs: ['Mais energia', 'Mais vontade de sair', 'Pele mais estável', 'Curiosidade', 'Sono melhor'],
    support: [
      'Proponha planos novos, mas deixe ela escolher.',
      'Aproveite para conversar sobre projetos juntos.',
      'Acompanhe o ritmo dela, seja qual for.',
    ],
    avoid: [
      'Presumir que ela "tem que" estar animada.',
      'Lotar a agenda sem perguntar.',
    ],
    surprise: ['Uma experiência nova juntos', 'Passeio ao ar livre', 'Aula experimental de algo diferente'],
    more: [
      { title: 'Folículos em desenvolvimento', text: 'Vários folículos (pequenas bolsas com óvulos) começam a crescer nos ovários. Geralmente um deles se destaca e segue amadurecendo.' },
      { title: 'O papel do estrogênio', text: 'O estrogênio reconstrói o revestimento do útero e influencia energia, pele e humor em algumas pessoas. Os efeitos variam muito.' },
      { title: 'Observe sem criar expectativas', text: 'Esta fase varia de duração de ciclo para ciclo — é ela que torna alguns ciclos mais longos ou curtos. Use a estimativa como pista, não como regra.' },
    ],
  },
  ovulatoria: {
    id: 'ovulatoria',
    number: 3,
    name: 'Ovulatória',
    tagline: 'O óvulo é liberado.',
    days: 'Cerca de 14 dias antes da próxima menstruação',
    body: 'Um pico de LH faz o folículo liberar o óvulo. É uma fase curta, de cerca de 1 a 3 dias.',
    keywords: ['Conexão', 'Leveza', 'Experiências'],
    hormones: [
      { name: 'LH', trend: 'pico', note: 'O pico do LH dispara a ovulação.' },
      { name: 'FSH', trend: 'pico', note: 'Também tem um pequeno pico junto com o LH.' },
      { name: 'Estrogênio', trend: 'alto', note: 'Atinge o ponto mais alto pouco antes da ovulação.' },
    ],
    signs: ['Leve dor de um lado da barriga', 'Mudança no muco vaginal', 'Mais disposição', 'Inchaço leve', 'Nenhum sinal perceptível'],
    support: [
      'Proponha programas a dois, sem expectativas.',
      'Valorize conversas e tempo de qualidade.',
      'Siga o que ela demonstrar querer.',
    ],
    avoid: [
      'Presumir mais desejo ou disponibilidade por causa da fase.',
      'Usar a estimativa para qualquer decisão contraceptiva.',
    ],
    surprise: ['Um encontro especial fora de casa', 'Ingressos para algo que ela ama', 'Dança na sala'],
    more: [
      { title: 'O que é a ovulação', text: 'É a liberação do óvulo pelo ovário. Depois disso, o óvulo sobrevive por cerca de 12 a 24 horas.' },
      { title: 'Por que a data varia', text: 'A ovulação não acontece sempre no 14º dia. Estresse, sono, doenças e viagens podem antecipar ou atrasar. Por isso, aqui ela é sempre uma estimativa.' },
      { title: 'Libido e disposição', text: 'Algumas pessoas sentem mais desejo nesta fase; outras não sentem diferença nenhuma. Nada substitui perguntar e respeitar.' },
    ],
    warning: {
      title: 'Importante',
      items: ['Este app não é um método contraceptivo.', 'Dor forte no meio do ciclo merece avaliação profissional.'],
    },
  },
  lutea: {
    id: 'lutea',
    number: 4,
    name: 'Lútea',
    tagline: 'O corpo desacelera.',
    days: 'Da ovulação até a próxima menstruação',
    body: 'A progesterona sobe para preparar o útero. No fim da fase, sem gravidez, os hormônios caem — e a TPM pode aparecer.',
    keywords: ['Paciência', 'Acolhimento', 'Escuta'],
    hormones: [
      { name: 'Progesterona', trend: 'alto', note: 'Sobe após a ovulação e cai no fim da fase.' },
      { name: 'Estrogênio', trend: 'caindo', note: 'Tem um segundo pico menor e depois cai.' },
    ],
    signs: ['Inchaço', 'Seios sensíveis', 'Mais fome ou vontade de doce', 'Cansaço', 'Irritabilidade', 'Sensibilidade emocional', 'Sono alterado'],
    support: [
      'Escute mais, opine menos.',
      'Tenha paciência extra, sem atribuir tudo à TPM.',
      'Ofereça ajuda prática com a rotina.',
      'Respeite se ela quiser ficar mais quieta.',
    ],
    avoid: [
      'Dizer "é TPM?" diante de um incômodo.',
      'Minimizar o que ela sente.',
      'Comentários sobre corpo, peso ou o que ela come.',
    ],
    surprise: ['Doce favorito sem motivo', 'Noite aconchegante em casa', 'Bilhete carinhoso'],
    more: [
      { title: 'O papel da progesterona', text: 'Depois da ovulação, o folículo vira o "corpo lúteo", que produz progesterona. Ela deixa o útero pronto para uma possível gravidez.' },
      { title: 'O que é a TPM', text: 'É um conjunto de sinais físicos e emocionais que surge alguns dias antes da menstruação e melhora quando ela começa. Nem todas têm, e a intensidade muda.' },
      { title: 'Por que algumas sentem mais', text: 'Não é "frescura": algumas pessoas são mais sensíveis às variações hormonais. Sono, estresse e saúde em geral também pesam.' },
    ],
    warning: {
      title: 'TPM comum × sinais de alerta',
      items: [
        'Comum: desconfortos que incomodam, mas não impedem a rotina.',
        'Alerta: tristeza, ansiedade ou irritação intensas que atrapalham trabalho e relações.',
        'Alerta: sintomas tão fortes que ela não reconhece a si mesma.',
        'Urgente: pensamentos de se machucar — busque ajuda imediatamente (CVV 188).',
      ],
    },
  },
};

export const PHASE_ORDER: PhaseId[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea'];
