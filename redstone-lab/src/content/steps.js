// Ajudantes para escrever lições. Nas opções: '*' = certa, '#id' = ícone. Formato em NOTES.md.
export const see = (text, world, goal, x) => ({ type: 'see', text, world, goal, ...x });
export const quiz = (text, opts, why, x) => ({
  type: 'quiz', text, why, answer: opts.findIndex(o => o[0] === '*'),
  options: opts.map(o => o.replace(/^\*/, '')).map(o => (o[0] === '#' ? { icon: o.slice(1) } : { text: o })), ...x,
});
export const tap = (text, world, answer, among, play, why, x) => ({ type: 'tap', text, world, answer, among, play, why, ...x });
export const match = (text, ...pairs) => ({ type: 'match', text, pairs });
export const build = (text, world, tray, check, solution, hint, x) => ({ type: 'build', text, world, tray, check, solution, hint, ...x });
export const lesson = (id, title, icon, ...steps) => ({ id, title, icon, steps });
export const touch = (...p) => ({ touch: p }); // meta: tocar em cada um destes blocos ([x, y, z, vezes])
