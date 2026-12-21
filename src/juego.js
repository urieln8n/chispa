// Una partida en vivo = un Durable Object (identificado por su PIN). Todo en tiempo real por WebSocket.
import { DurableObject } from 'cloudflare:workers';
import { diaLiga, semanaLiga } from './liga.js';
import { aleatorio, iguales } from './comun.js';
import * as B from './bingo.js';
import * as F from './fiesta.js';

export class Juego extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.g = null;          // estado de la partida (en memoria)
    this.conns = new Set(); // conexiones abiertas
    // La partida se guarda en el almacenamiento del objeto: sobrevive aunque todos cierren la página un rato
    // (por ejemplo, al ir a WhatsApp a invitar). Sin esto, el objeto se dormía y la partida desaparecía.
    ctx.blockConcurrencyWhile(async () => {
      try {
        const s = await ctx.storage.get('partida');
        if (s && Date.now() - s.ultima < 6 * 3600e3) { this.g = s; this.reanudar(); return; }
        const f = await ctx.storage.get('fiesta'); // formato anterior de Fiestón
        if (f && Date.now() - f.ultima < 6 * 3600e3) { this.g = F.restaurar(f); this.reanudar(); }
      } catch (e) { console.error('restaurar partida', e); }
    });
  }

  // Guarda la partida sin las conexiones ni los relojes (Map y Set se guardan tal cual)
  guardar() {
    const g = this.g; if (!g) return;
    try {
      const s = { ...g, timer: null, jugadores: new Map([...g.jugadores].map(([k, p]) => [k, { ...p, conn: null, conectado: false }])) };
      this.ctx.storage.put('partida', s).catch(e => console.error('guardar partida', e));
    } catch (e) { console.error('guardar partida', e); }
  }
  // Vuelve a poner en marcha los relojes al despertar
  reanudar() {
    const g = this.g; if (!g) return;
    if (g.tipo === 'fiesta') return F.reanudar(this);
    if (!g.tipo && g.estado === 'pregunta' && this.pregunta().tipo !== 'tarjeta') {
      const falta = g.fin - Date.now();
      if (falta <= 0) this.terminarPregunta(); else g.timer = setTimeout(() => this.terminarPregunta(), falta + 300);
    }
  }

  // ---------- llamadas desde el Worker ----------
  async crear(pin, quiz) {
    if (this.g && Date.now() - this.g.ultima < 3 * 3600e3) return { ocupado: true };
    this.ctx.storage.delete('fiesta');
    this.g = {
      pin, quiz, claveHost: aleatorio(12), estado: 'sala', indice: -1,
      jugadores: new Map(), apodos: new Set(), respuestas: new Map(), timer: null, ultima: Date.now(), informe: null
    };
    this.guardar();
    return { pin, claveHost: this.g.claveHost };
  }
  async crearBingo(pin, lista, opciones) {
    if (this.g && Date.now() - this.g.ultima < 3 * 3600e3) return { ocupado: true };
    this.ctx.storage.delete('fiesta');
    const r = B.crear(this, pin, lista, opciones);
    if (r.error) this.g = null; else this.guardar();
    return r;
  }
  async crearFiesta(pin, partida) {
    if (this.g && Date.now() - this.g.ultima < 3 * 3600e3) return { ocupado: true };
    const r = F.crear(this, pin, partida);
    this.ctx.storage.delete('fiesta');
    if (r.error) this.g = null; else this.guardar();
    return r;
  }
  async info() {
    if (!this.g) return null;
    if (this.g.tipo === 'fiesta') return F.info(this.g);
    return this.g.tipo === 'bingo' ? B.info(this.g) : { titulo: this.g.quiz.titulo, estado: this.g.estado, tipo: 'trivial' };
  }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Se esperaba WebSocket', { status: 426 });
    const [cliente, servidor] = Object.values(new WebSocketPair());
    servidor.accept();
    const c = { ws: servidor, rol: null, jid: null };
    this.conns.add(c);
    servidor.addEventListener('message', ev => this.mensaje(c, ev.data));
    const cerrar = () => this.cerrado(c);
    servidor.addEventListener('close', cerrar);
    servidor.addEventListener('error', cerrar);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  // ---------- envío ----------
  enviar(c, t, d) { try { c.ws.send(JSON.stringify({ t, d })); } catch {} }
  responder(c, id, d) { if (id) try { c.ws.send(JSON.stringify({ t: 'ack', id, d })); } catch {} }
  aHosts(t, d) { for (const c of this.conns) if (c.rol === 'host') this.enviar(c, t, d); }
  aJugadores(t, d) { for (const c of this.conns) if (c.rol === 'jugador') this.enviar(c, t, d); }
  aJugador(p, t, d) { if (p.conn) this.enviar(p.conn, t, d); }

  cerrado(c) {
    if (!this.conns.delete(c)) return;
    const g = this.g;
    if (g && c.rol === 'jugador') {
      const p = g.jugadores.get(c.jid);
      if (p && p.conn === c) { p.conn = null; p.conectado = false; g.tipo === 'fiesta' ? F.desconectado(this) : this.mandarJugadores(); }
    }
  }

  mensaje(c, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'ping') return;
    const g = this.g, d = m.d || {}, ok = r => this.responder(c, m.id, r);
    // Emparejar una tele (Fiestón): este objeto solo hace de buzón entre el móvil y la tele
    if (m.t === 'tele:esperar') { c.rol = 'tele'; return ok({ ok: true }); }
    if (m.t === 'tele:enviar') {
      if (!/^\d{6}$/.test(String(d.pin || '')) || !/^[\w-]{8,40}$/.test(String(d.claveHost || ''))) return ok({ error: 'Partida no válida' });
      let n = 0;
      for (const x of this.conns) if (x.rol === 'tele') { this.enviar(x, 'tele:abrir', { pin: String(d.pin), claveHost: String(d.claveHost) }); n++; }
      return ok(n ? { ok: true } : { error: 'No encontramos esa tele. Revisa el código que sale en la pantalla.' });
    }
    if (!g) return ok({ error: 'Esta partida ya no existe' });
    g.ultima = Date.now();
    if (g.tipo === 'bingo') return B.mensaje(this, c, m, d, r => { ok(r); this.guardar(); });
    if (g.tipo === 'fiesta') return F.mensaje(this, c, m, d, r => { ok(r); this.guardar(); });
    const esHost = c.rol === 'host';
    queueMicrotask(() => this.guardar()); // guarda tras cada acción del trivial
    switch (m.t) {
      case 'host:reanudar':
        if (!iguales(d.claveHost, g.claveHost)) return ok({ error: 'Partida no encontrada' });
        c.rol = 'host';
        return ok({ estado: this.estadoHost() });
      case 'host:siguiente': if (esHost) this.siguiente(); return ok({ ok: true });
      // Cena: el anfitrión marca la respuesta que acaban de revelar los pastores (o quién la acertó, si era de escribir)
      case 'host:revelar': if (esHost) this.revelar(d); return ok({ ok: true });
      case 'host:expulsar': {
        if (!esHost) return;
        const p = g.jugadores.get(d.id); if (!p) return;
        g.jugadores.delete(p.id); g.apodos.delete(p.apodo.toLowerCase());
        this.aJugador(p, 'jugador:expulsado', {});
        if (p.conn) p.conn.rol = null;
        return this.mandarJugadores();
      }
      case 'host:terminar':
        if (!esHost) return;
        clearTimeout(g.timer); this.aJugadores('jugador:cerrada', {}); this.g = null; this.ctx.storage.delete('partida'); return ok({ ok: true });
      case 'jugador:entrar': return ok(this.entrar(c, d));
      case 'jugador:responder': return ok(this.responderPregunta(c, d));
    }
  }

  // ---------- lógica de juego ----------
  publicos() { return [...this.g.jugadores.values()].map(p => ({ id: p.id, apodo: p.apodo, conectado: p.conectado })); }
  mandarJugadores() { if (this.g) this.aHosts('host:jugadores', this.publicos()); }
  ranking() { return [...this.g.jugadores.values()].sort((a, b) => b.puntos - a.puntos || a.msTotal - b.msTotal); }
  pregunta() { return this.g.quiz.preguntas[this.g.indice]; }
  estadoHost() {
    const g = this.g;
    return { pin: g.pin, titulo: g.quiz.titulo, tema: g.quiz.tema || '', sinPuntos: !!g.quiz.sinPuntos, estado: g.estado, indice: g.indice, total: g.quiz.preguntas.length, jugadores: this.publicos(), informe: g.informe,
      // Si se recarga la pantalla con la partida terminada, se vuelve a ver el podio
      final: g.estado === 'podio' ? { podio: this.ranking().slice(0, 3).map(p => ({ apodo: p.apodo, puntos: p.puntos })), total: g.jugadores.size, cierre: g.quiz.cierre || null } : null,
      // Para el mando del anfitrión: si recarga o se le corta la conexión a media pregunta, recupera la pantalla exacta
      mando: this.detalleMando() };
  }
  detalleMando() {
    const g = this.g, q = g.indice >= 0 ? this.pregunta() : null, resp = g.respuestas || new Map();
    if (!q) return null;
    const conteo = q.opciones.map(() => 0); for (const r of resp.values()) if (r.opcion >= 0) conteo[r.opcion]++;
    const escritas = q.tipo === 'abierta' && g.estado !== 'pregunta' ? [...resp].map(([id, r]) => ({ id, apodo: (g.jugadores.get(id) || {}).apodo || '', texto: r.texto })) : [];
    return { texto: q.texto, opciones: q.opciones, voto: !!q.voto, tipo: q.tipo || '', para: q.para || '', correcta: q.correcta, ganadoras: q.ganadoras || [], acertaron: q.acertaron || 0, escritas, sinPuntos: !!g.quiz.sinPuntos, fin: g.fin || 0, ahora: Date.now(),
      respondieron: resp.size, conteo, top: this.ranking().slice(0, 5).map(p => ({ apodo: p.apodo, puntos: p.puntos })) };
  }

  siguiente() {
    const g = this.g, ultima = g.indice + 1 >= g.quiz.preguntas.length;
    if (g.estado === 'sala' || g.estado === 'ranking') { if (ultima) return this.final(); g.indice++; this.empezarPregunta(); }
    else if (g.estado === 'pregunta' && this.pregunta().tipo === 'tarjeta') { if (ultima) return this.final(); g.indice++; this.empezarPregunta(); } // una tarjeta no tiene respuesta ni clasificación
    else if (g.estado === 'pregunta') this.terminarPregunta();
    else if (g.estado === 'revelar') return; // se sale con host:revelar
    else if (g.estado === 'resultado') ultima || g.quiz.sinPuntos ? (ultima ? this.final() : (g.indice++, this.empezarPregunta())) : this.mostrarRanking();
  }

  empezarPregunta() {
    const g = this.g, q = this.pregunta();
    g.estado = 'pregunta'; g.respuestas = new Map();
    g.inicio = Date.now() + 3000; g.fin = g.inicio + q.tiempo * 1000;
    delete q.ganadoras; delete q.acertaron;
    const datos = { indice: g.indice, total: g.quiz.preguntas.length, texto: q.texto, opciones: q.opciones, imagen: q.imagen || '', tiempo: q.tiempo, empiezaEn: 3000, voto: !!q.voto, tipo: q.tipo || '', para: q.para || '' };
    this.aHosts('host:pregunta', { ...datos, correcta: q.correcta, fin: g.fin, ahora: Date.now() });
    this.aJugadores('jugador:pregunta', datos);
    clearTimeout(g.timer);
    if (q.tipo !== 'tarjeta') g.timer = setTimeout(() => this.terminarPregunta(), g.fin - Date.now() + 300);
    this.guardar();
  }

  terminarPregunta() {
    const g = this.g;
    if (!g || g.estado !== 'pregunta') return;
    clearTimeout(g.timer);
    const q = this.pregunta();
    if (q.tipo === 'tarjeta') return;
    if (q.tipo === 'revela' || q.tipo === 'abierta') {
      g.estado = 'revelar'; this.guardar();
      this.aHosts('host:revelar', this.detalleMando());
      for (const p of g.jugadores.values()) this.aJugador(p, 'jugador:espera', this.esperaDe(p));
      return;
    }
    g.estado = 'resultado';
    const conteo = q.opciones.map(() => 0);
    for (const r of g.respuestas.values()) conteo[r.opcion]++;
    // Votación (cena): no hay respuesta correcta; acierta quien vota lo mismo que la mayoría (si hay empate, valen todas las empatadas)
    const max = Math.max(...conteo);
    if (q.voto) q.ganadoras = max > 0 ? conteo.map((n, i) => n === max ? i : -1).filter(i => i >= 0) : [];
    for (const p of g.jugadores.values()) {
      const r = g.respuestas.get(p.id);
      let ganados = 0, acierto = false;
      if (r && q.voto) { acierto = q.ganadoras.includes(r.opcion); ganados = acierto ? 600 : 0; } // en las votaciones no cuenta la rapidez
      else if (r && r.opcion === q.correcta) {
        acierto = true; p.racha++;
        const frac = Math.min(r.ms / (Math.min(q.tiempo, 20) * 1000), 1);
        ganados = Math.round(1000 * (1 - frac / 2)) + Math.min(Math.max(p.racha - 1, 0), 5) * 100;
      } else p.racha = 0;
      p.puntos += ganados;
      if (r) p.msTotal += r.ms;
      p.historial[g.indice] = r ? { opcion: r.opcion, ok: acierto, ms: r.ms } : null;
      p.ultimo = { ganados, acierto, respondio: !!r };
    }
    this.guardar();
    this.aHosts('host:resultado', { correcta: q.correcta, ganadoras: q.ganadoras || [], conteo, respondieron: g.respuestas.size, jugadores: g.jugadores.size, ultima: g.indice === g.quiz.preguntas.length - 1, reflexion: q.reflexion || null });
    const rk = this.ranking();
    rk.forEach((p, i) => this.aJugador(p, 'jugador:resultado', { ...this.resultado(p, rk, i), reflexion: q.reflexion || null }));
  }

  // Lo que ve un invitado mientras los pastores revelan la respuesta
  esperaDe(p) {
    const q = this.pregunta(), r = this.g.respuestas.get(p.id);
    return { texto: q.texto, tipo: q.tipo, tuya: r ? (q.tipo === 'abierta' ? r.texto : q.opciones[r.opcion]) : '' };
  }
  // Cena: el anfitrión marca lo que han dicho los pastores. «revela»: las opciones correctas (ninguna, una o varias). «abierta»: quién lo acertó.
  revelar(d) {
    const g = this.g;
    if (!g || g.estado !== 'revelar') return;
    const q = this.pregunta(), abierta = q.tipo === 'abierta';
    const buenas = abierta ? [] : [...new Set((Array.isArray(d.correctas) ? d.correctas : []).map(n => parseInt(n, 10)).filter(n => n >= 0 && n < q.opciones.length))];
    const ganan = new Set(abierta ? (Array.isArray(d.ganadores) ? d.ganadores : []).map(String).filter(id => g.jugadores.has(id) && g.respuestas.has(id)) : []);
    q.ganadoras = buenas; q.acertaron = ganan.size; q.dicho = String(d.dicho || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    g.estado = 'resultado';
    const conteo = q.opciones.map(() => 0);
    for (const p of g.jugadores.values()) {
      const r = g.respuestas.get(p.id);
      if (r && !abierta) conteo[r.opcion]++;
      const acierto = !!r && (abierta ? ganan.has(p.id) : buenas.includes(r.opcion)), ganados = !acierto ? 0 : abierta ? 1000 : 600 + Math.round(400 * (1 - Math.min(r.ms / 20000, 1)));
      if (r) p.msTotal += r.ms; // desempate: a igualdad de puntos, gana quien ha tardado menos
      if (acierto) p.racha++; else p.racha = 0;
      p.puntos += ganados;
      p.historial[g.indice] = r ? { opcion: abierta ? -1 : r.opcion, ok: acierto, ms: r.ms } : null;
      p.ultimo = { ganados, acierto, respondio: !!r };
    }
    this.guardar();
    this.aHosts('host:resultado', { correcta: -1, ganadoras: buenas, conteo, respondieron: g.respuestas.size, jugadores: g.jugadores.size, ultima: g.indice === g.quiz.preguntas.length - 1, reflexion: null, acertaron: abierta ? ganan.size : buenas.reduce((a, i) => a + conteo[i], 0) });
    const rk = this.ranking();
    rk.forEach((p, i) => this.aJugador(p, 'jugador:resultado', { ...this.resultado(p, rk, i), reflexion: null }));
  }

  resultado(p, rk = this.ranking(), i = rk.indexOf(p)) {
    const delante = i > 0 ? rk[i - 1] : null, u = p.ultimo || { ganados: 0, acierto: false, respondio: false };
    const q = this.pregunta() || {};
    return { acierto: u.acierto, respondio: u.respondio, ganados: u.ganados, puntos: p.puntos, puesto: i + 1, racha: p.racha,
      correcta: q.tipo === 'abierta' ? (q.dicho || '') : (q.voto || q.tipo === 'revela') ? (q.ganadoras || []).map(i => q.opciones[i]).join(' y ') : String((q.opciones || [])[q.correcta] ?? ''), voto: !!q.voto, tipo: q.tipo || '', total: rk.length, faltan: Math.max(0, this.g.quiz.preguntas.length - this.g.indice - 1),
      primero: i > 0 ? { apodo: rk[0].apodo, diferencia: rk[0].puntos - p.puntos } : null,
      detras: rk[i + 1] ? { apodo: rk[i + 1].apodo, diferencia: p.puntos - rk[i + 1].puntos } : null,
      aPodio: i > 2 ? rk[2].puntos - p.puntos : 0,
      delante: delante ? { apodo: delante.apodo, diferencia: delante.puntos - p.puntos } : null };
  }

  mostrarRanking() {
    this.g.estado = 'ranking';
    this.aHosts('host:ranking', { top: this.ranking().slice(0, 5).map(p => ({ apodo: p.apodo, puntos: p.puntos })) });
  }

  final() {
    const g = this.g; clearTimeout(g.timer);
    g.estado = 'podio';
    const rk = this.ranking(), podio = rk.slice(0, 3).map(p => ({ apodo: p.apodo, puntos: p.puntos }));
    const cierre = g.quiz.cierre || null;
    this.aHosts('host:podio', { podio, total: rk.length, cierre });
    rk.forEach((p, i) => this.aJugador(p, 'jugador:final', { puesto: i + 1, puntos: p.puntos, total: rk.length, podio, cierre, sinPuntos: !!g.quiz.sinPuntos }));
    if (this.env.MARCA === 'cena') this.env.ALMACEN.get(this.env.ALMACEN.idFromName('principal')).cenaSumar(g.pin, rk.map(p => ({ apodo: p.apodo, puntos: p.puntos }))).catch(e => console.error('cena', e));
    this.guardarInforme(rk);
  }

  async guardarInforme(rk) {
    const g = this.g;
    const preguntas = g.quiz.preguntas.map((q, i) => {
      const ok = rk.filter(p => p.historial[i] && p.historial[i].ok).length;
      return { texto: q.texto, porcentaje: rk.length ? Math.round(100 * ok / rk.length) : 0 };
    });
    const inf = {
      pin: g.pin, titulo: g.quiz.titulo, fecha: new Date().toISOString(), claveHost: g.claveHost, preguntas,
      jugadores: rk.map((p, i) => ({ puesto: i + 1, apodo: p.apodo, puntos: p.puntos, aciertos: p.historial.filter(h => h && h.ok).length,
        respuestas: g.quiz.preguntas.map((_, k) => p.historial[k] || null) }))
    };
    try { await this.env.ALMACEN.get(this.env.ALMACEN.idFromName('principal')).guardarInforme(inf); } catch (e) { console.error('informe', e); }
    if (this.env.MARCA === 'fe' && rk.length) { // Lumbrera: cuántas personas juegan en grupo (solo el número)
      const d = diaLiga(); try { await this.env.ALMACEN.get(this.env.ALMACEN.idFromName('principal')).metricaSumar([[d, 'grupo_jugadores', rk.length], ['S:' + semanaLiga(), 'grupo_jugadores', rk.length], ['M:' + d.slice(0, 7), 'grupo_jugadores', rk.length]]); } catch (e) { console.error('metricas', e); }
    }
    g.informe = { preguntas, csv: `api/informes/${g.pin}.csv?k=${encodeURIComponent(g.claveHost)}` };
    this.aHosts('host:informe', g.informe);
  }

  entrar(c, d) {
    const g = this.g;
    if (d.token) {
      const p = [...g.jugadores.values()].find(x => iguales(x.token, d.token));
      if (p) {
        if (p.conn && p.conn !== c) p.conn.rol = null;
        p.conn = c; p.conectado = true; c.rol = 'jugador'; c.jid = p.id;
        this.mandarJugadores();
        return this.estadoJugador(p);
      }
    }
    const apodo = String(d.apodo || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!apodo) return { error: d.token ? 'reentrar' : 'Escribe un apodo' };
    // Se puede entrar con la partida ya empezada (p. ej. en un directo): se juega desde la pregunta en curso, con 0 puntos
    if (g.estado === 'podio') return { error: 'La partida ya ha terminado' };
    if (g.jugadores.size >= parseInt(this.env.MAX_PLAYERS || '500', 10)) return { error: 'La partida está llena' };
    if (g.apodos.has(apodo.toLowerCase())) return { error: 'Ese apodo ya está cogido, prueba otro' };
    const p = { id: aleatorio(5), token: aleatorio(12), apodo, puntos: 0, racha: 0, msTotal: 0, historial: [], conn: c, conectado: true };
    g.jugadores.set(p.id, p); g.apodos.add(apodo.toLowerCase());
    c.rol = 'jugador'; c.jid = p.id;
    this.mandarJugadores();
    return this.estadoJugador(p);
  }

  // Lo que necesita el móvil de un jugador para ponerse al día (al entrar o al volver a conectarse)
  estadoJugador(p) {
    const g = this.g;
    const r = { id: p.id, token: p.token, apodo: p.apodo, estado: g.estado, puntos: p.puntos, tema: g.quiz.tema || '' };
    if (g.estado === 'pregunta') {
      const q = this.pregunta();
      r.pregunta = { indice: g.indice, total: g.quiz.preguntas.length, texto: q.texto, opciones: q.opciones, imagen: q.imagen || '', tiempo: q.tiempo, voto: !!q.voto, tipo: q.tipo || '', para: q.para || '',
        empiezaEn: Math.max(0, g.inicio - Date.now()), restante: Math.max(0, g.fin - Date.now()), yaRespondio: g.respuestas.has(p.id) };
    } else if (g.estado === 'revelar') r.espera = this.esperaDe(p);
    else if (g.estado === 'resultado' || g.estado === 'ranking') r.resultado = this.resultado(p);
    else if (g.estado === 'podio') {
      const rk = this.ranking();
      r.final = { puesto: rk.indexOf(p) + 1, puntos: p.puntos, total: rk.length, podio: rk.slice(0, 3).map(x => ({ apodo: x.apodo, puntos: x.puntos })), cierre: g.quiz.cierre || null, sinPuntos: !!g.quiz.sinPuntos };
    }
    return r;
  }

  responderPregunta(c, d) {
    const g = this.g;
    if (c.rol !== 'jugador') return { error: 'No estás en la partida' };
    if (g.estado !== 'pregunta') return { error: 'Ahora no se puede responder' };
    const ahora = Date.now();
    if (ahora < g.inicio - 200 || ahora > g.fin + 500) return { error: 'Fuera de tiempo' };
    if (g.respuestas.has(c.jid)) return { error: 'Ya has respondido' };
    if (this.pregunta().tipo === 'tarjeta') return { error: 'Esta no se responde' };
    if (this.pregunta().tipo === 'abierta') { // respuesta escrita
      const texto = String(d.texto || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!texto) return { error: 'Escribe tu respuesta' };
      g.respuestas.set(c.jid, { opcion: -1, texto, ms: Math.max(0, Math.min(ahora - g.inicio, g.fin - g.inicio)) });
      this.aHosts('host:respuestas', { respondieron: g.respuestas.size, jugadores: g.jugadores.size });
      if (g.respuestas.size >= [...g.jugadores.values()].filter(p => p.conectado).length) queueMicrotask(() => this.terminarPregunta());
      return { ok: true };
    }
    const opcion = parseInt(d.opcion, 10);
    if (!(opcion >= 0 && opcion < this.pregunta().opciones.length)) return { error: 'Opción no válida' };
    g.respuestas.set(c.jid, { opcion, ms: Math.max(0, Math.min(ahora - g.inicio, g.fin - g.inicio)) });
    this.aHosts('host:respuestas', { respondieron: g.respuestas.size, jugadores: g.jugadores.size });
    const conectados = [...g.jugadores.values()].filter(p => p.conectado).length;
    if (g.respuestas.size >= conectados) queueMicrotask(() => this.terminarPregunta());
    return { ok: true };
  }
}
