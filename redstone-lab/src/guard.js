// Reservas para WebView antigo e aviso no lugar de tela vazia. Só sintaxe de 2015: nada aqui passa pelo esbuild.
(function () {
  var E = Element.prototype, A = Array.prototype;
  if (!window.globalThis) window.globalThis = window; // Chrome < 71
  if (!E.replaceChildren) E.replaceChildren = function () { while (this.lastChild) this.removeChild(this.lastChild); this.append.apply(this, arguments); }; // < 86
  if (!E.toggleAttribute) E.toggleAttribute = function (n, on) { if (on === undefined) on = !this.hasAttribute(n); if (on) this.setAttribute(n, ''); else this.removeAttribute(n); return on; }; // < 69
  if (!Object.fromEntries) Object.fromEntries = function (list) { var o = {}; Array.from(list).forEach(function (e) { o[e[0]] = e[1]; }); return o; }; // < 73: sem isto o app nem abria
  if (!A.flat) { // < 69
    A.flat = function (d) { d = d === undefined ? 1 : d; return this.reduce(function (o, x) { return o.concat(Array.isArray(x) && d > 0 ? x.flat(d - 1) : [x]); }, []); };
    A.flatMap = function (f, t) { return this.map(f, t).flat(); };
  }
  window.naoAbriu = function () {
    document.body.innerHTML = '<div style="margin:auto;padding:32px;max-width:340px;text-align:center;font:18px/1.4 sans-serif;color:#2f1c21"><h2 style="font:700 24px sans-serif;margin:0 0 12px">Falta atualizar o Android</h2><p style="margin:0 0 20px">Atualize o Chrome e o "Android System WebView" na Play Store e abra o app de novo.</p></div>';
    if (!window.Android || !Android.openPlayStore) return;
    var b = document.createElement('button'); b.textContent = 'Abrir a Play Store';
    b.style.cssText = 'font:700 18px sans-serif;color:#fff;background:#4fb82e;border:0;border-radius:14px;padding:14px 20px'; b.onclick = function () { Android.openPlayStore(); };
    document.body.firstChild.appendChild(b);
  };
})();
