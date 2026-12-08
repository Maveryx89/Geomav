"use strict";
/* Registro de errores de Topo de Bolsillo. Guarda los últimos errores en este equipo (localStorage) y, si hay alguno,
   muestra un botón ⚠ abajo a la izquierda para verlos y copiarlos. No envía nada a internet. */
(function(){
  var KEY = 'topocalc-errores', MAX = 30;
  function leer(){ try{ return JSON.parse(localStorage.getItem(KEY) || '[]'); }catch(e){ return []; } }
  function guardar(l){ try{ localStorage.setItem(KEY, JSON.stringify(l.slice(-MAX))); }catch(e){} }
  function registrar(tipo, msg, donde){
    var m = String(msg || '').slice(0, 300); if(!m || /ResizeObserver loop/.test(m)) return;
    var l = leer(), u = l[l.length-1];
    if(u && u.m === m && u.p === location.pathname) u.n = (u.n || 1) + 1;
    else l.push({t:new Date().toISOString(), k:tipo, m:m, d:String(donde || '').slice(0, 200), p:location.pathname, v:window.TOPO_VERSION || '?', n:1});
    guardar(l); chip();
  }
  window.addEventListener('error', function(e){ if(e && e.message) registrar('error', e.message, ((e.filename || '').split('/').slice(-2).join('/')) + ':' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', function(e){ var r = e && e.reason; registrar('promesa', r && r.message ? r.message : r, ''); });

  function texto(){
    var l = leer(); var s = 'Topo de Bolsillo ' + (window.TOPO_VERSION || '?') + '\n' + navigator.userAgent + '\n\n';
    return s + l.map(function(x){ return x.t.replace('T',' ').slice(0,19) + ' · ' + x.v + ' · ' + x.p + '\n  ' + x.k + ': ' + x.m + (x.d ? ' (' + x.d + ')' : '') + (x.n > 1 ? ' ×' + x.n : ''); }).join('\n');
  }
  function btn(txt, fn){ var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.style.cssText = 'padding:8px 12px;border:1px solid #888;border-radius:8px;background:#fff;color:#0A2240;font:600 13px sans-serif;'; b.addEventListener('click', fn); return b; }
  function panel(){
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:12px;';
    var c = document.createElement('div'); c.style.cssText = 'background:#fff;color:#0A2240;border-radius:12px;padding:12px;max-width:560px;width:100%;max-height:85vh;display:flex;flex-direction:column;gap:8px;';
    var h = document.createElement('b'); h.textContent = 'Errores registrados en este equipo';
    var pre = document.createElement('pre'); pre.style.cssText = 'margin:0;overflow:auto;font:12px monospace;white-space:pre-wrap;word-break:break-word;flex:1;background:#f4f3ef;padding:8px;border-radius:8px;'; pre.textContent = texto();
    var fila = document.createElement('div'); fila.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    fila.appendChild(btn('Copiar', function(){ try{ navigator.clipboard.writeText(texto()); }catch(e){ var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } }));
    fila.appendChild(btn('Borrar', function(){ try{ localStorage.removeItem(KEY); }catch(e){} o.remove(); chip(); }));
    fila.appendChild(btn('Cerrar', function(){ o.remove(); }));
    c.appendChild(h); c.appendChild(pre); c.appendChild(fila); o.appendChild(c); document.body.appendChild(o);
  }
  function chip(){
    if(!document.body) return; var n = leer().length, el = document.getElementById('topoErrChip');
    if(!n){ if(el) el.remove(); return; }
    if(!el){ el = document.createElement('button'); el.id = 'topoErrChip'; el.type = 'button'; el.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99999;padding:6px 10px;border:0;border-radius:16px;background:#b23;color:#fff;font:600 12px sans-serif;opacity:.9;'; el.addEventListener('click', panel); document.body.appendChild(el); }
    el.textContent = '⚠ ' + n + (n === 1 ? ' error' : ' errores');
  }
  window.TopoErrores = {registrar:registrar, texto:texto};
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', chip); else chip();
})();
