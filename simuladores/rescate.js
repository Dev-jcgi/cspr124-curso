// Réplica en JavaScript de "Rescate en la Cordillera" (mismo resultado que el programa Java,
// salvo el tiempo, que solo se mide en Java). Se usa en cli-parametros.html.
(function (global) {
  const MASK = (1n << 48n) - 1n;
  class JRandom { // java.util.Random
    constructor(seed) { this.s = (BigInt.asIntN(64, BigInt(seed)) ^ 0x5DEECE66Dn) & MASK; }
    next(bits) { this.s = (this.s * 0x5DEECE66Dn + 0xBn) & MASK; return Number(this.s >> BigInt(48 - bits)); }
    nextInt(bound) {
      let r = this.next(31); const m = bound - 1;
      if ((bound & m) === 0) return Number((BigInt(bound) * BigInt(r)) >> 31n);
      for (let u = r; u - (r = u % bound) + m > 2147483647; u = this.next(31));
      return r;
    }
  }
  const CLAVES = ['alg', 'mapa', 'unidades', 'emergencias', 'semilla'];
  const ALGORITMOS = ['burbuja', 'insercion', 'seleccion'];
  const TIPOS = [['PERDIDO', 2, '?'], ['CAIDA', 3, 'v'], ['HIPOTERMIA', 4, '*'], ['AVALANCHA', 5, '#']];
  const UNIDADES = { G: ['Guía', 1], P: ['Paramédico', 1], K: ['Perro', 2], D: ['Dron', 3], B: ['Brigadista', 1] };
  const USO = 'Uso: java -cp out rescate.Rescate alg=<burbuja|insercion|seleccion> unidades=<G2,P1,...> [mapa=8] [emergencias=5] [semilla=42]';

  function entero(t, min, max) { // Integer.parseInt + rango
    if (!/^[+-]?\d+$/.test(t)) return null;
    const v = Number(t); if (v < -2147483648 || v > 2147483647) return null;
    return v >= min && v <= max ? v : null;
  }
  function largo(t) { // Long.parseLong
    if (!/^[+-]?\d+$/.test(t)) return null;
    const v = BigInt(t); return v >= -(1n << 63n) && v < (1n << 63n) ? v : null;
  }
  function leer(args) {
    const errores = [], valores = new Map();
    for (const arg of args) {
      const i = arg.indexOf('=');
      if (i <= 0) { errores.push(`'${arg}' no tiene la forma clave=valor`); continue; }
      const k = arg.slice(0, i);
      if (!CLAVES.includes(k)) errores.push(`parámetro desconocido '${k}'`);
      else if (valores.has(k)) errores.push(`'${k}' está repetido`);
      else valores.set(k, arg.slice(i + 1));
    }
    const g = (k, d) => valores.has(k) ? valores.get(k) : d;
    const alg = valores.get('alg');
    if (alg === undefined) errores.push('alg: es obligatorio');
    else if (!ALGORITMOS.includes(alg)) errores.push(`alg: '${alg}' no es válido (usa burbuja, insercion o seleccion)`);
    const mapa = entero(g('mapa', '8'), 4, 20);
    if (mapa === null) errores.push(`mapa: '${valores.get('mapa')}' debe ser un entero entre 4 y 20`);
    const fichas = []; const u = valores.get('unidades');
    if (u === undefined) errores.push('unidades: es obligatorio');
    else {
      const letras = new Set(); let ok = true;
      for (const f of u.split(',')) {
        if (!/^[GPKDB][1-9]$/.test(f)) { errores.push(`unidades: '${u}' no es válido (ejemplo: G2,P1,K1)`); ok = false; break; }
        if (letras.has(f[0])) { errores.push(`unidades: la letra ${f[0]} está repetida`); ok = false; break; }
        letras.add(f[0]); fichas.push(f);
      }
      const total = fichas.reduce((s, f) => s + +f[1], 0);
      if (ok && mapa !== null && total > mapa) errores.push(`unidades: ${total} unidades no caben en la base de ${mapa} columnas`);
    }
    let emergencias = null;
    if (mapa !== null) {
      const max = (mapa - 1) * mapa; emergencias = entero(g('emergencias', '5'), 1, max);
      if (emergencias === null) errores.push(`emergencias: '${valores.get('emergencias')}' debe ser un entero entre 1 y ${max}`);
    }
    const semilla = largo(g('semilla', '42'));
    if (semilla === null) errores.push(`semilla: '${valores.get('semilla')}' debe ser un número entero`);
    return { errores, cfg: errores.length ? null : { alg, mapa, fichas, emergencias, semilla } };
  }
  const cmp = (a, b) => (b.g - a.g) || (a.f - b.f) || (a.c - b.c); // gravedad desc, fila, col
  function ordenar(alg, a) {
    let comparaciones = 0, intercambios = 0;
    const comp = (x, y) => { comparaciones++; return cmp(x, y); };
    const swap = (i, j) => { intercambios++; [a[i], a[j]] = [a[j], a[i]]; };
    if (alg === 'burbuja') {
      for (let i = 0; i < a.length - 1; i++) {
        let cambio = false;
        for (let j = 0; j < a.length - 1 - i; j++) if (comp(a[j], a[j + 1]) > 0) { swap(j, j + 1); cambio = true; }
        if (!cambio) break;
      }
    } else if (alg === 'insercion') {
      for (let i = 1; i < a.length; i++) for (let j = i; j > 0 && comp(a[j - 1], a[j]) > 0; j--) swap(j - 1, j);
    } else {
      for (let i = 0; i < a.length - 1; i++) {
        let m = i; for (let j = i + 1; j < a.length; j++) if (comp(a[j], a[m]) < 0) m = j;
        if (m !== i) swap(i, m);
      }
    }
    return { comparaciones, intercambios };
  }
  function ejecutar(cfg) {
    const n = cfg.mapa, unidades = []; let col = 0;
    for (const f of cfg.fichas) for (let i = 1; i <= +f[1]; i++) unidades.push({ nombre: f[0] + i, letra: f[0], tipo: UNIDADES[f[0]][0], vel: UNIDADES[f[0]][1], f: n - 1, c: col++ });
    const rnd = new JRandom(cfg.semilla), ocupada = new Set(), generadas = [];
    for (let i = 1; i <= cfg.emergencias; i++) {
      let f, c; do { f = rnd.nextInt(n - 1); c = rnd.nextInt(n); } while (ocupada.has(f * n + c));
      ocupada.add(f * n + c);
      const [tipo, g, sim] = TIPOS[rnd.nextInt(TIPOS.length)];
      generadas.push({ id: 'E' + i, tipo, g, sim, f, c });
    }
    const ordenadas = generadas.slice(); const cuenta = ordenar(cfg.alg, ordenadas);
    const turnos = (u, e) => Math.ceil((Math.abs(u.f - e.f) + Math.abs(u.c - e.c)) / u.vel);
    const libres = unidades.slice();
    const asignaciones = ordenadas.map(e => {
      let mejor = null; for (const u of libres) if (!mejor || turnos(u, e) < turnos(mejor, e)) mejor = u;
      if (!mejor) return { e, u: null, t: 0 };
      libres.splice(libres.indexOf(mejor), 1); return { e, u: mejor, t: turnos(mejor, e) };
    });
    return { unidades, generadas, asignaciones, ...cuenta };
  }
  function texto(cfg, r, tiempo) {
    const n = cfg.mapa, L = [];
    L.push('=== Rescate en la Cordillera ===', `Algoritmo: ${cfg.alg}`, `Mapa: ${n}x${n}`,
      `Unidades: ${cfg.fichas.join(' ')} (${cfg.fichas.reduce((s, f) => s + +f[1], 0)})`, `Emergencias: ${cfg.emergencias}`, `Semilla: ${cfg.semilla}`, '', 'Mapa inicial:');
    const celdas = Array.from({ length: n }, () => Array(n).fill('.'));
    r.unidades.forEach(u => celdas[u.f][u.c] = u.letra); r.generadas.forEach(e => celdas[e.f][e.c] = e.sim);
    L.push('  ' + Array.from({ length: n }, (_, c) => ' ' + (c % 10)).join(''));
    celdas.forEach((fila, f) => L.push(String(f).padStart(2) + fila.map(x => ' ' + x).join('')));
    L.push('', 'Emergencias generadas:');
    r.generadas.forEach(e => L.push(`  ${e.id} ${e.tipo} (${e.g}) en (${e.f},${e.c})`));
    L.push('', 'Orden de atención:');
    r.asignaciones.forEach((a, i) => L.push(`${String(i + 1).padStart(4)}. ${a.e.id} ${a.e.tipo} (${a.e.g}) en (${a.e.f},${a.e.c}) -> ` + (a.u ? `${a.u.nombre} ${a.u.tipo}, ${a.t} turno(s)` : 'en espera')));
    L.push('', `Comparaciones: ${r.comparaciones} | Intercambios: ${r.intercambios} | Tiempo: ${tiempo} µs`);
    return L.join('\n') + '\n';
  }
  function errores(lista) { return 'Parámetros inválidos:\n' + lista.map(e => '  - ' + e).join('\n') + '\n' + USO + '\n'; }
  const api = { JRandom, leer, ejecutar, texto, errores };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.Rescate = api;
})(this);
