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
  function app() { try { return window.Alpine.$data(document.getElementById('main') || document.body); } catch (e) { return null; } }

  // Cada arranque de la app cuenta, para saber si un fallo dejó de pasar
  var DIA = 86400000;
  memoria.aperturas = (memoria.aperturas || 0) + 1;
  Object.keys(memoria.fallos).forEach(function (k) {
    var f = memoria.fallos[k];
    if (f.ap === undefined) f.ap = memoria.aperturas;
    if (f.resuelto === undefined && f.nota) { f.resuelto = Date.now(); f.como = 'nota'; }
    if (!f.resuelto && vacia(k)) { f.resuelto = Date.now(); f.como = 'falsa'; }
  });
  guardar();
  function pagina(u) { return String(u).split(/[?#]/)[0].replace(/index\.html$/, ''); }
  // Una foto sin dirección "carga" la propia página: es una falsa alarma
  function vacia(k) { return k.indexOf('No cargó:') === 0 && pagina(k.trim().split(/\s+/).pop()) === pagina(location.href); }

  // Lo que la persona estaba haciendo, según la marca que deja el código
  var ACCION = {
    initApp: 'al abrir la app', google: 'al entrar con Google', clientSubmit: 'al enviar el registro de cliente',
    applySubmit: 'al enviar una solicitud', approve: 'al aprobar una solicitud', quoteSend: 'al enviar una cotización',
    quoteAccept: 'al aceptar una cotización', escrowPay: 'al enviar un pago', chatSend: 'al enviar un mensaje',
    sendOrder: 'al enviar un pedido', wsSend: 'al enviar un pedido por mayor', createRider: 'al guardar un repartidor',
    v2Tick: 'en la actualización automática', v2Act: 'al cambiar el estado de un pedido',
    freightPublish: 'al publicar un flete', freightLoad: 'al cargar los fletes',
    freightSendOffer: 'al ofertar por un flete', freightAcceptOffer: 'al aceptar una oferta de flete',
    'Firestore:': 'al leer o guardar en la base de datos'
  };
  var SABE = [
    [/permission|insufficient/i, 'La base de datos no le dio permiso a este usuario.', 'Revisa la regla de esa parte en firestore.rules.'],
    [/quota|exhausted/i, 'Se llenó el espacio: el límite gratis de Firebase o la memoria del celular.', 'Revisa el uso en Firebase y libera espacio en el celular.'],
    [/network|fetch|offline|unavailable/i, 'Se cortó el internet o la señal estaba muy débil.', 'Prueba otra vez con buena señal.'],
    [/SyntaxError/i, 'Hay un error de escritura en el código y esa parte no pudo arrancar.', 'Revisa el archivo y la línea que aparecen en el detalle.'],
    [/^Script error/i, 'Falló un programa traído de otra página y el celular no dejó ver por qué.', 'Si no se repite, no hace falta hacer nada.'],
    [/is not defined|is not a function/i, 'La app intentó usar algo que no existe en el código.', 'Revisa el nombre que aparece en el detalle.'],
    [/of (undefined|null)/i, 'La pantalla esperaba un dato que no llegó.', 'Revisa que ese registro tenga todos sus datos.'],
    [/geolocation|gps/i, 'No se pudo obtener la ubicación.', 'Revisa que el GPS esté encendido y tenga permiso.'],
    [/^No cargó: IMG/, 'Una foto no se pudo mostrar.', 'Vuelve a subir esa foto.'],
    [/^No cargó/, 'Un archivo que la app necesita no se descargó.', 'Revisa el internet y que el archivo exista.']
  ];
  function explicar(k) {
    if (vacia(k)) return { paso: 'Había un espacio de foto sin foto. No era un daño real.', hacer: 'No tienes que hacer nada.' };
    var marca = k.split(' ')[0], accion = ACCION.hasOwnProperty(marca) ? ACCION[marca] : '';
    var r = null;
    for (var i = 0; i < SABE.length && !r; i++) if (SABE[i][0].test(k)) r = SABE[i];
    var paso = r ? r[1] : 'Pasó un fallo que todavía no sé explicar.';
    if (accion) paso = 'Falló ' + accion + '. ' + paso;
    return { paso: paso, hacer: r ? r[2] : 'Toca Copiar informe y compártelo para revisarlo.' };
  }
  var NOMBRES = { admin: 'administrador', customer: 'cliente', rider: 'repartidor', merchant: 'comercio', seller: 'vendedor', inicio: 'inicio', home: 'principal', applications: 'solicitudes', orders: 'pedidos' };
  function donde(p) {
    if (!p || p === 'cargando') return 'mientras la app estaba cargando';
    var x = p.split(' / ');
    return x[0] === 'inicio' ? 'en la pantalla de entrada' : 'en la sección ' + (NOMBRES[x[1]] || x[1]) + ' del ' + (NOMBRES[x[0]] || x[0]);
  }
  function hace(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 2) return 'hace un momento';
    if (m < 60) return 'hace ' + m + ' minutos';
    if (m < 1440) return 'hace ' + Math.round(m / 60) + ' h';
    var d = Math.round(m / 1440);
    return 'hace ' + d + (d === 1 ? ' día' : ' días');
  }
  // Si pasan 2 días y 5 aperturas sin repetirse, se da por solucionado
  function revisar() {
    Object.keys(memoria.fallos).forEach(function (k) {
      var f = memoria.fallos[k];
      if (!f.resuelto && Date.now() - f.ultima > 2 * DIA && memoria.aperturas - f.ap >= 5) { f.resuelto = Date.now(); f.como = 'solo'; }
    });
    guardar();
  }

  // Aprender: cada fallo se guarda una vez y se cuenta
  function anotar(texto, archivo) {
    // Quita correos y números largos para no guardar datos de personas
    texto = String(texto).replace(/\S+@\S+/g, '[correo]').replace(/\d{6,}/g, '[número]').slice(0, 200);
    var a = app();
    var f = memoria.fallos[texto] || { veces: 0, nota: '' };
    if (vacia(texto)) return;
    f.veces++;
    f.ap = memoria.aperturas;
    if (f.resuelto) { f.resuelto = 0; f.volvio = true; }
    if (archivo) f.archivo = String(archivo).split('?')[0].split('/').pop() || 'index.html';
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
    if (e.message) anotar(e.message + ' (línea ' + e.lineno + ')', e.filename);
    else if (e.target && e.target.src) {
      var t = e.target;
      if (t.tagName === 'IMG' && (!t.getAttribute('src') || pagina(t.src) === pagina(location.href))) return;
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
    revisar();
    var claves = Object.keys(memoria.fallos).sort(function (x, y) { return memoria.fallos[y].ultima - memoria.fallos[x].ultima; });
    var malos = claves.filter(function (k) { return !memoria.fallos[k].resuelto; });
    var buenos = claves.filter(function (k) { return memoria.fallos[k].resuelto; });
    function tarjeta(k, padre) {
      var f = memoria.fallos[k], x = explicar(k), listo = !!f.resuelto;
      var c = el('div', '', 'border:1px solid ' + (listo ? '#86efac' : '#fca5a5') + ';border-radius:12px;padding:12px;margin-bottom:8px;overflow-wrap:anywhere', padre);
      el('b', (f.volvio && !listo ? 'Volvió a pasar: ' : '') + x.paso, 'font-size:15px', c);
      var cuando = 'Pasó ' + (f.veces === 1 ? '1 vez' : f.veces + ' veces') + ' ' + donde(f.pantalla) + '. La última fue ' + hace(f.ultima) + '.';
      el('p', cuando, 'margin:6px 0', c);
      var como = { nota: 'Solución: ' + f.nota, marca: 'Lo marcaste como solucionado.', solo: 'No ha vuelto a pasar en varios días.', falsa: 'Era una falsa alarma.' }[f.como];
      el('p', listo ? '✅ ' + como : 'Qué hacer: ' + x.hacer, 'margin:6px 0;color:' + (listo ? '#166534' : '#1e40af'), c);
      var det = el('details', '', 'margin:6px 0;color:#475569', c);
      el('summary', 'Detalle técnico', '', det);
      el('p', k + (f.archivo ? ' [' + f.archivo + ']' : ''), '', det);
      if (!listo) {
        var idea = parecido(k, buenos.filter(function (y) { return memoria.fallos[y].nota; }).map(function (y) { return [y, memoria.fallos[y].nota]; }));
        if (f.nota || idea) el('p', f.nota ? 'La vez anterior anotaste: ' + f.nota : 'Se parece a uno que resolviste así: ' + idea, 'margin:6px 0', c);
        var caja = el('input', '', 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px', c);
        caja.placeholder = 'Cómo lo arreglaste (opcional)';
        el('button', 'Ya está solucionado', BOTON, c).onclick = function () {
          var n = caja.value.trim();
          if (n) f.nota = n;
          f.resuelto = Date.now(); f.como = n ? 'nota' : 'marca'; f.volvio = false; guardar(); abrir();
        };
      }
      informe.push((listo ? '[SOLUCIONADO] ' : '[PENDIENTE] ') + x.paso + ' ' + cuando + ' Detalle: ' + k + (f.archivo ? ' [' + f.archivo + ']' : ''));
    }
    el('h3', 'Problemas por resolver (' + malos.length + ')', 'font-weight:800;margin:16px 0 8px', panel);
    if (!malos.length) el('p', 'No hay problemas pendientes.', '', panel);
    malos.forEach(function (k) { tarjeta(k, panel); });
    if (buenos.length) {
      var caja = el('details', '', 'margin:16px 0', panel);
      el('summary', 'Solucionados (' + buenos.length + ')', 'font-weight:800;padding:8px 0', caja);
      buenos.forEach(function (k) { tarjeta(k, caja); });
    }
    var copiar = el('button', 'Copiar informe', BOTON, panel);
    copiar.onclick = function () {
      navigator.clipboard.writeText(informe.join('\n')).then(
        function () { copiar.textContent = 'Informe copiado'; },
        function () { copiar.textContent = 'No se pudo copiar'; });
    };
    el('button', 'Borrar memoria', BOTON, panel).onclick = function () {
      if (this.textContent !== 'Toca otra vez para borrar') { this.textContent = 'Toca otra vez para borrar'; return; }
      memoria = { fallos: {}, saber: memoria.saber, aperturas: memoria.aperturas }; guardar(); abrir();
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
