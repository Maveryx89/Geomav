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
if(typeof module !== 'undefined') module.exports = {laserCRC8, laserTrama, laserLeer, laserHex, LaserBosch};
