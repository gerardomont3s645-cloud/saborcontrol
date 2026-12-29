/* Cerebro interno de Golosa: sin IA externa, sin Firebase. Guarda todo en este celular. */
(function () {
  var CLAVE = 'golosa_cerebro';
  var memoria = leer();
  function leer() {
    try { var m = JSON.parse(localStorage.getItem(CLAVE)); if (m && m.fallos) return m; } catch (e) {}
    return { fallos: {} };
  }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch (e) {} }
  function app() { try { return window.Alpine.$data(document.body); } catch (e) { return null; } }

  // Conocimiento inicial: palabra del error -> explicación
  var SABE = [
    [/permission|insufficient/i, 'Firebase negó el permiso. Revisa firestore.rules.'],
    [/quota|exhausted/i, 'Se llegó al límite gratis de Firebase o se llenó la memoria del celular.'],
    [/network|fetch|offline|unavailable/i, 'Falló la conexión a internet.'],
    [/is not defined|is not a function/i, 'El código llama a algo que no existe.'],
    [/of (undefined|null)/i, 'Falta un dato que la pantalla esperaba.'],
    [/geolocation|gps/i, 'Problema con la ubicación. Revisa el permiso y el GPS.']
  ];
  function explicar(t) {
    for (var i = 0; i < SABE.length; i++) if (SABE[i][0].test(t)) return SABE[i][1];
    return 'Fallo nuevo. Anota la solución cuando la encuentres.';
  }

  // Aprender: cada fallo se guarda una vez y se cuenta
  function anotar(texto) {
    // Quita correos y números largos para no guardar datos de personas
    texto = String(texto).replace(/\S+@\S+/g, '[correo]').replace(/\d{6,}/g, '[número]').slice(0, 200);
    var a = app();
    var f = memoria.fallos[texto] || { veces: 0, nota: '' };
    f.veces++;
    f.ultima = Date.now();
    f.pantalla = a ? (a.role || 'inicio') + ' / ' + (a.role === 'customer' ? a.custTab : a.role === 'rider' ? a.riderTab : a.role ? a.activeTab : a.authView) : 'cargando';
    memoria.fallos[texto] = f;
    var claves = Object.keys(memoria.fallos);
    if (claves.length > 60) {
      claves.sort(function (x, y) { return memoria.fallos[x].ultima - memoria.fallos[y].ultima; });
      delete memoria.fallos[claves[0]];
    }
    guardar();
  }
  window.addEventListener('error', function (e) {
    if (e.message) anotar(e.message + ' (línea ' + e.lineno + ')');
    else if (e.target && e.target.src) anotar('No cargó: ' + String(e.target.src).split('?')[0].slice(-80));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    anotar((e.reason && (e.reason.message || e.reason.code)) || e.reason);
  });
  var errorOriginal = console.error;
  console.error = function () {
    try { anotar(Array.prototype.map.call(arguments, function (x) { return (x && x.message) || String(x); }).join(' ')); } catch (e) {}
    errorOriginal.apply(console, arguments);
  };

  // Pruebas
  function pruebas() {
    var guarda = false;
    try { localStorage.setItem('golosa_prueba', '1'); localStorage.removeItem('golosa_prueba'); guarda = true; } catch (e) {}
    var rotas = Array.prototype.filter.call(document.images, function (i) {
      return i.getAttribute('src') && i.complete && !i.naturalWidth;
    }).length;
    return [
      ['La app arrancó', !!app()],
      ['El celular puede guardar datos', guarda],
      ['Conexión de Firebase cargada', !!window.FB],
      ['Hay internet', navigator.onLine],
      ['El celular tiene GPS disponible', !!navigator.geolocation],
      ['Fotos sin fallos (' + rotas + ' rotas)', rotas === 0]
    ];
  }

  // Panel
  function el(tipo, texto, estilo, padre) {
    var x = document.createElement(tipo);
    x.textContent = texto || '';
    x.style.cssText = estilo || '';
    if (padre) padre.appendChild(x);
    return x;
  }
  var BOTON = 'padding:12px;margin:4px 4px 4px 0;border:1px solid #94a3b8;border-radius:12px;background:#f1f5f9;color:#0f172a;font-weight:700';
  var panel;
  function abrir() {
    if (panel) panel.remove();
    panel = el('div', '', 'position:fixed;inset:0;z-index:2147483600;background:#fff;color:#0f172a;overflow-y:auto;padding:20px 16px 80px;font:14px sans-serif', document.body);
    el('h2', 'Revisión de la app', 'font-size:20px;font-weight:800;margin-bottom:8px', panel);
    el('button', 'Cerrar', BOTON, panel).onclick = function () { panel.remove(); };
    var informe = pruebas().map(function (p) { return (p[1] ? '✅ ' : '❌ ') + p[0]; });
    informe.forEach(function (l) { el('p', l, 'margin:6px 0', panel); });
    el('h3', 'Fallos aprendidos', 'font-weight:800;margin:16px 0 8px', panel);
    var claves = Object.keys(memoria.fallos).sort(function (x, y) { return memoria.fallos[y].veces - memoria.fallos[x].veces; });
    if (!claves.length) el('p', 'Todavía no se ha registrado ninguno.', '', panel);
    claves.forEach(function (k) {
      var f = memoria.fallos[k];
      var c = el('div', '', 'border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:8px;overflow-wrap:anywhere', panel);
      el('b', k, '', c);
      el('p', f.veces + ' veces, en ' + f.pantalla + '. ' + explicar(k), 'margin:6px 0', c);
      if (f.nota) el('p', 'Tu solución: ' + f.nota, 'color:#166534;margin:6px 0', c);
      var caja = el('input', '', 'width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px', c);
      caja.placeholder = 'Escribe cómo lo arreglaste';
      caja.value = f.nota;
      caja.onchange = function () { f.nota = caja.value; guardar(); };
      informe.push(k + ' | ' + f.veces + ' veces | ' + f.pantalla + ' | ' + f.nota);
    });
    var copiar = el('button', 'Copiar informe', BOTON, panel);
    copiar.onclick = function () {
      navigator.clipboard.writeText(informe.join('\n')).then(
        function () { copiar.textContent = 'Informe copiado'; },
        function () { copiar.textContent = 'No se pudo copiar'; });
    };
    el('button', 'Borrar memoria', BOTON, panel).onclick = function () {
      if (this.textContent !== 'Toca otra vez para borrar') { this.textContent = 'Toca otra vez para borrar'; return; }
      memoria = { fallos: {} }; guardar(); abrir();
    };
  }

  // Botón 🧠 solo para el administrador
  window.addEventListener('load', function () {
    var b = el('button', '🧠', 'position:fixed;right:12px;bottom:110px;z-index:2147483500;width:48px;height:48px;border-radius:50%;background:#1e3a8a;font-size:22px;display:none', document.body);
    b.setAttribute('aria-label', 'Revisar app');
    b.onclick = abrir;
    setInterval(function () { var a = app(); b.style.display = a && a.role === 'admin' ? 'block' : 'none'; }, 1500);
  });
})();
