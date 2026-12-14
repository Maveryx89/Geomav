/* Menú contextual propio del Editor 360 (clic derecho).
   GEOMAV.ctxMenu(x, y, items) abre el menú; cada item es
   {t:'Texto', k:'Atajo', fn:function(){}, dis:true, sep:true, sub:[...], peligro:true}.
   Teclado: ↑ ↓ para moverse, Enter para elegir, → abre submenú, ← / Esc cierra. */
(function () {
  var G = window.GEOMAV = window.GEOMAV || {};
  var CSS = '#ctxM,.ctxS{position:fixed;z-index:100000;min-width:210px;max-width:320px;padding:5px;background:#fff;color:#0A2240;' +
    'border:1px solid rgba(10,34,64,.16);border-radius:10px;box-shadow:0 10px 30px rgba(10,34,64,.22);font:13px/1.3 Inter,system-ui,sans-serif;user-select:none}' +
    '#ctxM .ch,.ctxS .ch{padding:4px 10px 6px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:rgba(10,34,64,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.ctxI{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:6px;cursor:pointer;white-space:nowrap}' +
    '.ctxI .k{margin-left:auto;padding-left:16px;font-size:11px;color:rgba(10,34,64,.5)}' +
    '.ctxI.f,.ctxI:hover{background:#0A2240;color:#fff}.ctxI.f .k,.ctxI:hover .k{color:rgba(255,255,255,.7)}' +
    '.ctxI.p{color:#C0392B}.ctxI.p.f,.ctxI.p:hover{background:#C0392B;color:#fff}' +
    '.ctxI.d{opacity:.4;cursor:default;background:none!important;color:inherit!important}' +
    '.ctxSep{height:1px;margin:4px 6px;background:rgba(10,34,64,.12)}';
  var menus = [], foco = null;

  function cerrar(nivel) {
    nivel = nivel || 0;
    while (menus.length > nivel) { var m = menus.pop(); m.el.remove(); }
    if (!menus.length) { window.removeEventListener('keydown', tecla, true); document.removeEventListener('pointerdown', fuera, true); window.removeEventListener('blur', cerrarTodo); window.removeEventListener('resize', cerrarTodo); }
  }
  function cerrarTodo() { cerrar(0); }
  function fuera(e) { if (!e.target.closest || !e.target.closest('#ctxM,.ctxS')) cerrar(0); }
  function items(m) { return Array.prototype.slice.call(m.el.querySelectorAll('.ctxI:not(.d)')); }
  function marcar(m, el) {
    m.el.querySelectorAll('.ctxI.f').forEach(function (x) { x.classList.remove('f'); });
    if (el) { el.classList.add('f'); el.scrollIntoView && el.scrollIntoView({ block: 'nearest' }); }
    m.f = el;
  }
  function tecla(e) {
    var m = menus[menus.length - 1]; if (!m) return;
    var L = items(m), i = L.indexOf(m.f);
    if (e.key === 'Escape' || (e.key === 'ArrowLeft' && menus.length > 1)) { cerrar(menus.length - 1); }
    else if (e.key === 'ArrowDown') marcar(m, L[(i + 1) % L.length]);
    else if (e.key === 'ArrowUp') marcar(m, L[(i - 1 + L.length) % L.length]);
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { if (m.f) m.f.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    else if (e.key === 'Tab') cerrar(0);
    else return;
    e.preventDefault(); e.stopPropagation();
  }
  function posicionar(el, x, y, anchoPadre) {
    var w = el.offsetWidth, h = el.offsetHeight, W = window.innerWidth, H = window.innerHeight;
    if (x + w > W - 4) x = anchoPadre ? x - w - anchoPadre : W - w - 4;
    if (y + h > H - 4) y = Math.max(4, H - h - 4);
    el.style.left = Math.max(4, x) + 'px'; el.style.top = Math.max(4, y) + 'px';
  }
  function abrir(x, y, lista, titulo, nivel, anchoPadre) {
    cerrar(nivel);
    var el = document.createElement('div');
    el.className = nivel ? 'ctxS' : ''; if (!nivel) el.id = 'ctxM';
    el.setAttribute('role', 'menu');
    var m = { el: el, f: null };
    if (titulo) { var hd = document.createElement('div'); hd.className = 'ch'; hd.textContent = titulo; el.appendChild(hd); }
    (lista || []).forEach(function (it) {
      if (!it) return;
      if (it.sep) { var s = document.createElement('div'); s.className = 'ctxSep'; el.appendChild(s); return; }
      var d = document.createElement('div');
      d.className = 'ctxI' + (it.dis ? ' d' : '') + (it.peligro ? ' p' : '');
      d.setAttribute('role', 'menuitem'); if (it.id) d.setAttribute('data-ctx', it.id);
      d.innerHTML = '<span></span>' + (it.sub ? '<span class="k">▸</span>' : it.k ? '<span class="k"></span>' : '');
      d.firstChild.textContent = it.t; if (it.k && !it.sub) d.lastChild.textContent = it.k;
      if (it.title) d.title = it.title;
      d.addEventListener('mouseenter', function () {
        marcar(m, it.dis ? null : d);
        if (menus.length > nivel + 1 && menus[nivel + 1].de !== d) cerrar(nivel + 1);
        if (it.sub && !it.dis && (menus.length <= nivel + 1)) sub(d);
      });
      function sub(d) { var r = d.getBoundingClientRect(); abrir(r.right - 2, r.top - 5, it.sub, '', nivel + 1, r.width); menus[nivel + 1].de = d; var L2 = items(menus[nivel + 1]); marcar(menus[nivel + 1], L2[0]); }
      d.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); if (it.dis) return;
        if (it.sub) { if (menus.length <= nivel + 1) sub(d); return; }
        cerrar(0); if (it.fn) setTimeout(it.fn, 0);
      });
      el.appendChild(d);
    });
    if (!document.getElementById('ctxCss')) { var st = document.createElement('style'); st.id = 'ctxCss'; st.textContent = CSS; document.head.appendChild(st); }
    el.style.left = '-9999px'; el.style.top = '0'; document.body.appendChild(el);
    posicionar(el, x, y, anchoPadre);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); });
    menus.push(m);
    if (menus.length === 1) { window.addEventListener('keydown', tecla, true); document.addEventListener('pointerdown', fuera, true); window.addEventListener('blur', cerrarTodo); window.addEventListener('resize', cerrarTodo); }
    return el;
  }
  G.ctxMenu = function (x, y, lista, titulo) { return abrir(x, y, lista, titulo, 0, 0); };
  G.ctxMenu.cerrar = cerrarTodo;
  G.ctxMenu.abierto = function () { return menus.length > 0; };
  /* Deja el menú de Chrome solo donde sirve: campos de texto y texto seleccionado. */
  G.ctxMenu.nativo = function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return true;
    var s = window.getSelection && String(window.getSelection() || '');
    return !!s.trim();
  };
})();
