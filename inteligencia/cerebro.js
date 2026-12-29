/* Cerebro interno de Golosa: sin IA externa, sin Firebase. Guarda todo en este celular. */
(function () {
  var CLAVE = 'golosa_cerebro';
  var memoria = leer();
  function leer() {
    try { var m = JSON.parse(localStorage.getItem(CLAVE)); if (m && m.fallos) return m; } catch (e) {}
    return { fallos: {} };
  }
  if (!memoria.saber) memoria.saber = [];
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
    else if (e.target && e.target.src) {
      var t = e.target;
      var origen = t.getAttribute(':src') || t.getAttribute('alt') || '';
      anotar('No cargó: ' + t.tagName + ' ' + origen.slice(0, 60) + ' ' + String(t.src).split('?')[0].slice(-80));
    }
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
    el('button', '🌳 Control de la app', BOTON, panel).onclick = control;
    el('h3', 'Fallos aprendidos', 'font-weight:800;margin:16px 0 8px', panel);
    var claves = Object.keys(memoria.fallos).sort(function (x, y) { return memoria.fallos[y].veces - memoria.fallos[x].veces; });
    if (!claves.length) el('p', 'Todavía no se ha registrado ninguno.', '', panel);
    claves.forEach(function (k) {
      var f = memoria.fallos[k];
      var c = el('div', '', 'border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:8px;overflow-wrap:anywhere', panel);
      el('b', k, '', c);
      el('p', f.veces + ' veces, en ' + f.pantalla + '. ' + explicar(k), 'margin:6px 0', c);
      var idea = !f.nota && parecido(k, Object.keys(memoria.fallos).filter(function (x) { return x !== k && memoria.fallos[x].nota; }).map(function (x) { return [x, memoria.fallos[x].nota]; }));
      if (idea) el('p', 'Se parece a uno que resolviste: ' + idea, 'color:#1e40af;margin:6px 0', c);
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
      memoria = { fallos: {}, saber: memoria.saber }; guardar(); abrir();
    };
  }

  // Aprendizaje: compara palabras para hallar lo más parecido
  function palabras(t) {
    return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(linea \d+\)/, '').split(/[^a-z0-9]+/).filter(function (p) { return p.length > 2; });
  }
  function parecido(texto, pares) {
    var a = palabras(texto), mejor = '', nota = 0.5;
    pares.forEach(function (par) {
      var b = palabras(par[0]);
      var comunes = a.filter(function (p) { return b.indexOf(p) >= 0; }).length;
      var n = comunes / (Math.max(a.length, b.length) || 1);
      if (n >= nota) { nota = n; mejor = par[1]; }
    });
    return mejor;
  }

  // Control: todo pasa por las funciones de la app, con tu sesión de administrador
  function lista(x) { return Array.isArray(x) ? x : []; }
  function nombre(r) { return r.bizName || r.name || r.customerName || r.merchantName || r.id || 'Sin nombre'; }
  function accion(texto, padre, hacer) {
    var b = el('button', texto, BOTON, padre);
    b.onclick = function () {
      if (b.textContent === texto) { b.textContent = 'Confirmar: ' + texto; return; }
      Promise.resolve(hacer()).then(function () { setTimeout(control, 800); });
    };
  }
  function ficha(tipo, r, padre) {
    var a = app(), c = el('details', '', 'border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:8px;overflow-wrap:anywhere', padre);
    el('summary', tipo + ': ' + nombre(r) + (r.status ? ' (' + r.status + ')' : ''), 'font-weight:700', c);
    Object.keys(r).forEach(function (k) {
      var v = r[k];
      if (/pass|clave|token|uid/i.test(k) || v === '' || v == null || typeof v === 'object' || /^data:/.test(v)) return;
      el('p', k + ': ' + String(v).slice(0, 120), 'margin:3px 0', c);
    });
    if (tipo === 'Solicitud' && r.status === 'pending') {
      // Estas dos funciones de la app ya piden confirmación
      el('button', 'Aprobar', BOTON, c).onclick = function () { a.approveApplication(r); panel.remove(); };
      el('button', 'Rechazar', BOTON, c).onclick = function () { Promise.resolve(a.rejectApplication(r)).then(control); };
    }
    if (tipo === 'Socio') accion(r.status === 'published' ? 'Pausar' : 'Publicar', c, function () { return a.toggleMerchantPublish(r); });
    if (tipo === 'Repartidor') accion(r.active === false ? 'Activar' : 'Desactivar', c, function () { return a.toggleRider(r); });
  }
  function control() {
    var a = app();
    if (!a || a.role !== 'admin') return;
    abrir();
    panel.textContent = '';
    el('h2', 'Control de la app', 'font-size:20px;font-weight:800', panel);
    el('button', 'Cerrar', BOTON, panel).onclick = function () { panel.remove(); };
    el('button', 'Fallos', BOTON, panel).onclick = abrir;
    var socios = lista(a.merchants), solicitudes = lista(a.applications), repartidores = lista(a.riders), pedidos = lista(a.orders);
    var pendientes = solicitudes.filter(function (s) { return s.status === 'pending'; });
    var productos = lista(a.merchantProducts).filter(function (p) { return p.approval === 'pending'; });
    [['Solicitudes por revisar', pendientes.length],
     ['Productos por aprobar', productos.length],
     ['Socios publicados', socios.filter(function (m) { return m.status === 'published'; }).length + ' de ' + socios.length],
     ['Socios sin foto', socios.filter(function (m) { return !m.cover && !m.tempCover; }).length],
     ['Repartidores activos', repartidores.filter(function (r) { return r.active !== false; }).length],
     ['Pedidos cargados', pedidos.length]
    ].forEach(function (f) { el('p', f[0] + ': ' + f[1], 'margin:6px 0', panel); });
    pendientes.forEach(function (s) { ficha('Solicitud', s, panel); });

    el('h3', 'Buscar cliente o socio', 'font-weight:800;margin:16px 0 8px', panel);
    var CAJA = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:8px';
    var buscar = el('input', '', CAJA, panel), res = el('div', '', '', panel);
    buscar.placeholder = 'Nombre o teléfono';
    buscar.oninput = function () {
      var q = buscar.value.trim().toLowerCase(), n = 0;
      res.textContent = '';
      if (q.length < 3) return;
      [['Socio', socios], ['Solicitud', solicitudes], ['Repartidor', repartidores], ['Pedido', pedidos]].forEach(function (g) {
        g[1].forEach(function (r) {
          var hay = Object.keys(r).some(function (k) { var v = r[k]; return (typeof v === 'string' || typeof v === 'object') && JSON.stringify(v || '').slice(0, 500).toLowerCase().indexOf(q) >= 0; });
          if (hay && n++ < 20) ficha(g[0], r, res);
        });
      });
      if (!n) el('p', 'No encontré nada con eso.', '', res);
    };

    el('h3', 'Árbol de comercios y oficios', 'font-weight:800;margin:16px 0 8px', panel);
    lista(window.GOLOSA_TREE).forEach(function (g) {
      var suyos = socios.filter(function (m) { try { return a.customerGroupOfMerchant(m) === g.id; } catch (e) { return false; } });
      var rama = el('details', '', 'margin-bottom:6px', panel);
      el('summary', (g.label || g.id) + ' (' + suyos.length + ')', 'padding:8px 0;font-weight:700', rama);
      suyos.forEach(function (m) { ficha('Socio', m, rama); });
    });

    el('h3', 'Repartidores', 'font-weight:800;margin:16px 0 8px', panel);
    repartidores.forEach(function (r) { ficha('Repartidor', r, panel); });

    el('h3', 'Enséñame', 'font-weight:800;margin:16px 0 8px', panel);
    var preg = el('input', '', CAJA, panel), resp = el('input', '', CAJA, panel), dicho = el('p', '', 'margin:8px 0', panel);
    preg.placeholder = 'Pregunta';
    resp.placeholder = 'Respuesta (solo para enseñar)';
    el('button', 'Preguntar', BOTON, panel).onclick = function () {
      dicho.textContent = parecido(preg.value, memoria.saber) || 'Todavía no lo sé. Escribe la respuesta y toca Enseñar.';
    };
    el('button', 'Enseñar', BOTON, panel).onclick = function () {
      var p = preg.value.trim(), r = resp.value.trim();
      if (!palabras(p).length || !r) { dicho.textContent = 'Escribe la pregunta y la respuesta.'; return; }
      memoria.saber = memoria.saber.filter(function (x) { return x[0] !== p; }).concat([[p, r]]).slice(-200);
      guardar(); dicho.textContent = 'Aprendido.';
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
