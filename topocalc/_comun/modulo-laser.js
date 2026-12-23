"use strict";
/* Medidor láser Bosch GLM / PLR por Web Bluetooth (Chrome y Edge; en iPhone no existe).
   Protocolo: «MT connectivity protocol» 1.2.9 y «LRF command set» 2.5.0 de Bosch, comando 85 (Exchange data container).
   Trama:  C0 | comando | N | datos… | CRC-8 (polinomio A6, inicial AA).
   Uso:  const l = new LaserBosch({onEstado, onLectura, onLog});  await l.conectar();  l.medir();  l.desconectar(); */
const LASER_SERVICIOS = [
  ['02a6c0d0-0451-4000-b000-fb3210111989', '02a6c0d1-0451-4000-b000-fb3210111989'],   // GLM 50-27, 120 C y afines
  ['00005301-0000-0041-5253-534f46540000', '00004301-0000-0041-5253-534f46540000']    // GLM / PLR anteriores
];
const LASER_REF = ['delantera', 'trípode', 'trasera', 'pin'];
const LASER_MODOS = {1:'Distancia', 2:'Continua', 4:'Superficie', 7:'Volumen', 8:'Inclinación', 9:'Inclinación continua', 10:'Altura indirecta', 11:'Longitud indirecta', 13:'Doble altura indirecta', 15:'Superficie de pared', 16:'Suma', 17:'Resta', 22:'Nivel', 23:'Nivel continuo'};

function laserCRC8(bytes){
  let v = 0xAA;
  for(const b of bytes) for(let i = 7; i >= 0; i--){ const x = ((v >> 7) ^ (b >> i)) & 1; v = (v << 1) & 0xFF; if(x) v ^= 0xA6; }
  return v;
}
function laserTrama(cmd, datos){ const t = [0xC0, cmd, datos.length, ...datos]; return new Uint8Array([...t, laserCRC8(t)]); }
function laserHex(b){ return Array.from(b, x => x.toString(16).padStart(2, '0')).join(' ').toUpperCase(); }

/* Interpreta una trama. Devuelve {tipo:'medida', …} | {tipo:'ok'|'latido'|'aviso'|'error'|'desconocida', …}.
   medida: L = distancia medida (inclinada si hay ángulo), ang = ángulo en ° (+ hacia arriba) o null, h y v = componentes horizontal y vertical o null. */
function laserLeer(b){
  b = Array.from(b);
  if(b.length > 4 && b[0] !== 0xC0 && b[1] === 0xC0) b = b.slice(1);       // variantes que anteponen un número de secuencia
  if(b.length === 3 && (b[0] & 0xC0) === 0) return (b[0] & 0x0F) === 0 ? {tipo:'ok'} : {tipo:'error', txt:'el equipo rechazó la orden (estado ' + b[0] + ')'};
  if(b[0] !== 0xC0 || b.length < 4) return {tipo:'desconocida'};
  const n = b[2], fin = 3 + n;
  if(b.length < fin + 1) return {tipo:'desconocida'};
  if(laserCRC8(b.slice(0, fin)) !== b[fin]) return {tipo:'error', txt:'trama con error de transmisión (CRC)'};
  if(b[1] === 0x11) return {tipo:'latido'};
  if(b[1] !== 0x55 || n < 16) return {tipo:'desconocida'};
  const dv = new DataView(new Uint8Array(b.slice(3, fin)).buffer);
  const modo = b[3] >> 2, est = b[4], r = dv.getFloat32(4, true), c1 = dv.getFloat32(8, true), c2 = dv.getFloat32(12, true);
  const o = {tipo:'medida', modo, nombre: LASER_MODOS[modo] || ('Modo ' + modo), ref: b[3] & 3, bateriaBaja: !!(est & 4), temperatura: !!(est & 2),
             id: dv.getUint16(2, true), r, c1, c2, L:null, ang:null, h:null, v:null, continua:false};
  if(modo === 63) return {tipo:'error', txt:'el equipo informó un error de medición (código ' + r + ')'};
  const rad = Math.PI / 180;
  if(modo === 1 || modo === 2 || modo === 16 || modo === 17){ o.L = r; o.continua = modo === 2; }
  else if(modo === 8 || modo === 9){ o.ang = r; o.continua = modo === 9; }
  else if(modo === 10){ o.L = c1; o.ang = c2; o.h = c1 * Math.cos(c2 * rad); o.v = c1 * Math.sin(c2 * rad); }
  else if(modo === 11){ o.h = r; o.ang = c2; o.L = r / Math.cos(c2 * rad); o.v = r * Math.tan(c2 * rad); }
  else return Object.assign(o, {tipo:'aviso'});                             // superficies, volúmenes, estado… : no son una medida del perfil
  if((o.L !== null && !(o.L > 0 && o.L < 1000)) || (o.ang !== null && !(Math.abs(o.ang) <= 180))) return Object.assign(o, {tipo:'aviso'});   // láser encendido sin medida (resultado 0)
  return o;
}

class LaserBosch {
  constructor(cb){ this.cb = cb || {}; this.dev = null; this.car = null; this.cola = Promise.resolve(); this.manual = false; this.ultId = null; this._caida = () => this._alCaer(); this._dato = e => this._recibir(e.target.value); }
  static disponible(){ return typeof navigator !== 'undefined' && !!navigator.bluetooth; }
  get conectado(){ return !!(this.car && this.dev && this.dev.gatt.connected); }
  _log(t){ if(this.cb.onLog) this.cb.onLog(t); }
  _estado(e, t){ if(this.cb.onEstado) this.cb.onEstado(e, t || ''); }
  async conectar(todos){
    const optionalServices = LASER_SERVICIOS.map(s => s[0]).concat(['device_information', 'battery_service']);
    const dev = await navigator.bluetooth.requestDevice(todos ? {acceptAllDevices:true, optionalServices}
      : {filters:[...LASER_SERVICIOS.map(s => ({services:[s[0]]})), {namePrefix:'Bosch'}, {namePrefix:'BOSCH'}, {namePrefix:'GLM'}, {namePrefix:'PLR'}], optionalServices});
    if(this.dev){ this.dev.removeEventListener('gattserverdisconnected', this._caida); if(this.dev !== dev && this.dev.gatt.connected) this.dev.gatt.disconnect(); }
    this.dev = dev; this.manual = false;
    dev.addEventListener('gattserverdisconnected', this._caida);
    this._log('Equipo elegido: ' + (dev.name || 'sin nombre'));
    await this._abrir();
  }
  async _abrir(){
    this._estado('conectando');
    this.car = null; this.ultId = null;
    const gatt = await this.dev.gatt.connect();
    let servs = [];
    try{ servs = await gatt.getPrimaryServices(); }catch(e){ this._log('No se pudieron listar los servicios: ' + e.message); }
    let elegida = null;
    for(const s of servs){
      let cs = []; try{ cs = await s.getCharacteristics(); }catch(e){}
      this._log('Servicio ' + s.uuid);
      for(const c of cs){
        const p = c.properties; this._log('  · ' + c.uuid + ' [' + ['read','write','writeWithoutResponse','notify','indicate'].filter(k => p[k]).join(', ') + ']');
        const par = LASER_SERVICIOS.find(x => x[0] === s.uuid);
        if(par && (p.notify || p.indicate) && (p.write || p.writeWithoutResponse) && (!elegida || c.uuid === par[1])) elegida = c;
      }
    }
    if(!elegida){ this.manual = true; gatt.disconnect(); throw new Error('El equipo se conectó, pero no ofrece el servicio de medidas que esta app conoce. Copia el registro de diagnóstico y envíalo.'); }
    elegida.addEventListener('characteristicvaluechanged', this._dato);
    await elegida.startNotifications();
    this.car = elegida;
    await this.enviar(laserTrama(0x55, [0x01, 0x00]));                       // «Auto sync»: el equipo envía cada medida hecha con su botón
    this._estado('conectado', this.dev.name || 'Medidor Bosch');
  }
  async _alCaer(){
    this.car = null;
    if(this.manual){ this._estado('desconectado'); return; }
    for(let i = 1; i <= 3 && !this.manual; i++){
      this._estado('reconectando', 'intento ' + i + ' de 3');
      await new Promise(r => setTimeout(r, 1500 * i));
      if(this.manual) break;
      try{ await this._abrir(); return; }catch(e){ this._log('Reconexión ' + i + ': ' + e.message); }
    }
    this._estado('desconectado', this.manual ? '' : 'Se perdió la conexión. Enciende el equipo y vuelve a conectar.');
  }
  desconectar(){ this.manual = true; const viva = this.dev && this.dev.gatt.connected; this.car = null; if(viva) this.dev.gatt.disconnect(); else this._estado('desconectado'); }
  enviar(b){                                                                 // las escrituras van de a una: Bluetooth no admite dos a la vez
    const tarea = this.cola.then(async () => {
      if(!this.car) throw new Error('El equipo no está conectado.');
      this._log('→ ' + laserHex(b));
      if(this.car.properties.write) await (this.car.writeValueWithResponse ? this.car.writeValueWithResponse(b) : this.car.writeValue(b));
      else await this.car.writeValueWithoutResponse(b);
    });
    this.cola = tarea.catch(() => {});
    return tarea;
  }
  medir(){ return this.enviar(laserTrama(0x56, [0x00])); }                   // equivale a apretar el botón rojo de medir
  _recibir(dv){
    const b = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength), m = laserLeer(b);
    if(m.tipo === 'latido') return;
    this._log('← ' + laserHex(b) + '  ' + (m.tipo === 'medida' ? m.nombre : m.tipo));
    if(m.tipo === 'medida' && !m.continua){ const k = m.id + '|' + m.modo + '|' + m.r; if(k === this.ultId) return; this.ultId = k; }   // la misma medida repetida
    if(m.tipo !== 'ok' && this.cb.onLectura) this.cb.onLectura(m);
  }
}

/* Tarjeta «Medidor láser Bosch» lista para usar en una herramienta.
   o = {onMedida(m, texto) → mensaje que se muestra, siguiente() → texto del campo que espera, deshacer() (opcional), alCambiar(conectado)}
   Uso:  const lz = LaserPanel(o);  … ${lz.html()} …  lz.iniciar();  lz.refrescar(puedeDeshacer) cuando cambia el campo activo. */
function LaserPanel(o){
  const el = id => document.getElementById(id), log = []; let laser = null, pantalla = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])), num = (v, d) => v.toFixed(d).replace('.', ',').replace('-', '−');
  const decir = t => { const e = el('lzMsg'); if(e) e.textContent = t; };
  const estado = (e, t) => { const c = e === 'conectado', b = el('lzCon'); if(!b) return; const esp = e === 'conectando' || e === 'reconectando';
    b.textContent = c ? 'Desconectar' : esp ? 'Conectando…' : 'Conectar medidor'; b.disabled = esp;
    el('lzEst').innerHTML = c ? `<span class="pill ok"><span class="dot"></span> ${esc(t)}</span>` : `<span class="hint">${esc(e === 'reconectando' ? 'Reconectando, ' + t : t)}</span>`;
    el('lzVivo').hidden = !c; if(c) decir('Mide con el botón rojo del equipo: la medida cae en el campo marcado.');
    if(c && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { pantalla = w; }).catch(() => {}); else if(pantalla && e === 'desconectado'){ pantalla.release().catch(() => {}); pantalla = null; }
    if(o.alCambiar) o.alCambiar(c); };
  const lectura = m => { if(!el('lzMsg')) return;
    if(m.tipo === 'error'){ decir('⚠ ' + m.txt); return; }
    el('lzBat').textContent = m.bateriaBaja ? '🔋 Pilas bajas en el medidor' : '';
    if(m.tipo === 'aviso' && m.modo > 2) decir(`El equipo envió «${m.nombre}», que aquí no se usa. Cambia a distancia o a medición indirecta.`);
    if(m.tipo !== 'medida') return;
    const val = m.L !== null ? num(m.L, 3) + ' m' + (m.ang !== null ? ' · ' + num(m.ang, 1) + '°' : '') : num(m.ang, 1) + '°'; el('lzVal').textContent = val; if(m.continua) return;
    decir(o.onMedida(m, val) + (m.modo === 1 && m.ref !== 2 ? ` Ojo: el equipo mide desde su referencia ${LASER_REF[m.ref]}.` : '')); if(navigator.vibrate) navigator.vibrate(60); };
  const conectar = async todos => { if(laser && laser.conectado){ laser.desconectar(); return; }
    if(!laser) laser = new LaserBosch({onEstado:estado, onLectura:lectura, onLog:t => { log.push(new Date().toLocaleTimeString('es-CL') + '  ' + t); if(log.length > 200) log.shift(); const e = el('lzLog'); if(e){ e.textContent = log.join('\n'); e.scrollTop = e.scrollHeight; } }});
    try{ await laser.conectar(todos); }
    catch(e){ laser._log('Error: ' + e.name + ' ' + e.message); estado('desconectado', e.name === 'NotFoundError' ? 'No se eligió ningún equipo. Si no aparece: enciéndelo, activa su Bluetooth, cierra MeasureOn y prueba «Buscar todos».' : e.name === 'SecurityError' ? 'Esta página no tiene permiso para usar Bluetooth.' : 'No se pudo conectar: ' + e.message); } };
  const yo = {decir, get conectado(){ return !!(laser && laser.conectado); }, medir:() => laser.medir().catch(e => decir('No se pudo pedir la medida: ' + e.message)),
    html:() => `<div class="field-card" id="lzCaja"><style>.lz-f{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.lz-f .btn-sm{min-height:40px}.lz-val{font-family:var(--font-mono);font-weight:600;font-size:26px;line-height:1.2;margin:10px 0 2px}.lz-log{max-height:180px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11px/1.5 var(--font-mono);background:var(--paper-sunken);border-radius:var(--radius-sm);padding:8px;margin:8px 0}.lz-diag>summary{cursor:pointer;font-size:12.5px;color:var(--ink-soft);padding:6px 0 0}#lzCaja [hidden]{display:none!important}</style><h3>Medidor láser Bosch</h3>${LaserBosch.disponible() ? `
      <div class="lz-f"><button type="button" class="btn-sm" id="lzCon">Conectar medidor</button><span id="lzEst"><span class="hint">Enciende su Bluetooth.</span></span></div>
      <div id="lzVivo" hidden><div class="lz-val" id="lzVal">—</div><p class="hint">Siguiente: <b id="lzSig"></b></p><p class="hint" id="lzMsg" aria-live="polite"></p><p class="hint" id="lzBat"></p>
        <div class="lz-f" style="margin-top:8px;"><button type="button" class="btn-sm" id="lzMed">Medir desde el celular</button><button type="button" class="btn-sm" id="lzUndo" hidden>↶ Deshacer medida</button></div></div>
      <details class="lz-diag"><summary>¿No conecta? Diagnóstico</summary><p class="hint">Cierra MeasureOn: el equipo acepta una sola conexión. Si sigue sin aparecer, búscalo entre todos los Bluetooth y copia el registro.</p><pre class="lz-log" id="lzLog"></pre><div class="lz-f"><button type="button" class="btn-sm" id="lzTodos">Buscar todos</button><button type="button" class="btn-sm" id="lzCopiar">Copiar registro</button></div></details>`
      : '<p class="hint">Este navegador no permite conectar por Bluetooth. En Android usa Chrome. Mientras tanto, digita las medidas: todo lo demás funciona igual.</p>'}</div>`,
    refrescar(deshacer){ const s = el('lzSig'); if(s) s.textContent = o.siguiente(); const u = el('lzUndo'); if(u) u.hidden = !deshacer; },
    iniciar(){ const en = (id, fn) => { const e = el(id); if(e) e.addEventListener('click', fn); };
      en('lzCon', () => conectar(false)); en('lzTodos', () => conectar(true)); en('lzMed', yo.medir); en('lzUndo', () => { o.deshacer(); decir('Medida deshecha: vuelve a medir.'); });
      en('lzCopiar', () => { const b = el('lzCopiar'); navigator.clipboard.writeText(navigator.userAgent + '\n' + log.join('\n')).then(() => { b.textContent = 'Copiado ✔'; }, () => { b.textContent = 'No se pudo copiar'; }).then(() => setTimeout(() => { b.textContent = 'Copiar registro'; }, 2000)); });
      if(yo.conectado) estado('conectado', laser.dev.name || 'Medidor Bosch'); }};
  return yo;
}
if(typeof module !== 'undefined') module.exports = {laserCRC8, laserTrama, laserLeer, laserHex, LaserBosch};
