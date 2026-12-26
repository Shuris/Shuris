// Projetos: circuitos completos, em camadas (ver src/format.js). Todos são testados em test/projects.test.mjs.
export const CATS = { portas: 'Portas', luz: 'Luz', relogios: 'Relógios', memoria: 'Memória', logica: 'Lógica', farms: 'Farm e defesa', diversao: 'Diversão' };

export const PROJECTS = [
  {
    id: 'porta-botao', name: 'Porta com botão', icon: 'iron_door', cat: 'portas', level: 1,
    text: 'Aperte, passe, e ela fecha sozinha.',
    layers: [
      `. . . . .
       K K Dv K K
       . . . . .`,
      `. . . b^ .
       K Q . Q K
       . . . bv .`,
      `. . . . .
       K Q Q Q K
       . . . . .`,
    ],
    notes: ['Parede com a porta no meio.', 'Um botão de cada lado, no bloco colado na porta.', 'Feche o topo.'],
    tap: [[3, 1, 2]], tip: 'O botão energiza o bloco, e o bloco abre a porta.',
  },
  {
    id: 'luz-corredor', name: 'Luz do corredor', icon: 'copper_bulb', cat: 'luz', level: 1,
    text: 'Dois botões, uma lâmpada: acenda de um lado e apague do outro.',
    layers: [
      `Q d d d U d d d Q
       bv . . . . . . . bv`,
    ],
    notes: ['A lâmpada de cobre no meio, um botão em cada ponta.'],
    tap: [[0, 0, 1], [8, 0, 1]], tip: 'Cabem até 15 pós de cada lado.',
  },
  {
    id: 'torre-tochas', name: 'Torre de tochas', icon: 'redstone_torch', cat: 'luz', level: 1,
    text: 'Leva o sinal para cima usando só 1 bloco de espaço.',
    layers: ['C\nlv', 't\n.', 'C\n.', 't\n.', 'C\n.', 't\n.', 'C\n.', 't\n.', 'L\n.'],
    notes: ['Bloco com a alavanca na frente.', 'Tocha em cima.', 'Bloco sobre a tocha.', 'Repita.', 'Bloco.', 'Tocha.', 'Bloco.', 'Última tocha.', 'Lâmpada no topo.'],
    tap: [[0, 0, 1]], tip: 'Número par de tochas: o sinal chega igual. Ímpar: chega invertido.',
  },
  {
    id: 'armadilha', name: 'Armadilha de flechas', icon: 'dispenser', cat: 'farms', level: 2,
    text: 'Pisou na placa, os dois ejetores disparam.',
    layers: [
      `K K K K K K K K K
       K K d d d d d K K
       K K K K K K K K K`,
      `K K K K K K K K K
       K d G K K K G d K
       K K K K K K K K K`,
      `K . . . . . . . K
       E> . . . p . . . E<
       K . . . . . . . K`,
    ],
    notes: ['O pó corre escondido debaixo do chão.', 'Vidro nas pontas: deixa o pó subir.', 'Placa no centro, ejetores frente a frente.'],
    tap: [[4, 2, 1]], tip: 'Encha os ejetores com flechas.',
  },
  {
    id: 'relogio-repetidor', name: 'Relógio de repetidores', icon: 'repeater', cat: 'relogios', level: 1,
    text: 'Pisca sem parar. A alavanca desliga.',
    layers: [
      `t^ d d d d L
       C r<4 r<4 d . .`,
      `. . . . . .
       l . . . . .`,
    ],
    notes: ['A tocha alimenta o pó, que volta e apaga a tocha.', 'Alavanca em cima do bloco: ligada, para tudo.'],
    tap: [[0, 1, 1]], tip: 'Quanto maior o atraso dos repetidores, mais lento.',
  },
  {
    id: 'relogio-comparador', name: 'Relógio de comparador', icon: 'comparator', cat: 'relogios', level: 2,
    text: 'O sinal volta pelo lado e se apaga sozinho.',
    layers: [
      `. . d d . .
       . . rv4 d . .
       l d s> d d L`,
    ],
    notes: ['Comparador no modo subtrair (luz da frente acesa).'],
    tap: [[0, 0, 2]], tip: 'Mude o atraso do repetidor para mudar o ritmo.',
  },
  {
    id: 'relogio-observador', name: 'Relógio de observadores', icon: 'observer', cat: 'relogios', level: 2,
    text: 'Dois observadores se olhando nunca param.',
    layers: ['C A> O> . O< d U', 'l . . . . . .'],
    notes: ['O pistão empurra um observador para perto do outro.', 'Alavanca liga e desliga.'],
    tap: [[0, 1, 0]], tip: 'Só vira relógio quando os dois rostos se encostam.',
  },
  {
    id: 'flipflop', name: 'Botão que vira alavanca', icon: 'copper_bulb', cat: 'memoria', level: 1,
    text: 'Um aperto liga, outro desliga. É o famoso flip-flop T.',
    layers: ['C U c> d d L', 'b . . . . .'],
    notes: ['O comparador lê se a lâmpada de cobre está acesa.', 'Botão em cima do bloco.'],
    tap: [[0, 1, 0]], tip: 'Troque a lâmpada do fim por uma porta ou um pistão.',
  },
  {
    id: 'trava-rs', name: 'Trava RS', icon: 'redstone_torch', cat: 'memoria', level: 2,
    text: 'Um botão para cada lâmpada. A última escolha fica acesa.',
    layers: [
      `C d d
       tv . t^
       d d Y`,
      `b . .
       L . L
       . . b`,
    ],
    notes: ['Duas tochas: uma sempre apaga a outra.', 'Botões sobre os blocos, lâmpadas sobre as tochas.'],
    tap: [[0, 1, 0], [2, 1, 2]], tip: 'Apertar o mesmo botão de novo não muda nada.',
  },
  {
    id: 'prolongador', name: 'Luz que demora a apagar', icon: 'comparator', cat: 'luz', level: 2,
    text: 'Um toque rápido no botão, vários segundos de luz.',
    layers: [
      `C d c> c> c> d d L
       . d c< c< c< d . .`,
      `b . . . . . . .
       . . . . . . . .`,
    ],
    notes: ['O sinal dá voltas e enfraquece devagar.', 'Botão em cima do bloco.'],
    tap: [[0, 1, 0]], tip: 'Mais comparadores na volta, mais tempo aceso.',
  },
  {
    id: 'medidor', name: 'Medidor de barril', icon: 'barrel', cat: 'logica', level: 2,
    text: 'Quanto mais cheio o barril, mais lâmpadas acesas.',
    layers: ['K K C ' + 'L '.repeat(15), 'B5 c> ' + 'd '.repeat(15) + '.'],
    notes: ['Um bloco comum e 15 lâmpadas em fila.', 'Barril, comparador e pó por cima.'],
    tap: [[0, 1, 0]], tip: 'Funciona também com baú, funil e fornalha.',
  },
  {
    id: 'senha', name: 'Tranca com senha', icon: 'lever', cat: 'logica', level: 2,
    text: 'A porta só abre com as alavancas certas.',
    layers: [
      `C C C C C C C . .
       C C C C C C C . .
       K K K K K K K Dv K
       . . . . . . . . .`,
      `d d d d d C t> . .
       t^ d t^ t^ . . rv . .
       K K K K K K Q . Q
       lv lv lv lv . . . . .`,
      `. . . . . . . . .
       . . . . . . . . .
       K K K K K K Q Q Q
       . . . . . . . . .`,
    ],
    notes: ['Base e porta.', 'Tocha atrás = alavanca ligada. Pó atrás = alavanca desligada.', 'Topo da parede.'],
    tap: [[0, 1, 3], [2, 1, 3], [3, 1, 3]], tip: 'Senha: liga, desliga, liga, liga. Troque tocha por pó para mudar.',
  },
  {
    id: 'farm-cana', name: 'Farm de cana', icon: 'sugar_cane', cat: 'farms', level: 2,
    text: 'A cana cresce, o observador vê e o pistão colhe.',
    layers: [
      `K K K K K K K
       K K K K K K K
       K m m m m m K
       K w w w w w K
       K K K K K K K`,
      `. Q Q Q Q Q .
       . Q Q Q Q Q .
       . a a a a a .
       . . . . . . .
       . . . . . . .`,
      `. Q Q Q Q Q .
       . Pv Pv Pv Pv Pv .
       . a a a a a .
       . . . . . . .
       . . . . . . .`,
      `. d d d d d .
       . Ov Ov Ov Ov Ov .
       . . . . . . .
       . . . . . . .
       . . . . . . .`,
    ],
    notes: ['Terra ao lado da água.', 'Plante a cana.', 'Pistões na altura do segundo bloco.', 'Observadores olhando para a cana, pó atrás.'],
    tap: [[3, 1, 2]], tip: 'Toque na cana para ela crescer. A colheita cai na água.',
  },
  {
    id: 'musica', name: 'Caixinha de música', icon: 'note_block', cat: 'diversao', level: 2,
    text: 'Toca "Brilha, brilha, estrelinha".',
    layers: [
      `W r>1 N6 r>4 N6 r>4 N13 r>4 N13 r>4 N15 r>4 N15 r>4 N13
       . . . . . . . . . . . . . . rv4
       N6 r<4 N8 r<4 N8 r<4 N10 r<4 N10 r<4 N11 r<4 N11 r<4 W`,
      `b . . . . . . . . . . . . . .
       . . . . . . . . . . . . . . .
       . . . . . . . . . . . . . . .`,
    ],
    notes: ['O repetidor toca a nota e o bloco musical passa o sinal adiante.', 'Botão sobre a madeira. Deixe ar acima das notas.'],
    tap: [[0, 1, 0]], tip: 'O bloco embaixo muda o instrumento: madeira vira baixo, por exemplo.',
  },
  {
    id: 'ponte', name: 'Ponte retrátil', icon: 'sticky_piston', cat: 'portas', level: 2,
    text: 'Puxe a alavanca e a ponte fecha o vão.',
    layers: [
      `d d d d d d d d d d
       d K K K K K K K K d
       d r> K K w w K K r< d
       d r> K K w w K K r< d
       K K K K K K K K K K`,
      `K K K K . . K K K K
       K K K K . . K K K K
       K K A> W . . W A< K K
       K K A> W . . W A< K K
       K K K K . . K K K K`,
      `. . . . . . . . . .
       l . . . . . . . . .
       . . . . . . . . . .
       . . . . . . . . . .
       . . . . . . . . . .`,
    ],
    notes: ['Toda a fiação fica debaixo do chão.', 'Pistões grudentos no nível do piso.', 'Alavanca em cima do pó escondido.'],
    tap: [[0, 2, 1]], tip: 'Repita os pistões para uma ponte mais larga.',
  },
  {
    id: 'maquina-voadora', name: 'Máquina voadora', icon: 'slime_block', cat: 'diversao', level: 3,
    text: 'Anda sozinha pelo ar com só 6 blocos.',
    layers: [
      `. . . . . . . . . . . . . . C
       C . . . . . . . . . . . . . C`,
      `. . P> J O> . . . . . . . . . X
       N12 O< J A< . . . . . . . . . . X`,
    ],
    notes: ['Só apoios: a máquina não toca o chão.', 'Dois slimes, dois pistões e dois observadores. Obsidiana é o freio.'],
    tap: [[0, 1, 1]], tip: 'Mudar a nota do bloco musical dá a partida.',
  },
  {
    id: 'porta-2x2', name: 'Porta de pistão 2×2', icon: 'sticky_piston', cat: 'portas', level: 3,
    text: 'A clássica: pise na placa e a parede se abre.',
    layers: [
      `. K K d d K K .
       C d d d d d d C
       . K K d d K K .`,
      `. K K K K K K .
       t K K K K K K t
       . K K K K K K .`,
      `. . . p p . . .
       C A> W . . W A< C
       . . . p p . . .`,
      `. . . . . . . .
       d A> W . . W A< d
       . . . . . . . .`,
      `. . . . . . . .
       . Q Q Q Q Q Q .
       . . . . . . . .`,
    ],
    notes: ['Pó no subsolo, um bloco em cada ponta.', 'Piso e uma tocha sobre cada bloco da ponta.', 'Placas dos dois lados, pistões e portas.', 'Segundo andar de pistões, pó nas pontas.', 'Acabamento.'],
    tap: [[3, 2, 2]], tip: 'A tocha deixa a porta fechada. A placa apaga a tocha e abre.',
  },
  {
    id: 'meio-somador', name: 'Meio somador', icon: 'redstone_lamp', cat: 'logica', level: 3,
    text: 'Seu primeiro computador: soma 1 + 1.',
    layers: [
      `C . . . C
       tv d K d tv
       d . tv . d
       Y d d d Y
       tv . . . tv
       d d L d d`,
      `l . . . l
       . . . . .
       . . L . .
       . . . . .
       . . . . .
       . . . . .`,
    ],
    notes: ['Embaixo: a lâmpada da frente vale 1.', 'Em cima: alavancas e a lâmpada que vale 2.'],
    tap: [[0, 1, 0], [4, 1, 0]], tip: 'Uma alavanca: 1. As duas: 2.',
  },
];
