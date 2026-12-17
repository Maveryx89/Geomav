/* Diálogos propios de Pórticos: reemplazan window.prompt() y window.alert().
   window.PORTICOS_UI = {
     pedir({titulo, texto, campos:[{id,label,tipo,valor,placeholder,ayuda}], ok, cancelar}) -> Promise<{id:valor}|null>
     pin(titulo, {siempre, autor}) -> Promise<string>   ('' si cancela; pide también el nombre si falta)
     avisar(msg, tipo)  -> aviso que se cierra solo ('error' queda más tiempo)
     copiar(titulo, texto) -> muestra un texto para copiar a mano
   } */
(function(){
  if(window.PORTICOS_UI) return;
  var css = [
    '.dlg-ov{position:fixed;inset:0;z-index:2600;background:rgba(10,34,64,.5);display:flex;align-items:center;justify-content:center;padding:16px}',
    '.dlg-card{width:100%;max-width:380px;background:var(--paper-raised,#fff);color:var(--ink,#0A2240);border-radius:12px;box-shadow:0 20px 50px -12px rgba(0,0,0,.5);padding:16px;display:flex;flex-direction:column;gap:10px;font-family:var(--font-body,system-ui,sans-serif)}',
    '.dlg-t{margin:0;font-size:1rem;font-weight:700}',
    '.dlg-p{margin:0;font-size:.86rem;color:var(--ink-soft,rgba(10,34,64,.65));white-space:pre-line}',
    '.dlg-f{display:flex;flex-direction:column;gap:4px;font-size:.78rem;font-weight:600;color:var(--ink-soft,rgba(10,34,64,.65))}',
    '.dlg-f input{font:inherit;font-size:1rem;font-weight:400;color:var(--ink,#0A2240);background:var(--paper,#F4F3EF);border:1px solid var(--line-strong,rgba(10,34,64,.24));border-radius:8px;padding:10px 12px;min-height:42px;width:100%;box-sizing:border-box}',
    '.dlg-f input:focus{outline:2px solid var(--blueprint,#2C6B7E);outline-offset:1px}',
    '.dlg-h{font-size:.74rem;font-weight:400}',
    '.dlg-a{display:flex;gap:8px;justify-content:flex-end;margin-top:2px}',
    '.dlg-a button{font:inherit;font-size:.9rem;font-weight:600;border-radius:8px;padding:10px 16px;min-height:42px;cursor:pointer;border:1px solid var(--line-strong,rgba(10,34,64,.24));background:var(--paper-raised,#fff);color:var(--ink,#0A2240)}',
    '.dlg-a .dlg-ok{background:var(--accent,#D49A6A);border-color:var(--accent,#D49A6A);color:var(--accent-ink,#0A2240)}',
    '.dlg-toasts{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2700;display:flex;flex-direction:column;gap:8px;align-items:center;width:calc(100% - 24px);max-width:420px;pointer-events:none}',
    '.dlg-toast{pointer-events:auto;background:var(--ink,#0A2240);color:var(--paper,#F4F3EF);border-radius:10px;padding:10px 14px;font-size:.86rem;line-height:1.35;box-shadow:0 10px 28px -8px rgba(0,0,0,.45);white-space:pre-line;cursor:pointer}',
    '.dlg-toast.err{background:var(--danger,#B23B3B);color:#fff}',
    ':root[data-theme="dark"] .dlg-toast{background:#2A3644;color:#E8EDF3}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'dlg-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }

  function pedir(o){
    o = o || {};
    return new Promise(function(res){
      var campos = o.campos || [];
      var ov = document.createElement('div'); ov.className = 'dlg-ov';
      var h = '<form class="dlg-card" role="dialog" aria-modal="true" aria-label="' + esc(o.titulo || 'Dato requerido') + '" autocomplete="off">'
        + '<h2 class="dlg-t">' + esc(o.titulo || '') + '</h2>' + (o.texto ? '<p class="dlg-p">' + esc(o.texto) + '</p>' : '');
      campos.forEach(function(c, i){
        var tipo = c.tipo || 'text';
        h += '<label class="dlg-f">' + esc(c.label || '') + '<input data-k="' + esc(c.id) + '" type="' + esc(tipo) + '"'
          + (tipo === 'password' ? ' inputmode="numeric" maxlength="12"' : '') + ' value="' + esc(c.valor) + '" placeholder="' + esc(c.placeholder || '') + '"'
          + (c.solo ? ' readonly' : '') + '>' + (c.ayuda ? '<span class="dlg-h">' + esc(c.ayuda) + '</span>' : '') + '</label>';
      });
      h += '<div class="dlg-a">' + (o.sinCancelar ? '' : '<button type="button" class="dlg-no">' + esc(o.cancelar || 'Cancelar') + '</button>') + '<button type="submit" class="dlg-ok">' + esc(o.ok || 'Aceptar') + '</button></div></form>';
      ov.innerHTML = h; document.body.appendChild(ov);
      var prev = document.activeElement, hecho = false;
      function fin(v){ if(hecho) return; hecho = true; document.removeEventListener('keydown', tecla, true); ov.remove(); try{ if(prev && prev.focus) prev.focus(); }catch(e){} res(v); }
      function tecla(e){ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); fin(null); } }
      document.addEventListener('keydown', tecla, true);
      ov.addEventListener('mousedown', function(e){ if(e.target === ov && !o.sinCancelar) fin(null); });
      var no = ov.querySelector('.dlg-no'); if(no) no.onclick = function(){ fin(null); };
      ov.querySelector('form').onsubmit = function(e){
        e.preventDefault();
        var v = {}; Array.prototype.forEach.call(ov.querySelectorAll('input[data-k]'), function(i){ v[i.dataset.k] = i.value.trim(); });
        fin(v);
      };
      var primero = ov.querySelector('input:not([readonly])') || ov.querySelector('input');
      if(primero){ setTimeout(function(){ primero.focus(); if(primero.select) primero.select(); }, 30); }
    });
  }

  /* PIN (y nombre si aún no se ha dicho). siempre:true pide el PIN aunque ya esté guardado; autor:false no pide nombre. */
  function pin(titulo, o){
    o = o || {};
    var api = window.PORTICOS_API, au = window.PORTICOS_AUTOR;
    var guardado = api && api.getPin ? api.getPin() : '';
    var pidePin = !!o.siempre || !guardado;
    var pideNombre = o.autor !== false && au && au.get && !au.get();
    if(!pidePin && !pideNombre) return Promise.resolve(guardado);
    var campos = [];
    if(pideNombre) campos.push({ id:'autor', label:'Tu nombre', placeholder:'Queda en la bitácora de cambios' });
    if(pidePin) campos.push({ id:'pin', label:'PIN de edición', tipo:'password' });
    return pedir({ titulo: titulo || 'PIN de edición', campos: campos, ok: 'Continuar' }).then(function(v){
      if(!v) return '';
      if(pideNombre){ if(!v.autor) return ''; au.set(v.autor); }
      return pidePin ? (v.pin || '') : guardado;
    });
  }

  function avisar(msg, tipo){
    var box = document.getElementById('dlgToasts');
    if(!box){ box = document.createElement('div'); box.id = 'dlgToasts'; box.className = 'dlg-toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'dlg-toast' + (tipo === 'error' ? ' err' : ''); t.textContent = String(msg == null ? '' : msg);
    var chau = function(){ if(t.parentNode) t.remove(); };
    t.onclick = chau; box.appendChild(t);
    while(box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(chau, tipo === 'error' ? 7000 : 4000);
  }

  function copiar(titulo, texto){
    return pedir({ titulo: titulo, campos: [{ id:'t', label:'Selecciona y copia', valor: texto, solo: true }], ok: 'Listo', sinCancelar: true });
  }

  window.PORTICOS_UI = { pedir: pedir, pin: pin, avisar: avisar, copiar: copiar };

  /* alert() del navegador (bloqueante y feo en celular) pasa a ser un aviso que se cierra solo */
  window.alert = function(m){
    var t = String(m == null ? '' : m);
    avisar(t, /no se |sin conexi|incorrect|error|no hay|falt|inv[aá]lid|ingresa|escribe|elige|selecciona/i.test(t) ? 'error' : '');
  };
})();
