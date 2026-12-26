// Projetos: circuitos completos, em camadas (ver src/format.js).
// Todos são testados em test/projects.test.mjs, prontos e também montados peça por peça na ordem das camadas.
// notes: uma por camada, com o que a imagem não mostra (cliques, direção, ordem). ask: troca o "Toque no bloco que pisca".
export const CATS = { portas: 'Portas', luz: 'Luz', relogios: 'Relógios', memoria: 'Memória', logica: 'Lógica', farms: 'Farm e defesa', diversao: 'Diversão' };

export const PROJECTS = [
  {
    id: 'porta-botao', name: 'Porta com botão', icon: 'iron_door', cat: 'portas', level: 1,
    text: 'Aperte, passe, e ela fecha sozinha.',
    layers: [
      `. . . . .
       K K D^ K K
       . . . . .`,
      `. . . b^ .
       K Q . Q K
       . . . bv .`,
      `. . . . .
       K Q Q Q K
       . . . . .`,
    ],
    notes: ['Parede com a porta de ferro no meio.', 'Um botão na frente e outro atrás, no bloco colado na porta.', 'Feche o topo.'],
    tap: [[3, 1, 2]], tip: 'O botão energiza o bloco, e o bloco abre a porta.',
  },
  {
    id: 'luz-corredor', name: 'Luz do corredor', icon: 'copper_bulb', cat: 'luz', level: 1,
    text: 'Dois botões, uma lâmpada: acenda de um lado e apague do outro.',
    layers: [
      `Q d d d U d d d Q
       bv . . . . . . . bv`,
    ],
    notes: ['Lâmpada de cobre no meio. Um bloco com botão em cada ponta.'],
    tap: [[0, 0, 1], [8, 0, 1]], ask: 'Aperte um botão, depois o outro', tip: 'Cabem até 15 pós de cada lado.',
  },
  {
    id: 'caminho-luz', name: 'Caminho de luz', icon: 'redstone_lamp', cat: 'luz', level: 1,
    text: 'As luzes acendem uma depois da outra.',
    layers: ['l r>2 L r>2 L r>2 L r>2 L'],
    notes: ['Repetidor e lâmpada, em fila. 1 clique em cada repetidor, com a seta para a lâmpada seguinte.'],
    tap: [[0, 0, 0]], tip: 'Mais cliques no repetidor: as luzes vão mais devagar.',
  },
  {
    id: 'torre-tochas', name: 'Torre de tochas', icon: 'redstone_torch', cat: 'luz', level: 1,
    text: 'Leva o sinal para cima usando só 1 bloco de espaço.',
    layers: ['C\nlv', 't\n.', 'C\n.', 't\n.', 'L\n.'],
    notes: ['Bloco com a alavanca na frente.', 'Tocha em cima do bloco.', 'Bloco em cima da tocha.', 'Outra tocha em cima.', 'Lâmpada no topo.'],
    tap: [[0, 0, 1]], tip: 'Para subir mais, repita tocha e bloco. Use sempre um número par de tochas.',
  },
  {
    id: 'flipflop', name: 'Botão que vira alavanca', icon: 'copper_bulb', cat: 'memoria', level: 1,
    text: 'Um aperto liga, outro desliga. É o famoso flip-flop T.',
    layers: ['C U c> d d L', 'b . . . . .'],
    notes: ['Comparador colado na lâmpada de cobre, com a luz sozinha para o lado do pó.', 'Botão em cima do bloco.'],
    tap: [[0, 1, 0]], tip: 'Troque a lâmpada do fim por uma porta ou um pistão.',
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
    notes: ['Repetidores com a seta para o bloco, 3 cliques em cada. Tocha presa atrás do bloco.', 'Alavanca em cima do bloco. Ligada, ela para tudo.'],
    tap: [[0, 1, 1]], tip: 'Menos cliques nos repetidores: pisca mais rápido.',
  },
  {
    id: 'passagem-secreta', name: 'Passagem secreta', icon: 'lever', cat: 'portas', level: 2,
    text: 'Puxe a alavanca: a parede recua e mostra um buraco.',
    layers: [
      `K K K
       K K K
       K . K
       K K K`,
      `C Av .
       t^ . .
       K W K
       lv . .`,
      `d Av .
       C . .
       K W K
       . . .`,
      `. . .
       . . .
       K K K
       . . .`,
    ],
    notes: ['Deixe um buraco no chão: é a entrada do túnel.', 'Alavanca na frente e tocha atrás do mesmo bloco. Pistão grudento com a frente para a madeira.', 'Bloco em cima da tocha e pó atrás dele. Com o outro pistão, a parede fecha.', 'Topo da parede.'],
    tap: [[0, 1, 3]], tip: 'Troque a madeira pelo bloco da sua parede: fechada, ninguém percebe.',
  },
  {
    id: 'escada-secreta', name: 'Escada secreta', icon: 'oak_planks', cat: 'portas', level: 2,
    text: 'Os degraus saem da parede quando você liga a alavanca.',
    layers: [
      `l< C . . .
       . Av . . .
       . W K K K
       . . . . .`,
      `. d C . .
       . . Av . .
       . K W K K
       . . . . .`,
      `. . d C .
       . . . Av .
       . K K W K
       . . . . .`,
      `. . . d C
       . . . . Av
       . K K K W
       . . . . .`,
      `. . . . d
       . . . . .
       . . . . .
       . . . . .`,
    ],
    notes: ['De trás para a frente: bloco, pistão grudento e degrau. Alavanca na lateral do bloco.', 'Pó em cima do bloco de trás. Repita tudo, um para o lado e um para cima.', 'De novo: um para o lado e um para cima.', 'O último degrau.', 'Pó em cima do último bloco.'],
    tap: [[0, 0, 0]], tip: 'Use nos degraus o mesmo bloco da parede: desligada, ela some.',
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
       . . . . . . .
       . . . . . . .
       . . . . . . .`,
      `. d d d d d .
       . Ov Ov Ov Ov Ov .
       . . . . . . .
       . . . . . . .
       . . . . . . .`,
    ],
    notes: ['Terra atrás e água na frente. 1 balde em uma ponta da vala enche tudo.', 'Plante a cana na terra. Atrás dela, duas fileiras de blocos.', 'Pistões com a frente para a cana e blocos atrás deles.', 'Observadores com o rosto para a cana. Pó atrás, em cima dos blocos.'],
    tap: [[3, 1, 2]], ask: 'Toque 2 vezes na cana: ela cresce', tip: 'A água leva a cana até o fim da vala. Ponha ali embaixo um funil com baú.',
  },
  {
    id: 'armadilha', name: 'Armadilha de flechas', icon: 'dispenser', cat: 'farms', level: 2,
    text: 'Pisou na placa, os dois ejetores disparam.',
    layers: ['K K d d d K K', 'K d G K G d K', 'E> . . p . . E<'],
    notes: ['Cave 2 de fundo. O pó fica embaixo do chão.', 'Vidro em cima das pontas do pó: é por ali que ele sobe.', 'Placa no centro. Ejetores com a frente para a placa.'],
    tap: [[3, 2, 0]], tip: 'Ponha flechas nos ejetores. Cada pisada atira uma de cada lado.',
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
    notes: ['Cave 2 de fundo. O pó dá a volta e os repetidores apontam para o vão.', 'Pistões grudentos com a frente para o vão e uma madeira colada em cada um.', 'Alavanca no chão, bem em cima do pó.'],
    tap: [[0, 2, 1]], tip: 'Repita os pistões para uma ponte mais larga.',
  },
  {
    id: 'senha', name: 'Tranca com senha', icon: 'lever', cat: 'logica', level: 2,
    text: 'A porta só abre com as alavancas certas.',
    layers: [
      `C C C C C C C . .
       C C C C C C C . .
       K K K K K K K D^ K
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
    notes: ['Base de blocos, parede na frente e a porta de ferro.', 'Atrás da parede: tocha presa no bloco = alavanca ligada. Pó no chão = desligada.', 'Topo da parede.'],
    tap: [[0, 1, 3], [2, 1, 3], [3, 1, 3]], ask: 'Ligue as 3 alavancas que piscam', tip: 'Senha: liga, desliga, liga, liga. Troque tocha por pó para mudar.',
  },
  {
    id: 'musica', name: 'Caixinha de música', icon: 'note_block', cat: 'diversao', level: 2,
    text: 'Toca "Brilha, brilha, estrelinha".',
    layers: [
      `W r>4 N6 r>4 N6 r>4 N13 r>4 N13 r>4 N15 r>4 N15 r>4 N13
       . . . . . . . . . . . . . . rv4
       N6 r<4 N8 r<4 N8 r<4 N10 r<4 N10 r<4 N11 r<4 N11 r<4 W`,
      `b . . . . . . . . . . . . . .
       . . . . . . . . . . . . . . .
       . . . . . . . . . . . . . . .`,
    ],
    notes: ['Cliques: 3 em cada repetidor. Nos blocos musicais, 6 6 13 13 15 15 13 na ida e 11 11 10 10 8 8 6 na volta.', 'Botão em cima da madeira. Deixe ar em cima dos blocos musicais.'],
    tap: [[0, 1, 0]], tip: 'Monte sobre terra ou grama. Em cima de pedra, o som vira bumbo.',
  },
  {
    id: 'medidor', name: 'Medidor de barril', icon: 'barrel', cat: 'logica', level: 2,
    text: 'Quanto mais cheio o barril, mais lâmpadas acesas.',
    layers: ['K K C ' + 'L '.repeat(15), 'B5 c> ' + 'd '.repeat(15) + '.'],
    notes: ['3 blocos e 15 lâmpadas em fila.', 'Barril, comparador e pó em cima. 1 item acende a primeira. Cada 2 pilhas de 64, mais uma.'],
    tap: [[0, 1, 0]], ask: 'Toque no barril para encher', tip: 'Funciona também com baú, funil e fornalha.',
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
    notes: ['3 comparadores vão, 3 voltam. A luz sozinha de cada um aponta o caminho.', 'Botão em cima do bloco.'],
    tap: [[0, 1, 0]], tip: 'Mais comparadores na volta, mais tempo aceso.',
  },
  {
    id: 'trava-rs', name: 'Trava RS', icon: 'redstone_torch', cat: 'memoria', level: 2,
    text: 'Um botão para cada lâmpada. A última escolha fica acesa.',
    layers: [
      `C t> d
       d . d
       d t< Y`,
      `b L .
       . . .
       . L b`,
    ],
    notes: ['Cada tocha fica presa na lateral de um bloco e encosta no pó do outro.', 'Botões em cima dos blocos, lâmpadas em cima das tochas.'],
    tap: [[0, 1, 0], [2, 1, 2]], ask: 'Aperte um botão, depois o outro', tip: 'Apertar o mesmo botão de novo não muda nada.',
  },
  {
    id: 'relogio-comparador', name: 'Relógio de comparador', icon: 'comparator', cat: 'relogios', level: 2,
    text: 'O sinal volta pelo lado e se apaga sozinho.',
    layers: [
      `. . d d . .
       . . rv4 d . .
       l d s> d d L`,
    ],
    notes: ['Comparador: 1 clique, acende a luz da frente. Repetidor: 3 cliques, seta para o comparador.'],
    tap: [[0, 0, 2]], tip: 'Com 1 ou 2 cliques no repetidor, pisca mais rápido.',
  },
  {
    id: 'relogio-observador', name: 'Relógio de observadores', icon: 'observer', cat: 'relogios', level: 2,
    text: 'Dois observadores se olhando nunca param.',
    layers: ['C A> O> . O< d U', 'l . . . . . .'],
    notes: ['Os rostos dos observadores se olham, com 1 bloco de ar no meio.', 'Alavanca em cima do bloco. Ligada, ela junta os rostos e o relógio começa.'],
    tap: [[0, 1, 0]], tip: 'É o mais rápido dos três relógios.',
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
    notes: ['Cave 2 de fundo. Pó no meio e um bloco em cada ponta.', 'Piso em cima do pó. Uma tocha em cima de cada bloco da ponta.', 'Bloco sobre a tocha e pistão grudento: ele já estica. Cole a madeira nele. Placas dos dois lados.', 'Mais dois pistões e duas madeiras. Pó em cima do bloco de cada ponta.', 'Acabamento: cubra os pistões.'],
    tap: [[3, 2, 2]], tip: 'A tocha deixa a porta fechada. A placa apaga a tocha e abre.',
  },
  {
    id: 'maquina-voadora', name: 'Máquina voadora', icon: 'slime_block', cat: 'diversao', level: 3,
    text: 'Anda sozinha pelo ar com só 6 blocos.',
    layers: [
      `. . . . . . . . . . . . . . C
       C . . . . . . . . . . . . . C`,
      `. . P> J O> . . . . . . . . . X
       N O< J A< . . . . . . . . . . X`,
    ],
    notes: ['Só apoios: a máquina fica 1 bloco acima do chão.', 'Obsidiana e bloco musical primeiro. Pistões olham para os slimes; observadores, para fora.'],
    tap: [[0, 1, 1]], tip: 'Clique no bloco musical para partir. Slime gruda: deixe o caminho livre.',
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
    notes: ['Tochas presas na lateral dos blocos, viradas para você. A lâmpada da frente vale 1.', 'Alavancas em cima dos blocos de trás. Esta lâmpada vale 2.'],
    tap: [[0, 1, 0], [4, 1, 0]], ask: 'Ligue uma alavanca, depois a outra', tip: 'Uma alavanca: 1. As duas: 2.',
  },
];
