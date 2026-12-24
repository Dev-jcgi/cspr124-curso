// Sitio CSPR-124: deslizador vertical, desbloqueo por semana, modo practitioner y listas persistentes.
(function () {
  // Modo practitioner: ?fp=1 lo activa (se recuerda), ?fp=0 lo apaga.
  // Modo practitioner: ?fp=1 o #fp lo activan (se recuerda en este navegador); ?fp=0 o #fp-no lo apagan.
  const guardar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
  const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const q = new URLSearchParams(location.search);
  if (q.get('fp') === '1' || location.hash === '#fp') guardar('cspr124-fp', '1');
  if (q.get('fp') === '0' || location.hash === '#fp-no') guardar('cspr124-fp', null);
  const FP = leer('cspr124-fp') === '1' || location.hash === '#fp';
  if (window.mermaid) window.mermaid.initialize({ startOnLoad: false, theme: 'dark' });
  const pintarMermaid = raiz => {
    if (!window.mermaid) return;
    const nodos = [...raiz.querySelectorAll('.mermaid:not([data-processed])')].filter(x => x.offsetParent !== null);
    if (nodos.length) window.mermaid.run({ nodes: nodos });
  };
  document.documentElement.classList.toggle('modo-fp', FP);

  // Desbloqueo por fecha (lunes de cada semana, hora local)
  const hoy = new Date();
  const abierta = iso => FP || hoy >= new Date(iso + 'T00:00:00');
  document.querySelectorAll('[data-desbloqueo]').forEach(el => el.classList.toggle('bloqueado', !abierta(el.dataset.desbloqueo)));

  // Semana actual (para la portada)
  const sem = window.CSPR124 && window.CSPR124.semanas;
  const hueco = document.getElementById('semana-actual');
  if (sem && hueco) {
    const inicio = new Date(sem[0].desbloqueo + 'T00:00:00');
    const actual = [...sem].reverse().find(s => hoy >= new Date(s.desbloqueo + 'T00:00:00'));
    const fin = new Date(sem[sem.length - 1].fin + 'T23:59:59');
    if (hoy < inicio) {
      const dias = Math.ceil((inicio - hoy) / 864e5);
      hueco.innerHTML = `El curso empieza el <b>lunes 4 de enero de 2027</b> (faltan ${dias} días). Empieza por la <a href="github-flow.html">guía de GitHub Flow</a>.`;
    } else if (hoy > fin) {
      hueco.innerHTML = 'El curso terminó. ¡Gracias por participar!';
    } else {
      hueco.innerHTML = `Estamos en la <b>Semana ${actual.n}: ${actual.titulo}</b>. <a href="capstone.html#semana-${actual.n}">Ver el avance del Capstone de esta semana →</a>`;
    }
  }

  // Deslizador vertical
  const slider = document.querySelector('.slider');
  if (slider) {
    const panels = [...slider.querySelectorAll('.panel')];
    const dots = document.createElement('nav');
    dots.className = 'dots'; dots.setAttribute('aria-label', 'Secciones');
    panels.forEach(p => {
      const a = document.createElement('a');
      a.href = '#' + p.id; a.dataset.tip = p.dataset.titulo || p.id; a.setAttribute('aria-label', a.dataset.tip);
      a.addEventListener('click', e => { e.preventDefault(); p.scrollIntoView({ behavior: 'smooth' }); });
      dots.appendChild(a);
    });
    document.body.appendChild(dots);
    const flechas = document.createElement('div'); flechas.className = 'flechas';
    flechas.innerHTML = '<button aria-label="Anterior">▲</button><button aria-label="Siguiente">▼</button>';
    document.body.appendChild(flechas);
    let actual = 0;
    const ir = i => { i = Math.max(0, Math.min(panels.length - 1, i)); panels[i].scrollIntoView({ behavior: 'smooth' }); };
    flechas.children[0].onclick = () => ir(actual - 1);
    flechas.children[1].onclick = () => ir(actual + 1);
    const io = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('visto');
      actual = panels.indexOf(e.target);
      [...dots.children].forEach((d, j) => d.classList.toggle('on', j === actual));
      history.replaceState(null, '', location.pathname + location.search + '#' + e.target.id);
    }), { root: slider, threshold: 0.55 });
    panels.forEach(p => io.observe(p));
    document.addEventListener('keydown', e => {
      if (e.target.closest('input, textarea, select')) return;
      const interior = e.target.closest && e.target.closest('.contenido');
      if (e.key === 'PageDown' || (e.key === 'ArrowDown' && !interior)) { e.preventDefault(); ir(actual + 1); }
      if (e.key === 'PageUp' || (e.key === 'ArrowUp' && !interior)) { e.preventDefault(); ir(actual - 1); }
      if (e.key === 'Home') { e.preventDefault(); ir(0); }
      if (e.key === 'End') { e.preventDefault(); ir(panels.length - 1); }
    });
    if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => t.scrollIntoView(), 30); }
  }

  // Listas de verificación que se recuerdan en este navegador
  const checks = [...document.querySelectorAll('input[type=checkbox][data-clave]')];
  const progreso = () => {
    const barra = document.querySelector('#progreso-capstone i');
    if (!barra) return;
    const hechos = checks.filter(c => c.checked).length;
    barra.style.width = (checks.length ? hechos / checks.length * 100 : 0) + '%';
    const t = document.getElementById('progreso-texto'); if (t) t.textContent = `${hechos} de ${checks.length} puntos completados`;
  };
  checks.forEach(c => {
    c.checked = leer('cspr124-' + c.dataset.clave) === '1';
    c.addEventListener('change', () => { guardar('cspr124-' + c.dataset.clave, c.checked ? '1' : '0'); progreso(); });
  });
  progreso();

  // Pestañas de semanas (guía del practitioner)
  const tabs = document.querySelectorAll('.tabs button[data-sem]');
  const mostrar = n => {
    tabs.forEach(b => b.classList.toggle('on', b.dataset.sem === n));
    document.querySelectorAll('.semana').forEach(s => s.classList.toggle('on', s.id === 'semana-' + n));
    const visible = document.getElementById('semana-' + n); if (visible) pintarMermaid(visible);
  };
  tabs.forEach(b => b.addEventListener('click', () => { mostrar(b.dataset.sem); history.replaceState(null, '', '#semana-' + b.dataset.sem); }));
  if (tabs.length) {
    const m = location.hash.match(/semana-(\d+)/);
    mostrar(m ? m[1] : tabs[0].dataset.sem);
  }

  // Resaltado de código y diagramas (si las bibliotecas cargaron)
  if (window.hljs) document.querySelectorAll('pre code').forEach(b => window.hljs.highlightElement(b));
  pintarMermaid(document);
})();
