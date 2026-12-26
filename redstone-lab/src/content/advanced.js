// Lições avançadas, encaixadas na trilha por lessons.js. Formato em NOTES.md.
import { see, quiz, tap, build, lesson, touch } from './steps.js';

// ---------- circuitos ----------
// Laço de comparadores: cantos de bloco, então nada se perde na volta. m = [cima, direita, baixo, esquerda]
const LOOP = (from, [a, b, c, d], end) => [`${from} S ${a} S . . . / . . ${d} . ${b} . . . / . . S ${c} S ${end}`];
// Seletor: azul à esquerda, amarela à direita. A do meio corta uma pelo lado e solta a outra
const MUX = ([a, r, t, d, b], [A, M, B] = ['l', 'l', 'l']) => [
  `C . . . . / ${a} ${r} S . Y / d . ${t} ${d} ${b} / d . . . d / d d L d d`,
  `${A} . . . . / . . ${M} . ${B} / . . . . . / . . . . . / . . . . .`];
// Pistão duplo: o observador do slime dispara de novo sempre que a máquina anda
const TWIN = (o, r, [p, j, q, v]) => [
  `S G G X X X . . . / d ${r} ${p} ${j} ${q} R . . L / . . . ${v} . L . . .`,
  `l ${o} d d d d . . . / . . . . . . . . . / . . . . . . . . .`];
// Cofre com ordem: a amarela trava o que a azul deixou
const ORDER = (lock, wire, mem, out) => [`. Y t> . / . ${lock} ${wire} . / C ${mem} ${out} D>`, '. l . . / . . . . / l . . .'];

export const EXTRA = [
  // ---------- unidade 5: contar e guardar números ----------
  { unit: 'u5', after: 'cobre', lesson: lesson('contador', 'Contador', 'copper_bulb',
    see('Cada pisada soma 1. A direita vale 1, a esquerda vale 2. Conte até 3!', ['U t< S c< U p'], touch([5, 0, 0, 3])),
    quiz('Só a da esquerda acesa. Que número é?', ['1', '*2', '3'], 'Esquerda vale 2, direita vale 1. É binário!', { world: ['U+ t< S c< U p'] }),
    quiz('Quando a luz da esquerda troca?', ['Quando a direita acende', '*Quando a direita apaga', 'A cada pisada'], 'Ela apaga, a tocha volta a acender e manda o pulso.'),
    build('Ligue as duas lâmpadas para contar até 3.', ['U . S . U p'], ['c<', 't<', 'r<', 'd'], { press: [5, 0, 0], count: [[0, 0, 0], [4, 0, 0]] }, [[3, 0, 0, 'c<'], [1, 0, 0, 't<']], 'Leia a da direita e inverta o sinal com uma tocha.'),
    build('Mais uma casa: agora conte até 7.', ['. . S . U t< S c< U p'], ['U', 'c<', 't<', 'r<'], { press: [9, 0, 0], count: [[0, 0, 0], [4, 0, 0], [8, 0, 0]] }, [[3, 0, 0, 'c<'], [1, 0, 0, 't<'], [0, 0, 0, 'U']], 'Repita o mesmo caminho e termine com outra lâmpada.'),
    quiz('Com 4 lâmpadas, até quanto ele conta?', ['8', '*15', '16'], '8 + 4 + 2 + 1 = 15.')) },
  { unit: 'u5', after: 'contador', lesson: lesson('laco', 'Número guardado', 'comparator',
    see('Toque 3 vezes: o barril enche e esvazia, mas o número fica!', LOOP('B13 c>', ['c>', 'cv', 'c<', 'c^'], 'c> d L'), touch([0, 0, 0, 3]), { power: true }),
    quiz('O sinal dá voltas. Por que ele não enfraquece?', ['*Não tem pó na volta', 'O barril está cheio', 'O comparador dá 15'], 'Só o pó gasta força. Bloco e comparador, não.'),
    build('Feche o laço: o número não pode se perder.', LOOP('B13 c>', ['.', '.', '.', '.'], 'c> d L'), ['c>', 'cv', 'c<', 'c^'], { in: [[0, 0, 0]], out: [[7, 0, 2]], rows: Array(16).fill('1>1') }, [[3, 0, 0, 'c>'], [4, 0, 1, 'cv'], [3, 0, 2, 'c<'], [2, 0, 1, 'c^']], 'Quatro comparadores em roda, um atrás do outro.', { power: true }),
    quiz('Uma lâmpada guarda 2 estados. E este laço?', ['4', '15', '*16'], 'Qualquer força de 0 a 15.'),
    build('A placa de trás grava. Faça a da frente zerar!', ['S c> S . . . / c^ . cv . . . / S . S c> d L / . . . . . . / . p . . . .', 'p . . . . . / . . . . . . / . . . . . . / . . . . . . / . . . . . .'], ['c<', 's<', 'r^'], { in: [[0, 1, 0], [1, 0, 4]], out: [[5, 0, 2]], rows: ['10>1', '00>1', '01>0', '00>0', '10>1'] }, [[1, 0, 2, 's<'], [1, 0, 3, 'r^']], '15 contra 15: só subtraindo dá zero.')) },
  // ---------- unidade 6: escolher ----------
  { unit: 'u6', after: 'rs', lesson: lesson('seletor', 'Quem passa?', 'lever',
    see('A do meio escolhe quem passa: azul ou amarela. Acenda a luz!', MUX(['sv', 'r<', 'tv', 'd', 'sv'], ['l+', 'l+', 'l']), { on: [2, 0, 4] }),
    quiz('A do meio está desligada. Quem manda na luz?', ['*A azul', 'A amarela', 'As duas'], 'A tocha acesa corta a amarela: 15 − 15 = 0.', { world: MUX(['sv', 'r<', 'tv', 'd', 'sv']) }),
    build('Monte o seletor. Do meio desligada: azul. Ligada: amarela.', MUX(['.', '.', '.', '.', '.']), ['sv', 'r<', 'tv', 'd'], { in: [[0, 1, 0], [4, 1, 1], [2, 1, 1]], out: [[2, 0, 4]], rows: ['000>0', '100>1', '010>0', '110>1', '001>0', '101>0', '011>1', '111>1'] }, [[0, 0, 1, 'sv'], [1, 0, 1, 'r<'], [2, 0, 2, 'tv'], [3, 0, 2, 'd'], [4, 0, 2, 'sv']], 'Corte pelo lado: direto na azul, invertido na amarela.'),
    quiz('Para escolher entre 4 entradas, quantas alavancas?', ['*2', '3', '4'], '2 alavancas têm 4 combinações: 2 × 2.'),
    build('Outro jeito: um bloco que troca de caminho.', ['. . . . . r< Y / L d d . S r< C / . . . . . . . / . . . . l . .', '. . . . . . l / . . . . . . l / . . . . . . . / . . . . . . .'], ['d', 'P^', 'A^'], { in: [[6, 1, 1], [6, 1, 0], [4, 0, 3]], out: [[0, 0, 1]], rows: ['000>0', '100>1', '010>0', '110>1', '001>0', '101>0', '011>1', '111>1', '100>1'] }, [[4, 0, 2, 'A^'], [3, 0, 0, 'd'], [3, 0, 1, 'd']], 'O bloco leva o sinal. Quem empurra e traz de volta?')) },
  // ---------- unidade 7: pulsos, pistões e a prova final ----------
  { unit: 'u7', after: 'pulso', lesson: lesson('larga', 'Larga e busca', 'sticky_piston',
    see('Pulso curto: o pistão larga o bloco. Toque de novo e ele busca!', ['L . R A< O> l'], touch([5, 0, 0, 2])),
    quiz('Por que o pistão grudento largou o bloco?', ['*O pulso foi curto demais', 'O bloco é pesado', 'O slime secou'], 'Com 1 tick, ele volta antes de o bloco chegar. Só na Java!'),
    tap('O repetidor estica o pulso. Qual luz continua acesa?', ['L . R A< d d . . / . . . . . d O> l / L . R A< r<2 d . .'], [0, 0, 0], [[0, 0, 0], [0, 0, 2]], [7, 0, 1], 'Com pulso longo, o pistão traz o bloco de volta.'),
    build('Cada toque na alavanca deve trocar a luz.', ['L . . . . l'], ['O>', 'P<', 'A<', 'R'], { in: [[5, 0, 0]], out: [[0, 0, 0]], rows: ['0>0', '1>1', '0>0', '1>1'], flip: true }, [[4, 0, 0, 'O>'], [3, 0, 0, 'A<'], [2, 0, 0, 'R']], 'Quem vê a alavanca? Quem empurra? O que acende a luz?'),
    build('Duas alavancas, uma luz: cada uma sempre troca.', ['. . . . . . . l / L . R A< . . . . / . . . . . . . l'], ['d', 'r<', 'O>'], { in: [[7, 0, 0], [7, 0, 2]], out: [[0, 0, 1]], rows: ['00>0', '10>1', '11>0', '01>1', '00>0'], flip: true }, [[6, 0, 0, 'O>'], [6, 0, 2, 'O>'], [5, 0, 0, 'd'], [5, 0, 1, 'd'], [5, 0, 2, 'd'], [4, 0, 1, 'd']], 'Um observador para cada alavanca. O pó junta os dois.'),
    quiz('Onde este circuito guarda o estado?', ['*No lugar do bloco', 'Na alavanca', 'No observador'], 'Perto da luz, acesa. Longe, apagada.')) },
  { unit: 'u7', after: 'sequencia', lesson: lesson('extensor', 'Pistão duplo', 'piston',
    see('Um pistão leva o bloco 1 casa. Esta máquina leva 2. Ligue!', TWIN('O<', 'r>4', ['A>', 'J', 'A>', 'Ov']), { on: [8, 0, 1] }),
    quiz('O que o slime faz aqui?', ['*Leva o 2º pistão junto', 'Acende a luz', 'Atrasa o sinal'], 'O grudento só puxa 1 bloco. O slime puxa os vizinhos.'),
    tap('Depois de ligar, qual pistão fica esticado?', TWIN('O<', 'r>4', ['A>', 'J', 'A>', 'Ov']), [2, 0, 1], [[2, 0, 1], [4, 0, 1]], [0, 1, 0], 'O da ponta só recebe toques curtos: leva e larga.'),
    build('Faltam os dois olhos e o atraso.', TWIN('.', '.', ['A>', 'J', 'A>', '.']), ['O<', 'Ov', 'r>1', 'r>4'], { in: [[0, 1, 0]], out: [[5, 0, 2], [8, 0, 1]], rows: ['0>10', '1>01', '0>10', '1>01'] }, [[1, 1, 0, 'O<'], [1, 0, 1, 'r>4'], [3, 0, 2, 'Ov']], 'Um olho na alavanca, outro grudado no slime.'),
    quiz('Pistão esticado pode ser empurrado?', ['Pode', '*Não pode'], 'Por isso o da ponta recolhe antes de a máquina andar.'),
    build('Agora é com você: o bloco deve ir e voltar 2 casas.', TWIN('.', '.', ['.', 'J', '.', 'Ov']), ['A>', 'P>', 'O<', 'r>4'], { in: [[0, 1, 0]], out: [[5, 0, 2], [8, 0, 1]], rows: ['0>10', '1>01', '0>10', '1>01'] }, [[2, 0, 1, 'A>'], [4, 0, 1, 'A>'], [1, 0, 1, 'r>4'], [1, 1, 0, 'O<']], 'Dois pistões que puxam, o atraso e o olho na alavanca.')) },
  { unit: 'u7', after: 'final', lesson: lesson('mestre', 'Sem rodinhas', 'redstone_block',
    see('Cofre com ordem: ligue primeiro a azul, depois a amarela.', ORDER('rv', 'd', 'r>', 's>'), { on: [3, 0, 2] }),
    quiz('Amarela primeiro: por que não abre?', ['*O repetidor travou vazio', 'Faltou força', 'A tocha queimou'], 'A amarela congela o que a azul deixou.'),
    build('Monte o cofre com ordem.', ORDER('.', '.', '.', '.'), ['r>', 'rv', 's>', 'd'], { in: [[0, 1, 2], [1, 1, 0]], out: [[3, 0, 2]], rows: ['00>0', '01>0', '11>0', '10>0', '11>1', '01>1', '00>0'] }, [[1, 0, 1, 'rv'], [1, 0, 2, 'r>'], [2, 0, 1, 'd'], [2, 0, 2, 's>']], 'A azul passa por um repetidor que a amarela trava.'),
    build('Do zero: acenda só com as duas ligadas.', ['C . Y . . / . . . . . / . . . . S / . . . . . / . . . . L', 'l . l . . / . . . . . / . . . . . / . . . . . / . . . . .'], ['tv', 'd', 'r>'], { in: [[0, 1, 0], [2, 1, 0]], out: [[4, 0, 4]], rows: ['00>0', '10>0', '01>0', '11>1'] }, [[0, 0, 1, 'tv'], [2, 0, 1, 'tv'], [0, 0, 2, 'd'], [1, 0, 2, 'd'], [2, 0, 2, 'd'], [3, 0, 2, 'd'], [4, 0, 3, 'tv']], 'Inverta as duas, junte no pó e inverta de novo.'),
    build('Do zero: uma placa que liga e desliga um pisca-pisca.', ['p . . . . L / . . . . . . / . . . . . .'], ['U', 's>', 'r^4', 'd'], { blink: [5, 0, 0], start: [0, 0, 0], starts: false }, [[1, 0, 0, 'U'], [2, 0, 0, 's>'], [3, 0, 0, 'd'], [4, 0, 0, 'd'], [3, 0, 1, 'd'], [3, 0, 2, 'd'], [2, 0, 2, 'd'], [2, 0, 1, 'r^4']], 'Lembrar, ler e devolver o sinal pelo lado, com atraso.')) },
];
