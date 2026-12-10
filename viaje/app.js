// Bitácora de viaje · geomav.me/viaje
// Lectura pública desde Supabase; edición offline-first: todo cambio se guarda en IndexedDB
// (cola "outbox" + fotos en "blobs") y se sube solo cuando hay señal.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => Number(n || 0).toLocaleString('es-CL');
const fd = f => { const [, m, d] = String(f).split('-'); return d + '/' + m; };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
const ahora = () => new Date().toISOString();
const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3500); };

const SB = (window.supabase && window.CFG) ? supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const PUB = (window.CFG ? CFG.url : '') + '/storage/v1/object/public/fotos/';

// ---------- IndexedDB mínimo ----------
const idb = (() => {
  let dbp;
  const db = () => dbp || (dbp = new Promise((ok, ko) => {
    const r = indexedDB.open('viaje', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); d.createObjectStore('outbox', { keyPath: 'n', autoIncrement: true }); d.createObjectStore('blobs'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  }));
  const tx = (store, mode, fn) => db().then(d => new Promise((ok, ko) => {
    const t = d.transaction(store, mode); const req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req && req.result); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error);
  }));
  return {
    get: (s, k) => tx(s, 'readonly', st => st.get(k)),
    put: (s, v, k) => tx(s, 'readwrite', st => k === undefined ? st.put(v) : st.put(v, k)),
    del: (s, k) => tx(s, 'readwrite', st => st.delete(k)),
    all: s => tx(s, 'readonly', st => st.getAll())
  };
})();

// ---------- Estado ----------
let D = { exp: { titulo: 'América de punta a punta', vehiculo: 'Escarabajo 1982', autor: 'Enladrillado', instagram: 'pablocastilloarce', portada: null }, tramos: [], lugares: {}, jornadas: [], fotos: [], sitios: [] };
let tramoId = null, sel = -1, email = null, editor = false, admin = false, edList = [];
let booted = false, nPend = 0, syncErr = '', syncing = false;
const LOCAL = {};            // ruta de foto -> objectURL de la copia local (aún sin subir)
let newPlaces = {};          // lugares nuevos del formulario en curso
let pickFor = null;          // input de hito al que se le asigna el toque en el mapa
let sitePt = null;           // ubicación elegida para un sitio nuevo
let jFotos = [], sFotos = [];// fotos elegidas en los formularios: {blob,thumb,w,h,url}
let editId = null;           // jornada en edición
let P = null;                // proyección del mapa actual
let Z = 0;                   // zoom del mapa al ubicar (0 = ajustado a la ruta)
let picking = null;          // {kind:'hito',name} | {kind:'sit'} mientras se elige un punto en el mapa

const tramo = () => D.tramos.find(t => t.id === tramoId) || D.tramos[D.tramos.length - 1] || null;
const jorDe = t => t ? D.jornadas.filter(j => j.tramo_id === t.id).sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.creado || '') < (b.creado || '') ? -1 : 1) : [];
const ruta = j => j.hitos.length === 1 ? j.hitos[0] + ' (estadía)' : j.hitos.join(j.hitos.length === 2 ? ' → ' : ' · ');
const fotoSrc = (f, thumb) => { const p = thumb ? f.id + '_t.jpg' : f.ruta; return LOCAL[p] || PUB + p; };
const portadaSrc = () => D.exp.portada ? (LOCAL[D.exp.portada] || PUB + D.exp.portada) : 'portada.jpg';

// ---------- Datos: caché local, red y cola ----------
function applyRow(table, row) {
  if (table === 'lugares') { D.lugares[row.nombre] = [row.lat, row.lon]; return; }
  if (table === 'expedicion') { Object.assign(D.exp, row); return; }
  const arr = D[table]; const i = arr.findIndex(x => x.id === row.id);
  if (row.borrado) { if (i >= 0) arr.splice(i, 1); return; }
  if (i >= 0) arr[i] = Object.assign({}, arr[i], row); else arr.push(Object.assign({ creado: ahora() }, row));
}
async function overlayOutbox() {
  const ops = await idb.all('outbox').catch(() => []);
  nPend = ops.length;
  for (const op of ops) {
    applyRow(op.table, op.row);
    for (const b of op.blobs || []) if (!LOCAL[b.path]) { const bl = await idb.get('blobs', b.path).catch(() => null); if (bl) LOCAL[b.path] = URL.createObjectURL(bl); }
  }
}
async function saveCache() { try { await idb.put('kv', D, 'data'); } catch (_) {} }
async function loadCache() { try { const c = await idb.get('kv', 'data'); if (c) D = c; } catch (_) {} await overlayOutbox(); }
async function fetchAll() {
  if (!SB || !navigator.onLine) return false;
  const q = await Promise.all([
    SB.from('expedicion').select('*').eq('id', 1).maybeSingle(),
    SB.from('tramos').select('*').eq('borrado', false).order('orden'),
    SB.from('lugares').select('*'),
    SB.from('jornadas').select('*').eq('borrado', false).order('fecha'),
    SB.from('fotos').select('*').eq('borrado', false).order('creado'),
    SB.from('sitios').select('*').eq('borrado', false)
  ]);
  const bad = q.find(r => r.error); if (bad) throw bad.error;
  const [e, t, l, j, f, s] = q.map(r => r.data);
  D = { exp: e || D.exp, tramos: t, lugares: Object.fromEntries(l.map(x => [x.nombre, [x.lat, x.lon]])), jornadas: j, fotos: f, sitios: s };
  await overlayOutbox(); await saveCache();
  return true;
}
async function queue(table, row, blobs) {
  for (const b of blobs || []) { await idb.put('blobs', b.blob, b.path); LOCAL[b.path] = URL.createObjectURL(b.blob); }
  await idb.put('outbox', { table, row, blobs: (blobs || []).map(b => ({ path: b.path, type: 'image/jpeg' })) });
  applyRow(table, row); nPend++;
}
async function sync() {
  if (syncing || !SB || !navigator.onLine || !editor) { ui(); return; }
  syncing = true; syncErr = ''; ui();
  try {
    const ops = await idb.all('outbox');
    for (const op of ops) {
      for (const b of op.blobs || []) {
        const blob = await idb.get('blobs', b.path);
        if (!blob) continue;
        const { error } = await SB.storage.from('fotos').upload(b.path, blob, { contentType: b.type, upsert: true, cacheControl: '31536000' });
        if (error) throw error;
      }
      const { error } = await SB.from(op.table).upsert(op.row, op.table === 'lugares' ? { onConflict: 'nombre' } : undefined);
      if (error) throw error;
      await idb.del('outbox', op.n);
      for (const b of op.blobs || []) await idb.del('blobs', b.path);
      nPend = Math.max(0, nPend - 1); ui();
    }
    nPend = 0;
    await fetchAll(); render();
  } catch (e) { syncErr = (e && e.message) || 'error de red'; }
  syncing = false; ui();
}

// ---------- Mapa ----------
const GEO = (window.GEO || []).map(([n, rings]) => ({ n, rings: rings.map(r => { let a = 180, b = -180, c = 90, d = -90; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return { r, bb: [a, b, c, d] }; }) }));
function projFor(pts) {
  let a = 180, b = -180, c = 90, d = -90;
  for (const [la, lo] of pts) { a = Math.min(a, lo); b = Math.max(b, lo); c = Math.min(c, la); d = Math.max(d, la); }
  if (!pts.length) { a = -82; b = -34; c = -56; d = 13; }
  const cx = (a + b) / 2, cy = (c + d) / 2;
  let lonS = Math.max(b - a, 3) * 1.25 * 2 ** Z, latS = Math.max(d - c, 3) * 1.12 * 2 ** Z;
  const k = Math.cos(cy * Math.PI / 180), W = 400;
  let H = latS / (lonS * k) * W;
  if (H > 940) { H = 940; lonS = latS * W / (H * k); } else if (H < 320) { H = 320; latS = H * lonS * k / W; }
  const minLon = cx - lonS / 2, maxLat = cy + latS / 2, s = W / (lonS * k);
  return { W, H, x: lo => (lo - minLon) * k * s, y: la => (maxLat - la) * s, inv: (x, y) => [+(maxLat - y / s).toFixed(4), +(x / (k * s) + minLon).toFixed(4)], bb: [minLon, minLon + lonS, maxLat - latS, maxLat] };
}
let geoKey = '';
function drawMap(js, t) {
  const pts = []; for (const j of js) for (const h of j.hitos) if (D.lugares[h]) pts.push(D.lugares[h]);
  P = projFor(pts);
  const svg = $('svg'); svg.setAttribute('viewBox', `0 0 ${P.W} ${P.H.toFixed(0)}`);
  const key = P.bb.map(v => v.toFixed(2)).join();
  if (key !== geoKey) {
    geoKey = key; const [x0, x1, y0, y1] = P.bb;
    $('gGeo').innerHTML = `<rect width="${P.W}" height="${P.H}" fill="var(--sea)"/>` + GEO.map(c => {
      let dd = '';
      for (const { r, bb } of c.rings) {
        if (bb[1] < x0 - 1 || bb[0] > x1 + 1 || bb[3] < y0 - 1 || bb[2] > y1 + 1) continue;
        dd += 'M' + P.x(r[0]).toFixed(1) + ' ' + P.y(r[1]).toFixed(1);
        for (let i = 2; i < r.length; i += 2) dd += 'L' + P.x(r[i]).toFixed(1) + ' ' + P.y(r[i + 1]).toFixed(1);
        dd += 'Z';
      }
      return dd ? `<path class="cty" d="${dd}"><title>${esc(c.n)}</title></path>` : '';
    }).join('');
  }
  const ret = t && t.retorno_desde; let prev = null; let seg = '', hit = '';
  js.forEach((j, i) => {
    const p = j.hitos.map(h => D.lugares[h]).filter(Boolean).map(c => [P.x(c[1]), P.y(c[0])]);
    if (prev && p.length) p.unshift(prev);
    if (p.length) prev = p[p.length - 1];
    if (p.length < 2) return;
    const dd = 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
    seg += `<path class="seg ${ret && j.fecha >= ret ? 'ret' : 'ida'} ${i === sel ? 'on' : ''}" d="${dd}"/>`;
    hit += `<path class="hit" data-i="${i}" d="${dd}"><title>${esc(fd(j.fecha) + ' · ' + ruta(j))}</title></path>`;
  });
  $('gSeg').innerHTML = seg; $('gHit').innerHTML = hit;
  $('gPt').innerHTML = js.map((j, i) => { const c = D.lugares[j.hitos[j.hitos.length - 1]]; if (!c) return ''; return `<circle class="pt ${i === sel ? 'on' : ''}" data-i="${i}" cx="${P.x(c[1]).toFixed(1)}" cy="${P.y(c[0]).toFixed(1)}" r="${i === sel ? 6 : 3.4}"><title>${esc(j.hitos[j.hitos.length - 1])}</title></circle>`; }).join('');
  $('gSite').innerHTML = D.sitios.map(s => `<circle class="site" data-s="${esc(s.id)}" cx="${P.x(s.lon).toFixed(1)}" cy="${P.y(s.lat).toFixed(1)}" r="4.8"><title>${esc(s.nombre)}</title></circle>`).join('');
  const pc = $('pending'); const pp = pickPoint();
  if (pp) { pc.setAttribute('cx', P.x(pp[1])); pc.setAttribute('cy', P.y(pp[0])); pc.setAttribute('visibility', 'visible'); } else pc.setAttribute('visibility', 'hidden');
}
function pickPoint() { if (pane === 'sit' && ($('panel').classList.contains('open') || picking)) return sitePt; if (pane === 'jor' && pickFor) return newPlaces[pickFor.value.trim()] || null; return null; }

// ---------- Render público ----------
const COL = ['var(--g2)', '#8fb3cf', 'var(--or)', '#c9a23f', '#9b7ec8', '#d07a9a', '#5aa6a0', '#a0a0a0'];
function render() {
  const t = tramo(); if (t) tramoId = t.id;
  const js = jorDe(t);
  const tot = js.reduce((a, j) => a + (j.km || 0), 0);
  const paises = [...new Set(js.map(j => j.pais).filter(Boolean))];
  document.title = `${D.exp.titulo} · Bitácora`;
  $('titulo').textContent = D.exp.titulo;
  $('brand').innerHTML = `${esc(D.exp.autor || 'Bitácora')} <span>· Bitácora de expedición</span>`;
  const hi = $('heroImg'); const ps = portadaSrc(); if (hi.getAttribute('src') !== ps) hi.src = ps;
  if (js.length) {
    const [y, m, d] = js[js.length - 1].fecha.split('-');
    $('kick').textContent = `Bitácora de expedición · ${+d} ${MES[m - 1]} ${y}`;
    $('sub').innerHTML = `${esc(js[0].hitos[0])} → ${esc(js[js.length - 1].hitos[js[js.length - 1].hitos.length - 1])} · ${esc(D.exp.vehiculo)}` + (D.exp.instagram ? ` · <a href="https://instagram.com/${encodeURIComponent(D.exp.instagram)}" rel="noopener">@${esc(D.exp.instagram)}</a>` : '');
  } else { $('kick').textContent = 'Bitácora de expedición'; $('sub').textContent = (t ? t.nombre + ' · ' : '') + D.exp.vehiculo; }
  $('sKm').textContent = nf(tot) + ' km';
  $('sKmL').textContent = js.length ? `Odómetro real · ${(tot / js.length).toLocaleString('es-CL', { maximumFractionDigits: 1 })} km/día` : 'Odómetro real';
  $('sD').textContent = js.length; $('sP').textContent = paises.length;
  $('sOdo').textContent = t ? `Odómetro ${nf(t.odo_inicio)} → ${nf(t.odo_inicio + tot)} km` : '';
  $('tTit').textContent = `Bitácora · ${js.length} jornada${js.length === 1 ? '' : 's'}`;
  $('tramos').innerHTML = D.tramos.length > 1 ? D.tramos.map(x => `<button data-t="${esc(x.id)}" aria-pressed="${x.id === tramoId}">${esc(x.nombre)}</button>`).join('') : (t ? `<span class="pill">${esc(t.nombre)}</span>` : '');
  // tabla
  let ac = 0;
  $('tb').innerHTML = js.length ? js.map((j, i) => {
    ac += j.km || 0; const fs = D.fotos.filter(f => f.jornada_id === j.id); const n = fs.length;
    const row = `<tr data-i="${i}" tabindex="0" class="${i === sel ? 'on' : ''}"><td class="f">${fd(j.fecha)}</td><td>${esc(ruta(j))}${j.via ? ' <span class="flag">' + esc(j.via) + '</span>' : ''}<span class="flag">${esc(j.pais || '')}${n ? ' · <span class="cam">' + n + ' foto' + (n > 1 ? 's' : '') + '</span>' : ''}${j.nota ? ' · nota' : ''}</span></td><td class="n">${nf(j.km)}</td><td class="n">${nf(ac)}</td></tr>`;
    const det = i === sel ? `<tr class="det"><td colspan="4">${j.nota ? '<p>' + esc(j.nota) + '</p>' : ''}${n ? '<div class="thumbs">' + fs.map(f => `<img loading="lazy" src="${esc(fotoSrc(f, true))}" data-full="${esc(fotoSrc(f))}" alt="Foto ${esc(ruta(j))}">`).join('') + '</div>' : (j.nota ? '' : '<p style="color:var(--mute)">Sin nota ni fotos para esta jornada.</p>')}${editor ? `<div class="acts" style="margin-top:10px"><button class="ghost" data-edit="${esc(j.id)}">Editar</button></div>` : ''}</td></tr>` : '';
    return row + det;
  }).join('') : `<tr><td colspan="4"><div class="empty">Aún no hay jornadas en este tramo.</div></td></tr>`;
  drawMap(js, t);
  // países
  let pe = t && t.paises_est && Object.keys(t.paises_est).length ? t.paises_est : null, est = !!pe;
  if (!pe) { pe = {}; for (const j of js) if (j.pais) pe[j.pais] = (pe[j.pais] || 0) + (j.km || 0); }
  const pt = Object.values(pe).reduce((a, b) => a + b, 0) || 1;
  $('bar').innerHTML = Object.entries(pe).map(([k, v], i) => `<div style="width:${v / pt * 100}%;background:${COL[i % COL.length]}" title="${esc(k)}"></div>`).join('');
  $('barTxt').textContent = Object.keys(pe).length ? Object.entries(pe).map(([k, v]) => `${k} ${nf(v)} km (${(v / pt * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 })}%)`).join(' · ') + (est ? ' · estimación del viajero' : ' · suma de jornadas') : 'Sin datos aún.';
  // fotos
  const ids = new Set(js.map(j => j.id)); const byId = Object.fromEntries(js.map((j, i) => [j.id, i]));
  const fotos = D.fotos.filter(f => ids.has(f.jornada_id)).sort((a, b) => byId[a.jornada_id] - byId[b.jornada_id]);
  $('strip').innerHTML = fotos.length ? fotos.map(f => { const j = js[byId[f.jornada_id]]; return `<figure><img loading="lazy" src="${esc(fotoSrc(f, true))}" data-full="${esc(fotoSrc(f))}" data-i="${byId[f.jornada_id]}" alt="Foto ${esc(ruta(j))}"><figcaption>${fd(j.fecha)} · ${esc(j.hitos[j.hitos.length - 1])}</figcaption></figure>`; }).join('')
    : `<div class="empty" style="flex:1">Las fotos que suba el viajero aparecen aquí y dentro de cada jornada.</div>`;
  // sitios
  $('sites').innerHTML = D.sitios.length ? D.sitios.map(s => { const fs = D.fotos.filter(f => f.sitio_id === s.id); return `<div class="sitec"><b>${esc(s.nombre)}</b><span>${esc(s.tipo || 'Sitio')}</span>${s.nota ? '<p style="margin:6px 0 0">' + esc(s.nota) + '</p>' : ''}${fs.length ? '<div class="thumbs" style="margin-top:8px">' + fs.map(f => `<img loading="lazy" src="${esc(fotoSrc(f, true))}" data-full="${esc(fotoSrc(f))}" alt="Foto ${esc(s.nombre)}">`).join('') + '</div>' : ''}</div>`; }).join('') : '<div class="empty">Sin sitios marcados todavía.</div>';
  ui();
}
function ui() {
  const off = !navigator.onLine;
  $('net').classList.toggle('on', off);
  $('net').textContent = off ? (editor ? 'Sin señal · puedes seguir anotando; se sube solo al volver internet' : 'Sin señal · mostrando la última copia guardada') : '';
  $('btnEdit').classList.toggle('hide', !editor);
  $('btnLogin').textContent = editor ? 'Viaje' : 'Modo viajero';
  $('qPill').classList.toggle('hide', !(editor && nPend));
  $('qPill').textContent = `${nPend} por subir`;
  $('syncTxt').textContent = syncErr ? `No se pudo subir: ${syncErr}` : off ? `Sin señal · ${nPend} cambio(s) en cola` : syncing ? `Subiendo ${nPend}…` : nPend ? `${nPend} cambio(s) por subir` : 'Todo sincronizado';
  $('vLogin').classList.toggle('hide', !!email);
  $('vNo').classList.toggle('hide', !email || editor);
  $('vEdit').classList.toggle('hide', !editor);
  $('noMail').textContent = email || '';
  $('fEd').classList.toggle('hide', !admin);
  $('edList').textContent = edList.map(e => e.email + (e.rol === 'admin' ? ' (admin)' : '')).join(' · ');
  $('svg').classList.toggle('pick', !!picking);
}

// ---------- Interacción pública ----------
function pick(i) { sel = sel === i ? -1 : i; render(); if (sel >= 0) { const r = document.querySelector(`tr[data-i="${i}"]`); r && r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
$('tb').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]'); if (ed) { openPanel('jor'); loadJor(ed.dataset.edit); return; }
  const im = e.target.closest('img[data-full]'); if (im) { lightbox(im.dataset.full); return; }
  const r = e.target.closest('tr[data-i]'); if (r) pick(+r.dataset.i);
});
$('tb').addEventListener('keydown', e => { const r = e.target.closest('tr[data-i]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(+r.dataset.i); } });
$('strip').addEventListener('click', e => { const im = e.target.closest('img[data-full]'); if (im) lightbox(im.dataset.full); });
$('sites').addEventListener('click', e => { const im = e.target.closest('img[data-full]'); if (im) lightbox(im.dataset.full); });
$('prev').onclick = () => $('strip').scrollBy({ left: -300, behavior: 'smooth' });
$('next').onclick = () => $('strip').scrollBy({ left: 300, behavior: 'smooth' });
$('tramos').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { tramoId = b.dataset.t; sel = -1; try { localStorage.setItem('viaje-tramo', tramoId); } catch (_) {} render(); fillTramo(); } });
function lightbox(src) { $('lbImg').src = src; $('lb').classList.add('open'); $('lbClose').focus(); }
$('lbClose').onclick = () => $('lb').classList.remove('open');
$('lb').addEventListener('click', e => { if (e.target === $('lb')) $('lb').classList.remove('open'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('lb').classList.remove('open'); } });

$('svg').addEventListener('click', e => {
  if (picking) {
    const svg = $('svg'); const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse()); const c = P.inv(q.x, q.y);
    if (picking.kind === 'sit') { sitePt = c; $('sHint').textContent = `Ubicado en ${c[0]}, ${c[1]}.`; }
    else { newPlaces[picking.name] = c; }
    endPick(true); return;
  }
  const t = e.target.closest('[data-i]'); if (t) { pick(+t.dataset.i); return; }
  const s = e.target.closest('[data-s]'); if (s) { const x = D.sitios.find(v => v.id === s.dataset.s); if (x) toast(x.nombre + (x.tipo ? ' · ' + x.tipo : '')); }
});
function startPick(kind, name) {
  picking = { kind, name }; $('panel').classList.remove('open');
  $('pickTxt').textContent = kind === 'sit' ? 'Toca el mapa donde está el sitio' : `Toca el mapa donde está ${name}`;
  $('pickBar').classList.remove('hide'); $('svg').classList.add('pick');
  $('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function endPick(ok) {
  picking = null; Z = 0; $('pickBar').classList.add('hide'); $('panel').classList.add('open'); hitoHint();
  drawMap(jorDe(tramo()), tramo()); ui(); if (ok) toast('Ubicación guardada');
}
$('pickCancel').onclick = () => endPick(false);
$('pickOut').onclick = () => { Z = Math.min(Z + 1, 5); drawMap(jorDe(tramo()), tramo()); };
$('pickIn').onclick = () => { Z = Math.max(Z - 1, -3); drawMap(jorDe(tramo()), tramo()); };
$('pickGps').onclick = () => {
  if (!navigator.geolocation) return toast('Este teléfono no entrega ubicación');
  toast('Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition(pos => {
    const c = [+pos.coords.latitude.toFixed(4), +pos.coords.longitude.toFixed(4)];
    if (!picking) return;
    if (picking.kind === 'sit') { sitePt = c; $('sHint').textContent = `Ubicado en ${c[0]}, ${c[1]} (GPS).`; } else newPlaces[picking.name] = c;
    endPick(true);
  }, err => toast('No se pudo obtener el GPS: ' + err.message), { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
};
$('jPick').onclick = () => { const v = pickFor && pickFor.value.trim(); if (!v) return toast('Primero escribe el nombre del lugar'); startPick('hito', v); };
$('sPick').onclick = () => startPick('sit');

// KML para Google My Maps
$('kmlLink').addEventListener('click', e => {
  e.preventDefault(); const t = tramo(); const js = jorDe(t); if (!js.length) { toast('Aún no hay jornadas'); return; }
  const x = s => esc(s);
  const ret = t.retorno_desde; const seen = {}; let ac = 0; const pms = { i: [], r: [] }; const line = { i: [], r: [] };
  js.forEach(j => {
    const a0 = ac; ac += j.km || 0; const k = ret && j.fecha >= ret ? 'r' : 'i';
    j.hitos.forEach((h, n) => {
      const c = D.lugares[h]; if (!c) return; const s = c[1] + ',' + c[0] + ',0';
      if (k === 'r' && !line.r.length && line.i.length) line.r.push(line.i[line.i.length - 1]);
      if (line[k][line[k].length - 1] !== s) line[k].push(s);
      if (seen[h]) return; seen[h] = 1;
      pms[k].push(`<Placemark><name>${Object.keys(seen).length}. ${x(h)}</name><description>${x(`Llegada ${fd(j.fecha)} · km acumulado ${nf(n === 0 ? a0 : ac)} · ${j.pais || ''}`)}</description><styleUrl>#${k}</styleUrl><Point><coordinates>${s}</coordinates></Point></Placemark>`);
    });
  });
  const ln = (k, n) => line[k].length > 1 ? `<Placemark><name>${n}</name><styleUrl>#${k}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${line[k].join(' ')}</coordinates></LineString></Placemark>` : '';
  const kml = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(D.exp.titulo + ' · ' + t.nombre)}</name><description>${x(`${D.exp.vehiculo} · ${js.length} jornadas · ${nf(ac)} km. Trazado orientativo por hitos.`)}</description>
<Style id="i"><IconStyle><color>ff5c8a3e</color></IconStyle><LineStyle><color>ff5c8a3e</color><width>4</width></LineStyle></Style><Style id="r"><IconStyle><color>ff2b77e0</color></IconStyle><LineStyle><color>ff2b77e0</color><width>4</width></LineStyle></Style>
<Folder><name>Ida</name>${ln('i', 'Ruta de ida')}${pms.i.join('')}</Folder>${pms.r.length ? `<Folder><name>Retorno</name>${ln('r', 'Ruta de retorno')}${pms.r.join('')}</Folder>` : ''}
<Folder><name>Sitios</name>${D.sitios.map(s => `<Placemark><name>${x(s.nombre)}</name><description>${x([s.tipo, s.nota].filter(Boolean).join(' · '))}</description><Point><coordinates>${s.lon},${s.lat},0</coordinates></Point></Placemark>`).join('')}</Folder></Document></kml>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' }));
  a.download = (t.nombre || 'ruta').replace(/[^\wáéíóúñ-]+/gi, '-').toLowerCase() + '.kml'; document.body.appendChild(a); a.click(); a.remove();
  toast('Importa el archivo en Google My Maps para compartirlo');
});

// ---------- Panel del viajero ----------
let pane = 'jor';
function openPanel(p) { $('panel').classList.add('open'); if (p) setPane(p); if (location.hash !== '#viajero') history.replaceState(null, '', '#viajero'); ui(); }
function closePanel() { $('panel').classList.remove('open'); pickFor = null; if (location.hash === '#viajero') history.replaceState(null, '', location.pathname + location.search); drawMap(jorDe(tramo()), tramo()); ui(); }
function setPane(p) { pane = p; document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === p)); document.querySelectorAll('[data-pane]').forEach(x => x.classList.toggle('hide', x.dataset.pane !== p)); if (p === 'via') fillTramo(); drawMap(jorDe(tramo()), tramo()); ui(); }
$('btnLogin').onclick = () => openPanel(editor ? 'via' : null);
$('btnEdit').onclick = () => { openPanel('jor'); newJor(); };
$('pClose').onclick = closePanel;
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => setPane(b.dataset.tab));
$('syncBtn').onclick = () => { if (!navigator.onLine) toast('Sin señal: se sube solo cuando vuelva'); sync(); };

// login
$('fLogin').addEventListener('submit', async e => {
  e.preventDefault(); if (!SB) return toast('Sin conexión con el servidor');
  if (!navigator.onLine) return toast('Necesitas señal para entrar la primera vez');
  const mail = $('lEmail').value.trim();
  const { error } = await SB.auth.signInWithOtp({ email: mail, options: { emailRedirectTo: location.origin + location.pathname + '#viajero' } });
  if (error) return toast('No se pudo enviar: ' + error.message);
  $('fLogin').classList.add('hide'); $('fCode').classList.remove('hide'); toast('Te enviamos un correo');
});
$('fCode').addEventListener('submit', async e => {
  e.preventDefault(); const token = $('lCode').value.trim(); if (!token) return toast('Escribe el código o toca el enlace del correo');
  const { error } = await SB.auth.verifyOtp({ email: $('lEmail').value.trim(), token, type: 'email' });
  if (error) toast('Código no válido: ' + error.message);
});
$('lBack').onclick = () => { $('fCode').classList.add('hide'); $('fLogin').classList.remove('hide'); };
const logout = async () => { if (nPend && !confirm_(`Hay ${nPend} cambio(s) sin subir. ¿Salir igual? Se perderán.`)) return; await SB.auth.signOut(); };
function confirm_(m) { try { return window.confirm(m); } catch (_) { return true; } }
$('logout').onclick = logout; $('logout2').onclick = logout;

async function setUser(ses) {
  email = ses && ses.user ? ses.user.email : null;
  if (!email) { editor = admin = false; edList = []; try { localStorage.removeItem('viaje-rol'); } catch (_) {} ui(); render(); return; }
  try { const c = JSON.parse(localStorage.getItem('viaje-rol') || 'null'); if (c && c.email === email) { editor = c.editor; admin = c.admin; } } catch (_) {}
  ui();
  if (navigator.onLine) {
    const { data, error } = await SB.from('editores').select('email,rol');
    if (!error) {
      const me = (data || []).find(r => r.email.toLowerCase() === email.toLowerCase());
      editor = !!me; admin = !!me && me.rol === 'admin'; edList = data || [];
      try { localStorage.setItem('viaje-rol', JSON.stringify({ email, editor, admin })); } catch (_) {}
    }
  }
  render(); if (editor) { newJor(); sync(); if (window.tourAuto && booted) window.tourAuto('viajero'); }
}

// ----- Jornada -----
function lastOdo(beforeFecha, exceptId) { const t = tramo(); if (!t) return 0; return t.odo_inicio + jorDe(t).filter(j => j.id !== exceptId && (!beforeFecha || j.fecha <= beforeFecha)).reduce((a, j) => a + (j.km || 0), 0); }
function hitoRow(v, ph) {
  const d = document.createElement('div'); d.className = 'h';
  d.innerHTML = `<input list="lugares" placeholder="${esc(ph)}" value="${esc(v || '')}" aria-label="${esc(ph)}"><button type="button" class="ghost" title="Quitar parada" aria-label="Quitar parada">×</button>`;
  const inp = d.querySelector('input');
  inp.addEventListener('focus', () => { pickFor = inp; hitoHint(); drawMap(jorDe(tramo()), tramo()); });
  inp.addEventListener('input', () => { pickFor = inp; hitoHint(); });
  d.querySelector('button').onclick = () => { if ($('jHitos').children.length > 2) { d.remove(); relabel(); } else inp.value = ''; };
  return d;
}
function relabel() { const ins = [...$('jHitos').querySelectorAll('input')]; ins.forEach((x, i) => { const ph = i === 0 ? 'Desde' : i === ins.length - 1 ? 'Hasta (vacío = estadía)' : 'Parada intermedia'; x.placeholder = ph; x.setAttribute('aria-label', ph); }); }
function setHitos(arr) { const box = $('jHitos'); box.innerHTML = ''; const a = arr.length >= 2 ? arr : [arr[0] || '', '']; a.forEach(v => box.appendChild(hitoRow(v, ''))); relabel(); }
function hitoHint() {
  const v = pickFor ? pickFor.value.trim() : '';
  $('jHint').textContent = !v ? 'Escribe "Desde" y "Hasta". Un lugar nuevo se ubica en el mapa.' : D.lugares[v] ? `${v}: lugar conocido, ya está en el mapa.` : newPlaces[v] ? `${v}: ubicado en ${newPlaces[v][0]}, ${newPlaces[v][1]}.` : `${v} es nuevo: ubícalo en el mapa.`;
  $('jPick').classList.toggle('hide', !v || !!D.lugares[v]); $('jPick').textContent = newPlaces[v] ? `Cambiar ubicación de ${v}` : `Ubicar ${v} en el mapa`;
}
$('jAddH').onclick = () => { const box = $('jHitos'); box.insertBefore(hitoRow('', ''), box.lastElementChild); relabel(); box.children[box.children.length - 2].querySelector('input').focus(); };
function newJor() {
  editId = null; newPlaces = {}; jFotos = []; pickFor = null;
  const js = jorDe(tramo()); const last = js[js.length - 1];
  $('jMode').textContent = 'Nueva jornada'; $('jDel').classList.add('hide'); $('jSave').textContent = 'Guardar jornada';
  $('jFecha').value = hoy(); setHitos([last ? last.hitos[last.hitos.length - 1] : '', '']);
  ['jVia', 'jOdo', 'jKm', 'jNota'].forEach(id => $(id).value = ''); $('jFotos').value = '';
  $('jPais').value = last ? last.pais || '' : '';
  const o = lastOdo(); $('jOdo').placeholder = nf(o); $('jOdoH').textContent = `Último odómetro: ${nf(o)} km. Si anotas el odómetro, los km del día se calculan solos.`;
  thumbs(); hitoHint();
}
function loadJor(id) {
  const j = D.jornadas.find(x => x.id === id); if (!j) return;
  editId = id; newPlaces = {}; jFotos = []; pickFor = null; setPane('jor');
  $('jMode').textContent = `Editando la jornada del ${fd(j.fecha)}`; $('jDel').classList.remove('hide'); $('jSave').textContent = 'Guardar cambios';
  $('jFecha').value = j.fecha; setHitos(j.hitos.length === 1 ? [j.hitos[0], ''] : j.hitos);
  $('jVia').value = j.via || ''; $('jKm').value = j.km; $('jPais').value = j.pais || ''; $('jNota').value = j.nota || ''; $('jFotos').value = '';
  const o = lastOdo(j.fecha, j.id); $('jOdo').value = ''; $('jOdo').placeholder = nf(o + j.km); $('jOdoH').textContent = `Odómetro antes de esta jornada: ${nf(o)} km.`;
  thumbs(); hitoHint();
}
$('jNew').onclick = newJor;
$('jOdo').addEventListener('input', () => { const o = +$('jOdo').value, last = editId ? lastOdo($('jFecha').value, editId) : lastOdo(); if (o > last) $('jKm').value = o - last; });
function thumbs() {
  const old = editId ? D.fotos.filter(f => f.jornada_id === editId) : [];
  $('jThumbs').innerHTML = old.map(f => `<span class="x"><img src="${esc(fotoSrc(f, true))}" alt="Foto"><button type="button" class="danger" data-rm="${esc(f.id)}" style="background:#fff">Quitar</button></span>`).join('') + jFotos.map((f, i) => `<span class="x"><img src="${f.url}" alt="Foto nueva"><button type="button" class="danger" data-rmn="${i}" style="background:#fff">Quitar</button></span>`).join('');
  $('sThumbs').innerHTML = sFotos.map(f => `<img src="${f.url}" alt="Foto nueva">`).join('');
}
$('jThumbs').addEventListener('click', async e => {
  const b = e.target.closest('[data-rm]'); if (b) { await queue('fotos', { id: b.dataset.rm, borrado: true }); await saveCache(); render(); thumbs(); sync(); toast('Foto quitada'); return; }
  const n = e.target.closest('[data-rmn]'); if (n) { jFotos.splice(+n.dataset.rmn, 1); thumbs(); }
});
async function shrink(file, max, q) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const r = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * r); c.height = Math.round(im.naturalHeight * r);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
    return { blob, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}
async function pickFotos(input, arr, hintId) {
  let a = 0, b = 0; const files = [...input.files];
  for (const f of files) {
    try { const big = await shrink(f, 1600, .82), th = await shrink(f, 420, .72); a += f.size; b += big.blob.size + th.blob.size; arr.push({ blob: big.blob, thumb: th.blob, w: big.w, h: big.h, url: URL.createObjectURL(th.blob) }); }
    catch (_) { toast('No se pudo leer ' + f.name); }
  }
  input.value = ''; thumbs();
  if (files.length && hintId) $(hintId).textContent = `${files.length} foto(s): ${(a / 1048576).toFixed(1)} MB → ${(b / 1048576).toFixed(2)} MB al achicarlas.`;
}
$('jFotos').addEventListener('change', e => pickFotos(e.target, jFotos, 'jFotosH'));
$('sFotos').addEventListener('change', e => pickFotos(e.target, sFotos, null));
async function queueFotos(arr, ref) {
  for (const f of arr) {
    const id = uuid();
    await queue('fotos', Object.assign({ id, ruta: id + '.jpg', ancho: f.w, alto: f.h }, ref), [{ path: id + '.jpg', blob: f.blob }, { path: id + '_t.jpg', blob: f.thumb }]);
  }
}
$('fJor').addEventListener('submit', async e => {
  e.preventDefault(); const t = tramo(); if (!t) return toast('Primero crea un tramo en la pestaña Viaje');
  let hs = [...$('jHitos').querySelectorAll('input')].map(x => x.value.trim()).filter(Boolean);
  if (!hs.length) return toast('Escribe al menos el lugar de partida');
  hs = hs.filter((h, i) => i === 0 || h !== hs[i - 1]);
  const falta = hs.find(h => !D.lugares[h] && !newPlaces[h]); if (falta) { return startPick('hito', falta); }
  const km = Math.max(0, Math.round(+$('jKm').value || 0));
  for (const h of hs) if (!D.lugares[h]) await queue('lugares', { nombre: h, lat: newPlaces[h][0], lon: newPlaces[h][1], actualizado: ahora() });
  const id = editId || uuid();
  await queue('jornadas', { id, tramo_id: editId ? (D.jornadas.find(j => j.id === id) || {}).tramo_id || t.id : t.id, fecha: $('jFecha').value, hitos: hs, km, pais: $('jPais').value.trim() || null, via: $('jVia').value.trim() || null, nota: $('jNota').value.trim() || null, actualizado: ahora() });
  await queueFotos(jFotos, { jornada_id: id });
  await saveCache();
  const msg = navigator.onLine ? 'Jornada guardada' : 'Guardada en el teléfono; se sube al volver la señal';
  sel = jorDe(t).findIndex(j => j.id === id); render(); newJor(); toast(msg); sync();
});
$('jDel').onclick = async () => {
  if (!editId || !confirm_('¿Borrar esta jornada?')) return;
  await queue('jornadas', { id: editId, borrado: true, actualizado: ahora() }); await saveCache(); sel = -1; render(); newJor(); sync(); toast('Jornada borrada');
};

// ----- Sitio -----
$('fSit').addEventListener('submit', async e => {
  e.preventDefault(); if (!sitePt) return startPick('sit');
  const id = uuid();
  await queue('sitios', { id, nombre: $('sNom').value.trim(), tipo: $('sTipo').value.trim() || null, nota: $('sNota').value.trim() || null, lat: sitePt[0], lon: sitePt[1], actualizado: ahora() });
  await queueFotos(sFotos, { sitio_id: id }); await saveCache();
  sFotos = []; sitePt = null; e.target.reset(); $('sHint').textContent = 'Falta ubicar el sitio en el mapa.'; thumbs(); render(); sync(); toast('Sitio guardado');
});

// ----- Viaje: tramo, portada, editores -----
function fillTramo() {
  const t = tramo(); $('tNom').value = t ? t.nombre : ''; $('tOdo').value = t ? t.odo_inicio : ''; $('tRet').value = t && t.retorno_desde || '';
  $('tPaises').value = t && t.paises_est ? Object.entries(t.paises_est).map(([k, v]) => `${k} ${v}`).join(', ') : '';
  $('eTit').value = D.exp.titulo || ''; $('eVeh').value = D.exp.vehiculo || '';
}
function parsePaises(s) { const o = {}; for (const p of s.split(',')) { const m = p.trim().match(/^(.+?)\s+([\d.]+)$/); if (m) o[m[1].trim()] = parseInt(m[2].replace(/\./g, ''), 10); } return Object.keys(o).length ? o : null; }
$('fTramo').addEventListener('submit', async e => {
  e.preventDefault(); const t = tramo(); const id = t ? t.id : uuid();
  await queue('tramos', { id, nombre: $('tNom').value.trim(), orden: t ? t.orden : 1, odo_inicio: Math.round(+$('tOdo').value || 0), retorno_desde: $('tRet').value || null, paises_est: parsePaises($('tPaises').value), actualizado: ahora() });
  tramoId = id; await saveCache(); render(); sync(); toast('Tramo guardado');
});
$('tNew').onclick = async () => {
  const t = tramo(); const fin = t ? t.odo_inicio + jorDe(t).reduce((a, j) => a + (j.km || 0), 0) : 0;
  const id = uuid(); await queue('tramos', { id, nombre: 'Tramo nuevo', orden: (D.tramos.reduce((m, x) => Math.max(m, x.orden || 0), 0)) + 1, odo_inicio: fin, retorno_desde: null, paises_est: null, actualizado: ahora() });
  tramoId = id; try { localStorage.setItem('viaje-tramo', id); } catch (_) {} sel = -1; await saveCache(); render(); fillTramo(); sync(); toast('Tramo creado: ponle nombre y guarda'); $('tNom').focus();
};
$('fExp').addEventListener('submit', async e => {
  e.preventDefault(); const row = { id: 1, titulo: $('eTit').value.trim(), vehiculo: $('eVeh').value.trim(), actualizado: ahora() }; let blobs;
  const f = $('ePort').files[0];
  if (f) { const big = await shrink(f, 1600, .82); const p = 'portada-' + uuid() + '.jpg'; row.portada = p; blobs = [{ path: p, blob: big.blob }]; }
  await queue('expedicion', row, blobs); $('ePort').value = ''; await saveCache(); render(); sync(); toast('Portada guardada');
});
$('fEd').addEventListener('submit', async e => {
  e.preventDefault(); if (!navigator.onLine) return toast('Necesitas señal para dar permisos');
  const m = $('edMail').value.trim().toLowerCase(); if (!m) return;
  const { error } = await SB.from('editores').insert({ email: m, rol: 'editor' });
  if (error) return toast('No se pudo: ' + error.message);
  edList.push({ email: m, rol: 'editor' }); $('edMail').value = ''; ui(); toast('Listo: ' + m + ' ya puede editar');
});

// ---------- Recorrido guiado ----------
window.VIAJE = { openPanel, closePanel, setPane };
$('tourLink').addEventListener('click', e => { e.preventDefault(); window.tourShow && window.tourShow('visita'); });
$('tourViaj').onclick = () => window.tourShow && window.tourShow('viajero');

// ---------- Arranque ----------
window.addEventListener('online', () => { ui(); sync().then(() => fetchAll().then(render).catch(() => {})); });
window.addEventListener('offline', ui);
setInterval(() => { if (nPend && navigator.onLine) sync(); }, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

(async () => {
  try { tramoId = localStorage.getItem('viaje-tramo'); } catch (_) {}
  await loadCache(); if (D.tramos.length) render();
  try { if (await fetchAll()) render(); } catch (e) { if (!D.tramos.length) $('tb').innerHTML = `<tr><td colspan="4"><div class="empty">No se pudo cargar la bitácora. Revisa tu conexión.</div></td></tr>`; }
  if (!D.tramos.find(t => t.id === tramoId)) tramoId = null;
  render();
  if (SB) {
    SB.auth.onAuthStateChange((ev, ses) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(() => setUser(ses), 0); });
    const { data } = await SB.auth.getSession(); await setUser(data.session);
  }
  booted = true;
  if (location.hash === '#viajero') openPanel(editor ? 'jor' : null);
  if (window.tourAuto) window.tourAuto(editor ? 'viajero' : 'visita');
})();
}
