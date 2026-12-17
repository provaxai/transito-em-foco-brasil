// Pixel da Meta na página de vendas, só com a autorização da pessoa (LGPD). Mesma regra do app (src/nucleo/pixel.js):
// - Com META_PIXEL_ID vazio, nada é carregado e o aviso não aparece.
// - O script da Meta só é baixado depois do "Aceitar". "Recusar" ou o sinal "Não rastrear" do navegador = nada é carregado.
// - A escolha fica neste aparelho (localStorage). O app (app.provaxai.com.br) tem a própria escolha: são endereços diferentes.
// Para ligar: preencha o ID abaixo E em src/nucleo/config.js (META_PIXEL_ID).
(function () {
  var META_PIXEL_ID = '1803753087555620';
  if (!META_PIXEL_ID) return;
  var CHAVE = 'pxlt:cookies:v1';
  var carregado = false;

  function ler() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem(CHAVE, v); } catch (e) {} }
  function naoRastrear() { return navigator.doNotTrack === '1' || window.doNotTrack === '1'; }

  function carregar() {
    if (carregado) return;
    carregado = true;
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  // outros trechos da página chamam window.pxMeta('Lead') etc.
  window.pxMeta = function (nome, dados) {
    // eventos padrão da Meta usam 'track'; os nossos (ex.: Aula1Iniciada) usam 'trackCustom'
    var padrao = { Lead: 1, InitiateCheckout: 1, ViewContent: 1, PageView: 1 };
    try { if (carregado && window.fbq) window.fbq(padrao[nome] ? 'track' : 'trackCustom', nome, dados || {}); } catch (e) {}
  };

  function aviso() {
    if (document.getElementById('aviso-cookies')) return;
    var st = document.createElement('style');
    st.textContent = '#aviso-cookies{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;padding:14px 16px;background:#fff;color:#14213d;border:1.5px solid #9fb0d0;border-radius:16px;box-shadow:0 12px 30px -10px rgba(0,0,0,.45);font:15px/1.45 system-ui,sans-serif}' +
      '#aviso-cookies p{margin:0 0 10px}#aviso-cookies a{color:#1b4fb3}' +
      '#aviso-cookies .acoes{display:flex;gap:8px}' +
      '#aviso-cookies button{flex:1;min-height:44px;padding:8px 12px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;border:0}' +
      '#aviso-cookies .sim{background:#e8b22a;color:#1a1400}#aviso-cookies .nao{background:transparent;color:#14213d;box-shadow:inset 0 0 0 1.5px #14213d}';
    document.head.appendChild(st);
    var el = document.createElement('div');
    el.id = 'aviso-cookies';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Aviso de cookies');
    el.innerHTML = '<p>Usamos o <strong>Pixel da Meta</strong> (Facebook e Instagram) para medir se os nossos anúncios funcionam. Ele só liga se você aceitar. A página funciona igual se você recusar. <a href="https://app.provaxai.com.br/#/privacidade">Saiba mais</a></p>' +
      '<div class="acoes"><button type="button" class="sim" data-c="sim">Aceitar</button><button type="button" class="nao" data-c="nao">Recusar</button></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-c]') : null;
      if (!b) return;
      var sim = b.getAttribute('data-c') === 'sim';
      guardar(sim ? 'sim' : 'nao');
      el.remove();
      if (sim) carregar();
    });
    document.body.appendChild(el);
  }

  // quem toca num botão de assinar vai para a Hotmart: conta como início de compra
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href*="pay.hotmart.com"]') : null;
    if (a) window.pxMeta('InitiateCheckout');
  });

  if (naoRastrear()) return;
  var escolha = ler();
  if (escolha === 'sim') carregar();
  else if (escolha !== 'nao') aviso();
})();
