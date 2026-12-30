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

(function(){
  var d=document, el=d.documentElement;
  if(!matchMedia('(pointer:coarse)').matches || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches) return;
  var req=el.requestFullscreen||el.webkitRequestFullscreen;
  if(!req) return;
  d.addEventListener('click',function(){
    if(d.fullscreenElement||d.webkitFullscreenElement) return;
    try{var p=req.call(el,{navigationUI:'hide'}); if(p&&p.catch)p.catch(function(){});}catch(e){}
  },{once:true,capture:true});
})();

(function () {
  var s = document.getElementById('gSplash'), bar = document.getElementById('gSplashBar');
  if (!s || !bar) return;
  try { var ph = JSON.parse(localStorage.getItem('golosa_theme_photos') || 'null'); if (ph && ph.splash && String(ph.splash).indexOf('data:') === 0) s.style.backgroundImage = 'url("' + ph.splash + '")'; } catch (e) {}
  var t0 = Date.now(), p = 0, MIN = 1800, MAX = 9000, fb = !!window.FB, data = false, done = false;
  window.addEventListener('fb-ready', function () { fb = true; });
  window.addEventListener('golosa-data-ready', function () { data = true; });
  function finish() { if (done) return; done = true; s.style.opacity = '0'; setTimeout(function () { s.style.display = 'none'; }, 650); }
  function tick() {
    var el = Date.now() - t0, ready = (fb && data && el >= MIN) || el >= MAX;
    var target = ready ? 100 : Math.min(90, 6 + (1 - Math.exp(-el / 2200)) * 88);
    p += (target - p) * (ready ? 0.22 : 0.08);
    bar.style.width = p.toFixed(1) + '%';
    if (ready && p > 99.3) { bar.style.width = '100%'; setTimeout(finish, 250); return; }
    requestAnimationFrame(tick);
  }
  tick();
})();

/* Presentación GOLOSA: se dispara cuando la pantalla ya está visible y solo una vez por sesión. */
(function(){
  const INTRO_KEY='golosa_logo_intro_seen_v2';
  let soundPending=false, soundPlayed=false;
  function brandChime(){
    if(soundPlayed) return true;
    try {
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC) return false;
      const ctx=window.__golosaIntroAudio||(window.__golosaIntroAudio=new AC());
      if(ctx.state!=='running'){ctx.resume().then(function(){if(!soundPlayed) brandChime();}).catch(function(){}); return false;}
      const now=ctx.currentTime;
      [[659.25,0,.16],[783.99,.14,.18],[987.77,.29,.28]].forEach(function(n){
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        osc.type='sine'; osc.frequency.setValueAtTime(n[0],now+n[1]);
        gain.gain.setValueAtTime(.0001,now+n[1]);
        gain.gain.exponentialRampToValueAtTime(.075,now+n[1]+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,now+n[1]+n[2]);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now+n[1]); osc.stop(now+n[1]+n[2]+.02);
      });
      soundPlayed=true; soundPending=false; return true;
    } catch(e){return false;}
  }
  function tryPendingSound(){if(soundPending) brandChime();}
  window.addEventListener('pointerdown',tryPendingSound,{once:false,passive:true});
  window.addEventListener('keydown',tryPendingSound,{once:false});
  window.golosaRunLogoIntro=function(screen){
    try {
      if(!screen || screen.dataset.logoIntroBound==='1') return;
      screen.dataset.logoIntroBound='1';
      const run=function(){
        const logo=screen.querySelector('.gl-logo');
        if(!logo || !screen.getClientRects().length || getComputedStyle(screen).display==='none') return false;
        if(sessionStorage.getItem(INTRO_KEY)) return true;
        sessionStorage.setItem(INTRO_KEY,'1');
        logo.classList.remove('gl-play-intro'); void logo.getBoundingClientRect();
        logo.classList.add('gl-play-intro');
        if(!brandChime()) soundPending=true;
        window.setTimeout(function(){logo.classList.remove('gl-play-intro');},2700);
        return true;
      };
      if(run()) return;
      const mo=new MutationObserver(function(){if(run()) mo.disconnect();});
      mo.observe(screen,{attributes:true,attributeFilter:['style','class']});
      let tries=0; const poll=setInterval(function(){tries++;if(run()||tries>30)clearInterval(poll);},100);
    } catch(e) {}
  };
})();

/* GOLOSA SMART ENGINE — motor local e independiente, sin llamadas obligatorias a IA externa.
   Los resultados siempre salen del catálogo real cargado desde Firebase. */
(function(root){
'use strict';
var N=function(s){return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9. ]+/g,' ').replace(/\s+/g,' ').trim();};
var stem=function(w){return w.length>5?w.replace(/(ciones|cion|mente|idades|idad|es)$/,''):w.length>3?w.replace(/(es|s)$/,''):w;};
var words=function(s){return N(s).split(' ').filter(Boolean).map(stem);};
var STOP={};
'quiero quisiera algo algun alguna para de del el la los las un una con que me tengo busco necesito hay y en a por favor mas muy es lo al o se mi dame vender comprar comprarme necesito estoy ando buscando estoy buscando tengo rico rica ricos ricas bueno buena buenos buenas'.split(' ').forEach(function(w){STOP[w]=1;});
var GROUPS=[
'comida comer almuerzo cena plato platillo menu hambre restaurante restaurante tipico baleada baleadas pupusa pupusas pollo hamburguesa hamburguesas taco tacos pizza carne pescado sopa tajada tajadas enchilada enchiladas pastelito pastelitos comida rapida cocina comedor',
'desayuno desayunar desayuno huevo huevos tortilla tortillas frijol frijoles cafe café pan rosquilla rosquillas baleada baleadas cereal avena desayuno tipico',
'bebida bebidas tomar beber refresco gaseosa jugo licuado agua soda fresco horchata cafe café te té malteada',
'postre dulce dulces pastel helado torta pay galleta galletas reposteria repostería chocolate flan',
'calzado chancleta chancletas chancla chanclas sandalia sandalias zapato zapatos zapatilla zapatillas tenis bota botas crocs',
'ropa camisa camisetas camiseta pantalon pantalones vestido vestidos blusa blusas short shorts falda falda uniforme',
'celular telefono telefono movil móvil smartphone cargador cargadores audifono audifonos audífonos funda fundas protector',
'farmacia medicina medicamento medicamentos pastilla pastillas acetaminofen paracetamol vitamina vitaminas',
'limpieza jabon jabón detergente cloro escoba trapeador desinfectante suavizante',
'abarrote abarrotes super supermercado pulperia pulpería mercado tienda arroz frijol aceite azucar azúcar leche huevos harina',
'belleza cosmetico cosmético maquillaje shampoo champu champú acondicionador crema perfume uñas manicure peluqueria peluquería barberia barbería',
'hogar casa cocina mueble muebles cama colchón colchon almohada decoracion decoración electrodomestico electrodoméstico',
'electronica electrónica computadora laptop tablet impresora cable memoria usb bocina parlante',
'ferreteria ferretería herramienta herramientas tornillo clavo pintura cemento tubo electricidad',
'mascota mascotas perro perros gato gatos alimento concentrado veterinaria',
'papeleria papelería cuaderno cuadernos lapiz lápiz lapices lápices papel útiles escolares mochila',
'servicio servicios reparacion reparación tecnico técnico instalación instalacion mantenimiento mensajeria mensajería delivery transporte'
].map(function(g){return g.split(' ').map(stem);});
var GM={};GROUPS.forEach(function(g,i){g.forEach(function(w){if(w)(GM[w]=GM[w]||[]).push(i);});});
var lev=function(a,b,m){if(Math.abs(a.length-b.length)>m)return m+1;var prev=[],i,j;for(j=0;j<=b.length;j++)prev[j]=j;for(i=1;i<=a.length;i++){var cur=[i],mn=i;for(j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(cur[j]<mn)mn=cur[j];}if(mn>m)return m+1;prev=cur;}return prev[b.length];};
var maxd=function(t){return t.length<=3?0:t.length<=6?1:2;};
var tokenMatch=function(t,ws){var best=0;for(var i=0;i<ws.length;i++){var w=ws[i];if(w===t)return 1;if(t.length>=3&&(w.indexOf(t)===0||(w.length>=4&&t.indexOf(w)===0)))best=Math.max(best,.82);else if(maxd(t)>0&&lev(t,w,maxd(t))<=maxd(t))best=Math.max(best,.62);}return best;};
var synonymMatch=function(t,ws){var groups=GM[t]||[];for(var i=0;i<groups.length;i++){var g=GROUPS[groups[i]];for(var j=0;j<g.length;j++)if(ws.indexOf(g[j])>=0)return .72;}return 0;};
var FIELD_WEIGHT={n:6,c:4,m:2,d:1.4};
function scoreDoc(fields,tokens,extra){var total=0,hit=0;tokens.forEach(function(t){var best=0;Object.keys(FIELD_WEIGHT).forEach(function(k){var v=Math.max(tokenMatch(t,fields[k]||[]),synonymMatch(t,fields[k]||[]));best=Math.max(best,v*FIELD_WEIGHT[k]);});if(best>0)hit++;total+=best;});if(!tokens.length)return 0;var coverage=hit/tokens.length;if(coverage<.45)return 0;(extra||[]).forEach(function(t){var best=0;Object.keys(FIELD_WEIGHT).forEach(function(k){best=Math.max(best,Math.max(tokenMatch(t,fields[k]||[]),synonymMatch(t,fields[k]||[]))*FIELD_WEIGHT[k]);});total+=best*.55;});return total*coverage;}
function parseQuery(q){var raw=N(q),budget=null,cheap=/\b(barato|barata|baratos|baratas|economico|economica|economicos|economicas|baratito|ahorrar|menor precio|mas barato)\b/.test(raw);var bm=raw.match(/\b(?:menos de|menor a|hasta|maximo|maxima|por menos de|no mas de)\s*(?:l\.?\s*)?(\d+(?:\.\d{1,2})?)\b/);if(bm)budget=Number(bm[1]);raw=raw.replace(/\b(?:menos de|menor a|hasta|maximo|maxima|por menos de|no mas de)\s*(?:l\.?\s*)?\d+(?:\.\d{1,2})?\b/g,' ').replace(/\b(?:barato|barata|baratos|baratas|economico|economica|economicos|economicas|baratito|ahorrar|menor precio|mas barato)\b/g,' ');var tokens=raw.split(' ').filter(function(w){return w&&!STOP[w]&&!/^\d/.test(w);}).map(stem);return {tokens:tokens,cheap:cheap,budget:budget};}
function run(q,products,merchants,extraTerms){var parsed=parseQuery(q),tokens=parsed.tokens,extra=(extraTerms||[]).map(function(x){return stem(N(x));}).filter(Boolean),chips=[];if(parsed.cheap)chips.push('Precio más bajo');if(parsed.budget!==null)chips.push('Hasta L '+parsed.budget);tokens.forEach(function(t){var groups=GM[t]||[];if(groups.length&&chips.length<4){var label=GROUPS[groups[0]][0];if(chips.indexOf(label)<0)chips.push(label);}});
var mById={};(merchants||[]).forEach(function(m){mById[m.id]=m;});var rows=[];(products||[]).forEach(function(p){var mn=p.merchantName||(mById[p.merchantId]||{}).name||'';var fields={n:words(p.name),c:words(p.category),d:words(p.desc||p.description),m:words(mn)};rows.push({p:p,fields:fields,mn:mn,avail:p.available!==false,price:Number(p.price)});});
var results=[];rows.forEach(function(r){var sc=tokens.length?scoreDoc(r.fields,tokens,extra):((parsed.cheap||parsed.budget!==null)?1:0);if(sc>0&&Number.isFinite(r.price)&&(parsed.budget===null||r.price<=parsed.budget))results.push({p:r.p,mn:r.mn,avail:r.avail,score:sc,price:r.price});});
results.sort(function(a,b){if(a.avail!==b.avail)return a.avail?-1:1;if(parsed.cheap||parsed.budget!==null)return a.price-b.price||b.score-a.score;return b.score-a.score||a.price-b.price;});
var similar=[];if(!results.length&&tokens.length&&parsed.budget===null){rows.forEach(function(r){var all=r.fields.n.concat(r.fields.c);for(var i=0;i<tokens.length;i++){var t=tokens[i];if(t.length>=3&&all.some(function(w){return w.indexOf(t.slice(0,3))===0||lev(t,w,2)<=2;})){similar.push({p:r.p,mn:r.mn,avail:r.avail,score:.1});break;}}});}
var base=results.length?results:similar,related=[],seen={};base.forEach(function(x){seen[x.p.id]=1;});if(base.length){var cat=N(base[0].p.category);rows.forEach(function(r){if(related.length<4&&!seen[r.p.id]&&r.avail&&cat&&N(r.p.category)===cat){related.push({p:r.p,mn:r.mn,avail:true});seen[r.p.id]=1;}});}
var matchedMerchants=[];(merchants||[]).forEach(function(m){var sc=scoreDoc({n:words(m.name),c:words(m.category),d:words(m.description),m:[]},tokens,extra);if(sc>0)matchedMerchants.push({m:m,score:sc});});matchedMerchants.sort(function(a,b){return b.score-a.score;});
return {results:results.slice(0,30),similar:similar.slice(0,8),related:related,merchants:matchedMerchants.slice(0,5).map(function(x){return x.m;}),chips:chips,cheap:parsed.cheap,budget:parsed.budget};}
root.GolosaSearch={run:run,norm:N,parse:parseQuery};
if(typeof module!=='undefined')module.exports=root.GolosaSearch;
})(typeof window!=='undefined'?window:globalThis);

/* Integración remota opcional. Vacía por defecto: Golosa funciona sin proveedor ni clave en el navegador. */
window.GOLOSA_AI_URL=window.GOLOSA_AI_URL||'';
window.golosaSmartSearch=function(){return{
 res:null,loading:false,open:false,_t:null,_c:{},_request:0,
 init(){var me=this;this.$watch('menuQuery',function(v){clearTimeout(me._t);var q=String(v||'').trim();if(q.length<2){me.open=false;me.res=null;return;}me._t=setTimeout(function(){me.go(q);},180);});},
 data(){var ms=(this.publishedMerchants||this.merchants||[]),ok={};ms.forEach(function(m){ok[m.id]=1;});var ps=(this.merchantProducts||[]).filter(function(p){return (p.approval||'approved')==='approved'&&!p.wholesale&&!!ok[p.merchantId];});if(this.customerView==='catalog'&&this.selectedMerchantId)ps=ps.filter(function(p){return p.merchantId===this.selectedMerchantId;},this);return {ms:ms,ps:ps};},
 go(q,extra){var d=this.data();this.res=window.GolosaSearch.run(q,d.ps,d.ms,extra);this.open=true;if(!extra&&window.GOLOSA_AI_URL&&(this.res.results.length<3||q.split(' ').length>=3))this.ask(q);},
 async ask(q){var me=this,k=window.GolosaSearch.norm(q);if(me._c[k]){me.go(q,me._c[k]);return;}var request=++me._request;me.loading=true;var ac=new AbortController(),timer=setTimeout(function(){ac.abort();},5500);try{var r=await fetch(window.GOLOSA_AI_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:q.slice(0,120)}),signal:ac.signal});if(!r.ok)throw new Error('AI service unavailable');var j=await r.json(),t=Array.isArray(j&&j.terms)?j.terms.filter(function(x){return typeof x==='string'&&x.length<=40;}).slice(0,8):[];me._c[k]=t;if(request===me._request&&String(me.menuQuery||'').trim()===q)me.go(q,t);}catch(e){}finally{clearTimeout(timer);if(request===me._request)me.loading=false;}},
 img(p){return (p.images&&p.images[0])||p.image||'';},
 dismiss(){this.open=false;},
 pickMerchant(m){this.open=false;this.selectCustomerMerchant(m);},
 pick(x){var me=this,m=(this.merchants||[]).find(function(y){return y.id===x.p.merchantId;});if(!m)return;me.open=false;if(me.customerView==='catalog'&&me.selectedMerchantId===m.id){me.$nextTick(function(){var it=(me.visibleMenu||[]).find(function(y){return y.id===x.p.id;});if(it&&x.avail)me.openItem(it);});return;}me.selectCustomerMerchant(m);me.$nextTick(function(){var it=(me.visibleMenu||[]).find(function(y){return y.id===x.p.id;});if(it&&x.avail)me.openItem(it);});}
};};

// ===== Repartidor / Rastreo: objetos que NO deben ser reactivos (Leaflet, GPS) =====
const VEHICLE_LIST = [
  { key: 'moto',  icon: '🏍️', label: 'Moto',      verb: 'va en moto',   kmh: 25,  color: '#f97316' },
  { key: 'carro', icon: '🚗', label: 'Carro',     verb: 'va en carro',  kmh: 22,  color: '#ef4444' },
  { key: 'bici',  icon: '🚲', label: 'Bici',      verb: 'va en bici',   kmh: 12,  color: '#22c55e' },
  { key: 'pie',   icon: '🚶', label: 'Caminando', verb: 'va caminando', kmh: 4.5, color: '#a855f7' }
];
const RIDER = { watchId: null, last: null, wake: null, seen: null, cprev: null, visBound: false, devKey: 'golosa_rider_dev' };
const TRK = { map: null, marker: null, trail: null, dest: null, routeLine: null, routeCase: null, routeBusy: false, routeAt: 0, routeFrom: null, pts: [], anim: null, follow: true, vehicle: null, unsub: null, timer: null, fitted: false };
// ================= GOLOSA V2: alarmas, flujo comercio→repartidor→cliente, soporte =================
const LEGACY_LOGIN = false; // ← pon false cuando todos los comercios y repartidores ya tengan su cuenta segura
// =====================================================================
// TEMAS DE LA APP (el administrador elige uno por sesión)
// =====================================================================
const G_SVG = {
  honduras: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 260' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1e3a8a'/><stop offset='.7' stop-color='#3b82f6'/><stop offset='1' stop-color='#93c5fd'/></linearGradient></defs><rect width='800' height='260' fill='url(#g)'/><g fill='#fff' opacity='.85'><ellipse cx='110' cy='70' rx='70' ry='20'/><ellipse cx='160' cy='58' rx='45' ry='18'/><ellipse cx='700' cy='170' rx='80' ry='20'/></g><g transform='translate(600 25) rotate(-5)'><rect x='-5' y='-8' width='5' height='150' fill='#e5e7eb'/><rect width='180' height='34' fill='#1d4ed8'/><rect y='34' width='180' height='34' fill='#fff'/><rect y='68' width='180' height='34' fill='#1d4ed8'/><g fill='#1d4ed8'><circle cx='90' cy='51' r='4'/><circle cx='70' cy='51' r='4'/><circle cx='110' cy='51' r='4'/><circle cx='80' cy='60' r='4'/><circle cx='100' cy='60' r='4'/></g></g><g fill='#f1f5ff'><rect x='240' y='150' width='320' height='110'/><rect x='250' y='95' width='58' height='70'/><rect x='492' y='95' width='58' height='70'/><polygon points='250,95 279,58 308,95'/><polygon points='492,95 521,58 550,95'/><path d='M340 150a60 55 0 0 1 120 0z'/></g><g fill='#93a8d8'><rect x='376' y='190' width='48' height='70' rx='24'/><rect x='262' y='130' width='14' height='24'/><rect x='282' y='130' width='14' height='24'/><rect x='504' y='130' width='14' height='24'/><rect x='524' y='130' width='14' height='24'/></g><path d='M0 238Q150 200 300 238T600 238T800 222V260H0z' fill='#15803d' opacity='.9'/></svg>",
  colonial: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 260' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#7c2d12'/><stop offset='.6' stop-color='#ea580c'/><stop offset='1' stop-color='#fdba74'/></linearGradient></defs><rect width='800' height='260' fill='url(#g)'/><circle cx='650' cy='95' r='48' fill='#fde68a' opacity='.9'/><g fill='#7c2d12'><rect x='60' y='150' width='680' height='110'/><rect x='80' y='110' width='70' height='50'/><rect x='650' y='110' width='70' height='50'/><rect x='330' y='90' width='140' height='70'/><polygon points='330,90 400,45 470,90'/><rect x='392' y='28' width='16' height='24'/><rect x='384' y='36' width='32' height='8'/></g><g fill='#fed7aa'><path d='M100 260v-50a20 20 0 0 1 40 0v50z'/><path d='M180 260v-50a20 20 0 0 1 40 0v50z'/><path d='M260 260v-50a20 20 0 0 1 40 0v50z'/><path d='M500 260v-50a20 20 0 0 1 40 0v50z'/><path d='M580 260v-50a20 20 0 0 1 40 0v50z'/><path d='M660 260v-50a20 20 0 0 1 40 0v50z'/><path d='M380 260v-60a20 20 0 0 1 40 0v60z'/></g></svg>",
  bahia: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 260' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#38bdf8'/><stop offset='.55' stop-color='#a5f3fc'/><stop offset='.56' stop-color='#06b6d4'/><stop offset='1' stop-color='#0e7490'/></linearGradient></defs><rect width='800' height='260' fill='url(#g)'/><circle cx='620' cy='80' r='42' fill='#fde047'/><g fill='#fff' opacity='.9'><ellipse cx='150' cy='60' rx='60' ry='16'/><ellipse cx='190' cy='50' rx='36' ry='14'/></g><path d='M0 150Q100 120 200 150T400 150T600 150T800 140V260H0z' fill='#22d3ee' opacity='.55'/><path d='M0 190Q100 165 200 190T400 190T600 190T800 180V260H0z' fill='#0891b2' opacity='.7'/><g fill='#fde68a'><path d='M0 232Q200 205 400 228T800 215V260H0z'/></g><g stroke='#14532d' stroke-width='7' fill='none' stroke-linecap='round'><path d='M110 235Q120 180 150 140'/><path d='M690 232Q680 185 650 150'/></g><g fill='#16a34a'><path d='M150 140q-50-20-70 10q40-10 70-10z'/><path d='M150 140q30-35 70-20q-40 5-70 20z'/><path d='M150 140q-10-40-45-45q30 20 45 45z'/><path d='M650 150q50-20 70 10q-40-10-70-10z'/><path d='M650 150q-30-35-70-20q40 5 70 20z'/></g></svg>",
  copan: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 260' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#14532d'/><stop offset='.7' stop-color='#4ade80'/><stop offset='1' stop-color='#bbf7d0'/></linearGradient></defs><rect width='800' height='260' fill='url(#g)'/><circle cx='120' cy='70' r='34' fill='#fde68a' opacity='.9'/><path d='M0 190L120 120L230 185L340 110L470 190L600 115L720 175L800 150V260H0z' fill='#166534' opacity='.75'/><g fill='#a8a29e'><polygon points='300,230 330,200 470,200 500,230'/><polygon points='330,200 355,172 445,172 470,200'/><polygon points='355,172 378,146 422,146 445,172'/><polygon points='378,146 392,125 408,125 422,146'/></g><g fill='#78716c'><rect x='392' y='128' width='16' height='20'/><rect x='370' y='176' width='60' height='24'/></g><path d='M0 232Q200 205 400 232T800 220V260H0z' fill='#14532d'/><g fill='#ca8a04'><rect x='70' y='200' width='10' height='40'/><circle cx='75' cy='196' r='10'/><rect x='720' y='205' width='10' height='36'/><circle cx='725' cy='200' r='10'/></g></svg>",
  noche: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 260' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#020617'/><stop offset='1' stop-color='#1e3a8a'/></linearGradient></defs><rect width='800' height='260' fill='url(#g)'/><g fill='#fff'><circle cx='60' cy='30' r='1.6'/><circle cx='150' cy='70' r='1.2'/><circle cx='260' cy='25' r='1.8'/><circle cx='380' cy='60' r='1.3'/><circle cx='520' cy='28' r='1.6'/><circle cx='700' cy='55' r='1.4'/><circle cx='760' cy='20' r='1.2'/></g><circle cx='640' cy='70' r='30' fill='#fef3c7'/><circle cx='652' cy='62' r='28' fill='#0b1d4d'/><path d='M0 200L90 170L140 195L230 150L300 190L390 160L470 195L560 155L650 190L740 165L800 185V260H0z' fill='#0f172a'/><g fill='#1e293b'><rect x='120' y='170' width='34' height='90'/><rect x='170' y='150' width='28' height='110'/><rect x='500' y='160' width='36' height='100'/><rect x='560' y='180' width='30' height='80'/><rect x='330' y='185' width='40' height='75'/></g><g fill='#fbbf24'><rect x='128' y='182' width='5' height='5'/><rect x='140' y='198' width='5' height='5'/><rect x='178' y='168' width='5' height='5'/><rect x='508' y='176' width='5' height='5'/><rect x='520' y='192' width='5' height='5'/><rect x='340' y='200' width='5' height='5'/><rect x='568' y='196' width='5' height='5'/></g></svg>"
};
const G_THEMES = {
  classic:  { name: 'Golosa Clásico', emoji: '🟣', p: '#6324ab', p2: '#401472', a: '#ff7633' },
  honduras: { name: 'Golosa Honduras', emoji: '🇭🇳', p: '#1d4ed8', p2: '#1e3a8a', pd: '#0a1a4a', soft: '#dbeafe', soft2: '#93c5fd', a: '#f97316', bg: '#eef4ff', ink: '#0f1b3d', nav: '#ffffff', r: '22px', rb: '16px', btn: 'grad', svg: G_SVG.honduras },
  colonial: { name: 'Tegucigalpa Colonial', emoji: '🏛️', p: '#c2410c', p2: '#7c2d12', pd: '#2a0f06', soft: '#ffedd5', soft2: '#fdba74', a: '#ca8a04', bg: '#fff7ed', ink: '#3b1d0f', nav: '#fffaf3', r: '10px', rb: '6px', btn: 'flat', svg: G_SVG.colonial },
  bahia:    { name: 'Islas de la Bahía', emoji: '🏝️', p: '#0891b2', p2: '#155e75', pd: '#032f3a', soft: '#cffafe', soft2: '#67e8f9', a: '#f59e0b', bg: '#ecfeff', ink: '#083344', nav: '#ffffff', r: '28px', rb: '999px', btn: 'pill', svg: G_SVG.bahia },
  copan:    { name: 'Copán Maya', emoji: '🗿', p: '#15803d', p2: '#14532d', pd: '#06260f', soft: '#dcfce7', soft2: '#86efac', a: '#ca8a04', bg: '#f0fdf4', ink: '#052e16', nav: '#f7fff9', r: '14px', rb: '10px', btn: 'edge', svg: G_SVG.copan },
  noche:    { name: 'Noche Catracha', emoji: '🌙', p: '#3b82f6', p2: '#1d4ed8', pd: '#050912', soft: '#1e293b', soft2: '#334155', a: '#fbbf24', bg: '#0b1220', ink: '#e2e8f0', nav: '#0f1a2e', card: '#111c33', r: '20px', rb: '14px', btn: 'grad', dark: true, svg: G_SVG.noche }
};
function gThemeCss(id, photo) {
  const t = G_THEMES[id]; if (!t || id === 'classic') return '';
  const img = 'url("' + (photo || ('data:image/svg+xml;utf8,' + encodeURIComponent(t.svg))) + '")';
  const hdr = 'linear-gradient(rgba(0,10,40,.18),rgba(0,10,40,.32)),' + img + ' center/cover no-repeat,linear-gradient(135deg,' + t.p + ',' + t.p2 + ')';
  const btnR = t.btn === 'pill' ? '999px' : t.rb;
  const prim = '.bg-brand-500,.bg-brand-600,.bg-brand-700,.bg-brand-800,.bg-violet-600,.bg-violet-700,.bg-violet-800,.bg-indigo-600';
  let c = '';
  c += 'body{background:' + t.bg + '!important;color:' + t.ink + '}';
  c += prim + '{background:linear-gradient(135deg,' + t.p + ',' + t.p2 + ')!important;color:#fff!important;' + (t.btn === 'flat' ? '' : 'box-shadow:0 8px 18px -8px ' + t.p + ';') + (t.btn === 'edge' ? 'border:1px solid ' + t.a + '!important;' : '') + '}';
  c += '.text-brand-500,.text-brand-600,.text-brand-700,.text-brand-800,.text-violet-600,.text-violet-700,.text-violet-800,.text-violet-900,.text-indigo-600{color:' + t.p + '!important}';
  c += '.bg-brand-50,.bg-brand-100,.bg-violet-50,.bg-violet-100,.bg-indigo-50{background:' + t.soft + '!important}';
  c += '.border-brand-100,.border-brand-200,.border-violet-200,.border-violet-300{border-color:' + t.soft2 + '!important}';
  c += '.rounded-xl{border-radius:' + t.rb + '!important}.rounded-2xl,.rounded-3xl{border-radius:' + t.r + '!important}';
  c += 'button.rounded-xl,a.rounded-xl,button.rounded-lg,a.rounded-lg,button.rounded-2xl{border-radius:' + btnR + '!important}';
  c += 'input.rounded-xl,select.rounded-xl,textarea.rounded-xl{border-radius:min(' + t.rb + ',16px)!important}';
  // administrador y comercio
  c += 'header.sticky.bg-gradient-to-r{background:' + hdr + '!important}';
  c += '.bottom-nav{background:' + t.nav + '!important;border-top:1px solid ' + t.soft2 + '!important}';
  c += 'main.overflow-y-auto{background:' + t.bg + '}';
  // cliente
  c += '.cust-shell{background:' + t.bg + '!important;color:' + t.ink + '}';
  c += '.cust-top{background:' + hdr + '!important;border-bottom:0!important;border-radius:0 0 ' + t.r + ' ' + t.r + '}';
  c += '.cust-top .text-ink,.cust-top .text-mutedink,.cust-top .text-orange{color:#fff!important}.cust-top .cust-search{background:#fff!important;border-radius:999px!important}.cust-top .cust-search *{color:#0f1b3d!important}';
  c += '.nav-cust{background:' + t.nav + '!important;border-top:1px solid ' + t.soft2 + '!important;border-radius:' + t.r + ' ' + t.r + ' 0 0}';
  // repartidor
  c += '.rider-app{background:radial-gradient(ellipse at 50% 0%,' + t.p2 + ' 0%,' + t.pd + ' 55%,#04060d 100%)!important}';
  c += '.rider-header{background:' + hdr + '!important}';
  c += '.rider-bottom-nav{background:linear-gradient(145deg,' + t.p2 + ',' + t.pd + ')!important;border-color:' + t.a + '!important}';
  c += '.rider-action-card,.rider-stat-card{background:linear-gradient(145deg,' + t.p2 + ',' + t.pd + ' 80%)!important;border-color:' + t.soft2 + '!important;border-radius:' + t.r + '!important}';
  c += '.rider-online-bar,.rider-panel{background:linear-gradient(145deg,' + t.pd + ',' + t.p2 + ')!important;border-color:' + t.soft2 + '!important;border-radius:' + t.r + '!important}';
  c += '.rider-hero:before{background:radial-gradient(ellipse at 75% 55%,' + t.p + ' 0%,' + t.p2 + ' 32%,transparent 70%)!important}';
  // inicio de sesión
  c += '.golosa-cover-exact{background:' + t.pd + '!important}.golosa-cover-bgfill{background:radial-gradient(ellipse at 50% 30%,' + t.p + ' 0%,' + t.p2 + ' 55%,' + t.pd + ' 100%)!important}.golosa-stage{box-shadow:0 0 60px ' + t.p + '88!important}';
  if (t.dark) {
    c += '.bg-white{background:' + t.card + '!important;color:' + t.ink + '}.rider-panel .bg-white{color:' + t.ink + '!important}';
    c += '.bg-slate-50,.bg-slate-100,.bg-gray-50{background:' + t.soft + '!important}';
    c += '.text-slate-900,.text-slate-800,.text-slate-700,.text-ink{color:' + t.ink + '!important}';
    c += '.text-slate-600,.text-slate-500,.text-slate-400,.text-mutedink{color:#94a3b8!important}';
    c += '.border-slate-100,.border-slate-200,.border-slate-300{border-color:' + t.soft2 + '!important}';
    c += 'input,select,textarea{background:' + t.soft + '!important;color:' + t.ink + '!important;border-color:' + t.soft2 + '!important}';
  }
  return c;
}

window.addEventListener('fb-denied', e => { V2.denied = Date.now(); V2.deniedPath = (e && e.detail) || ''; });
const V2 = { timers: {}, muted: {}, ctx: null, audio: null, unlocked: false, seen: {}, codeBusy: {}, prevCust: null, supKey: '', supUnsub: null, supGot: false, supReady: false, supLatest: 0, alertSig: '', notifTag: {} };
function v2Ctx() { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!V2.ctx) V2.ctx = new C(); if (V2.ctx.state === 'suspended') V2.ctx.resume(); return V2.ctx; } catch (e) { return null; } }
function v2Tone(c, t, f, d, type, vol) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + 0.015); g.gain.setValueAtTime(Math.max(vol, 0.0002), t + Math.max(0.02, d - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.03); }
function v2Siren(c, t) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.05); g.gain.setValueAtTime(0.9, t + 2.3); g.gain.linearRampToValueAtTime(0.0001, t + 2.4); o.frequency.setValueAtTime(700, t); for (let i = 0; i < 3; i++) { o.frequency.linearRampToValueAtTime(1500, t + i * 0.8 + 0.4); o.frequency.linearRampToValueAtTime(700, t + i * 0.8 + 0.8); } o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 2.45); }
const V2_SND = {
  siren:   { ms: 2600, f: v2Siren, vib: [600, 200, 600, 200, 600] },
  rider:   { ms: 2300, f: (c, t) => { [988, 1319, 988, 1319, 1568].forEach((fr, i) => v2Tone(c, t + i * 0.32, fr, 0.28, 'square', 0.55)); }, vib: [400, 150, 400, 150, 400] },
  pit:     { ms: 1600, f: (c, t) => { [0, 0.26, 0.52].forEach(d => v2Tone(c, t + d, 1800, 0.14, 'square', 0.75)); }, vib: [120, 100, 120, 100, 120] },
  msg:     { ms: 0,    f: (c, t) => { v2Tone(c, t, 880, 0.18, 'sine', 0.55); v2Tone(c, t + 0.2, 659, 0.32, 'sine', 0.55); }, vib: [150, 80, 150] },
  arrive:  { ms: 2700, f: (c, t) => { [784, 659, 523].forEach((fr, i) => v2Tone(c, t + i * 0.45, fr, 0.4, 'triangle', 0.8)); v2Tone(c, t + 1.5, 1046, 0.55, 'triangle', 0.8); }, vib: [300, 100, 300] },
  handoff: { ms: 2300, f: (c, t) => { [523, 659, 784, 1046].forEach((fr, i) => v2Tone(c, t + i * 0.2, fr, 0.25, 'square', 0.55)); }, vib: [250, 100, 250, 100, 250] }
};
const V2_WAV = {};
function v2WavUrl(kind) {
  if (V2_WAV[kind]) return V2_WAV[kind];
  const sr = 11025, out = []; let ph = 0;
  const push = (f, n) => { for (let i = 0; i < n; i++) { ph += f / sr; const v = f ? (Math.sin(2 * Math.PI * ph) > 0 ? 1 : -1) : 0; const env = Math.min(1, i / 150, (n - i) / 150); out.push(128 + Math.round(v * env * 100)); } };
  if (kind === 'siren') { for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) { const x = i < 20 ? i / 20 : (40 - i) / 20; push(700 + 800 * x, 220); } }
  else { const seq = { rider: [988, 1319, 988, 1319, 1568], pit: [1800, 0, 1800, 0, 1800], arrive: [784, 659, 523, 1046], handoff: [523, 659, 784, 1046] }[kind] || [880, 659]; seq.forEach(f => push(f, Math.round(sr * 0.28))); }
  const n = out.length, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, out[i]);
  return (V2_WAV[kind] = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
}
function v2PlayFallback(kind) { try { const a = new Audio(v2WavUrl(kind)); a.volume = 1; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
function v2Play(kind) { const s = V2_SND[kind], c = v2Ctx(); if (!s) return; if (!c || c.state !== 'running') { v2PlayFallback(kind); try { if (navigator.vibrate && s.vib) navigator.vibrate(s.vib); } catch (e) {} return; } try { s.f(c, c.currentTime + 0.03); } catch (e) {} try { if (navigator.vibrate && s.vib) navigator.vibrate(s.vib); } catch (e) {} }
function v2Loop(key, kind) { if (V2.timers[key]) return; const s = V2_SND[kind]; v2Play(kind); V2.timers[key] = setInterval(() => v2Play(kind), Math.max(1300, s.ms)); }
function v2Stop(key) { if (V2.timers[key]) { clearInterval(V2.timers[key]); delete V2.timers[key]; } }
function v2Notify(title, body, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const opt = {
      body: body, tag: tag || title, renotify: true,
      requireInteraction: true, vibrate: [300, 150, 300],
      icon: './icon-192.png', badge: './icon-192.png'
    };
    // En Android/PWA es preferible mostrar la notificación desde el Service Worker.
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(reg => {
        if (reg && reg.showNotification) return reg.showNotification(title, opt);
        return new Notification(title, opt);
      }).catch(() => { try { new Notification(title, opt); } catch (e) {} });
      return true;
    }
    new Notification(title, opt);
    return true;
  } catch (e) { return false; }
}
function v2SilentUrl() { const sr = 8000, n = sr, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
function v2Unlock() {
  v2Ctx();
  if (!V2.unlocked) { V2.unlocked = true; try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} }
  try { if (V2.audio && V2.audio.paused && V2.wantKeep) V2.audio.play().catch(() => {}); } catch (e) {}
}

function appData() {
return {
activeTab: 'orders',
showPass: false,
freightView: 'publish',
freightRequests: [], freightOffers: [], freightContracts: [],
freightBusy: false, freightDialog: null, freightOfferPrice: '', freightOfferNotes: '',
freightForm: { title:'', origin:'', destination:'', cargo:'', weight:'', date:'', vehicle:'', notes:'', audience:'local', department:'', municipality:'', zone:'', recipientUid:'' },
get freightUid() { return window.FB && window.FB.uid ? window.FB.uid() : ''; },
get canFreight() {
  if (this.role === 'admin') return true;
  const m = this.sellerMerchantRec || {};
  if (this.gv.enabled) return this.gvCan('camioneros_disponibles') || this.gvCan('pedidos_cargas_disponibles');
  return ['finca','mayorista','exportador','transportista'].includes(m.category) || m.freightEnabled === true;
},
custTab: 'menu', customerView: 'categories', customerCategory: '',
showShare: false, showOffers: false, offers: [], offersSeen: [], offersNew: [], referrals: [],
APK_URL: 'https://github.com/gerardomont3s645-cloud/saborcontrol/releases/download/V1/Golosa.apk',
get shareCode() { return (this.cust && this.cust.phone) || ''; },
get shareText() { return '🇭🇳 ¡Prueba Golosa, desayunos y comidas rápidas! Descarga la app aquí: ' + this.APK_URL + ' — Al crear tu cuenta escribe mi código ' + this.shareCode + ' y yo participo en una rifa de premios gratis 🎁'; },
async shareApp() {
  try { if (navigator.share) { await navigator.share({ title: 'Golosa', text: this.shareText }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(this.shareText), '_blank');
},
copyShare() { try { navigator.clipboard.writeText(this.shareText); this.showNotification('Mensaje copiado'); } catch (e) { this.showNotification('No se pudo copiar'); } },
get unreadOffers() { return this.offers.filter(o => !this.offersSeen.includes(o.id)); },
openOffers() {
  this.offersNew = this.unreadOffers.map(o => o.id); this.showOffers = true;
  this.offersSeen = this.offers.map(o => o.id);
  try { localStorage.setItem('sabor_offers_seen_' + this.cust.phone, JSON.stringify(this.offersSeen)); } catch (e) {}
},
async registerReferral(refRaw) {
  const ref = String(refRaw || '').replace(/\D/g, '');
  if (!ref || ref.length < 8 || !this.cust || ref === this.cust.phone || !window.FB) return;
  try { await window.FB.addReferral({ inviterPhone: ref, friendPhone: this.cust.phone, friendName: this.cust.name, createdAt: Date.now(), firstOrder: false, rewardSent: false }); } catch (e) {}
},
get refList() {
  const names = {}; this.orders.forEach(o => { names[o.phone] = o.customerName; });
  return this.referrals.slice().sort((a, b) => b.createdAt - a.createdAt).map(r => Object.assign({}, r, { inviterName: names[r.inviterPhone] || r.inviterPhone }));
},
get refPending() { return this.referrals.filter(r => r.firstOrder && !r.rewardSent && this.inRange(r)).length; },
get refEvents() {
  const ev = [];
  this.refList.forEach(r => {
    ev.push({ t: r.createdAt, text: '👋 ' + r.friendName + ' se registró invitado por ' + r.inviterName });
    if (r.firstOrder) ev.push({ t: r.firstOrderAt || r.createdAt, text: '🛒 ' + r.friendName + ' hizo su primera compra (invitado por ' + r.inviterName + ')' });
  });
  return ev.sort((a, b) => b.t - a.t).slice(0, 6);
},
PRIZES: [
  { min: 80, max: 99, list: ['☕ Un café gratis', '🥣 Un osmil gratis', '🫓 Una baleada sencilla gratis'] },
  { min: 100, max: 120, list: ['🥤 Un fresco gratis', '🥣 Un osmil gratis', '🫓 Una baleada gratis'] }
],
inRange(r) { const t = Number(r.firstOrderTotal); return t >= 80 && t <= 120; },
prizeList(total) { const t = Number(total); const tier = this.PRIZES.find(p => t >= p.min && t <= p.max); return tier ? tier.list : []; },
async drawPrize(r) {
  const list = this.prizeList(r.firstOrderTotal);
  if (!r.firstOrder || !list.length || r.rewardSent) return;
  const prize = list[Math.floor(Math.random() * list.length)];
  try {
    await window.FB.addOffer({ to: r.inviterPhone, text: '🎉 ¡Ganaste en la rifa por referirnos! Tu premio: ' + prize + '. Muestra este aviso en tu próximo pedido.', createdAt: Date.now() });
    await window.FB.updateReferral(r.friendPhone, { rewardSent: true, prize: prize, rewardAt: Date.now() });
    this.showNotification('🎲 Premio sorteado: ' + prize);
  } catch (e) { this.showNotification('No se pudo sortear. Revisa Internet'); }
},
showAddressModal: false,
tempAddress: '',
openAddressModal() {
  this.tempAddress = (this.cust && this.cust.address) || '';
  this.showAddressModal = true;
},
saveAddress() {
  if (!this.tempAddress.trim()) { this.showNotification('Escribe una dirección válida'); return; }
  if (this.cust) {
    this.cust.address = this.tempAddress.trim();
    try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
  }
  this.showAddressModal = false;
  this.showNotification('Dirección guardada');
},
historyFilter: 'today',
showIngredientModal: false,
showDishModal: false,
showQuickSaleModal: false,
editingIngredientId: null,
editingDishId: null,
toast: { show: false, message: '' },
showSearchModal: false,
searchQuery: '',
dishSearch: '',
prodFilter: 'today',
showSellModal: false,
sellDish: null,
sellQty: 1,

openSellModal(dish) {
this.sellDish = dish;
this.sellQty = 1;
this.showSellModal = true;
},
confirmSell() {
const dish = this.sellDish;
if (!dish) return;
const qty = Math.max(1, Math.floor(Number(this.sellQty)) || 1);
const price = parseFloat(dish.price) || 0;
this.history.unshift({ id: Date.now().toString(), merchantId: this.role === 'seller' ? this.selectedMerchantId : '', type: 'sale', description: 'Venta: ' + qty + ' x ' + dish.name, amount: price * qty, qty: qty, cost: this.calculateDishCost(dish) * qty, date: new Date().toISOString() });
this.saveHistory();
this.showSellModal = false;
this.showNotification(qty + ' x ' + dish.name + ' vendido(s) (+ ' + this.formatMoney(price * qty) + ')');
},
get filteredDishes() {
const q = this.normalizeText(this.dishSearch.trim());
if (!q) return this.dishes;
return this.dishes.filter(d => this.normalizeText(d.name).includes(q) || (d.recipe || []).some(r => this.normalizeText(this.getIngredientName(r.ingredientId)).includes(q)));
},
get salesByProduct() {
const now = new Date();
const f = this.prodFilter;
const map = {};
this.myHistory.forEach(item => {
if (item.type !== 'sale') return;
const d = new Date(item.date);
if (f === 'today' && d.toDateString() !== now.toDateString()) return;
if (f === 'week' && d < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)) return;
if (f === 'month' && !(d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear())) return;
let desc = String(item.description || '').replace(/^Venta:\s*/, '');
let qty = item.qty || 1;
const m = desc.match(/^(\d+)\s*x\s*(.+)$/);
if (m) { qty = item.qty || parseInt(m[1]); desc = m[2]; }
const name = desc.trim();
let cost;
if (typeof item.cost === 'number') cost = item.cost;
else { const dish = this.dishes.find(x => x.name === name); cost = dish ? this.calculateDishCost(dish) * qty : 0; }
if (!map[name]) map[name] = { name, units: 0, total: 0, profit: 0 };
map[name].units += qty;
map[name].total += item.amount;
map[name].profit += item.amount - cost;
});
return Object.values(map).sort((a, b) => b.profit - a.profit);
},
get salesByProductTotals() {
return this.salesByProduct.reduce((acc, p) => ({ units: acc.units + p.units, total: acc.total + p.total, profit: acc.profit + p.profit }), { units: 0, total: 0, profit: 0 });
},
get todayExtra() {
const todayStr = new Date().toDateString();
let units = 0, profit = 0;
this.myHistory.forEach(item => {
if (item.type === 'sale' && new Date(item.date).toDateString() === todayStr) {
units += item.qty || 1;
if (typeof item.cost === 'number') profit += item.amount - item.cost;
}
});
return { units, profit };
},

openSearch() {
this.searchQuery = '';
this.showSearchModal = true;
this.$nextTick(() => { if (this.$refs.searchInput) this.$refs.searchInput.focus(); });
},
goToSearchResult(tab) {
this.showSearchModal = false;
if (tab === 'history') this.historyFilter = 'all';
this.activeTab = tab;
},
normalizeText(s) {
return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
},
get searchResults() {
const q = this.normalizeText(this.searchQuery.trim());
if (!q) return { ingredients: [], dishes: [], history: [], total: 0 };
const ingredients = this.ingredients.filter(i => this.normalizeText(i.name).includes(q));
const dishes = this.dishes.filter(d => this.normalizeText(d.name).includes(q) || (d.recipe || []).some(r => this.normalizeText(this.getIngredientName(r.ingredientId)).includes(q)));
const history = this.myHistory.filter(h => this.normalizeText(h.description).includes(q)).slice(0, 20);
return { ingredients, dishes, history, total: ingredients.length + dishes.length + history.length };
},
ingredients: [],
dishes: [],
history: [],
ingredientForm: { name: '', totalCost: 0, units: 1, unitType: 'unidades', durabilityDays: 7 },
dishForm: { name: '', price: 0, image: '', desc: '', recipe: [], comps: [] },

initApp() {
const safe = f => { try { f(); } catch (e) { console.error('initApp', e); } };
safe(() => this.loadStoredData()); safe(() => this.loadBuild());
try {
  const s = localStorage.getItem('sabor_customer');
  if (s) {
    this.cust = JSON.parse(s);
    if (this.cust && !this.cust.address) this.cust.address = '';
  }
} catch (e) {}
safe(() => this.restoreCustDraft()); safe(() => this.bindCustDraft()); safe(() => this.loadCashClosures()); safe(() => this.bindInlineTrack()); safe(() => this.v2Init());
safe(() => { let n = 0; const t = setInterval(() => { n++; if (window.FB && window.FB.googleRedirectResult) { clearInterval(t); window.FB.googleRedirectResult().then(g => { if (g) this.googleAfter(g); }).catch(e => { if (e && e.code) this.authError = this.googleErrMsg(e); }); } else if (n > 25) clearInterval(t); }, 400); });
try {
  const coverSeen = localStorage.getItem('golosa_cover_seen') === '1';
  if (!coverSeen) { this.authView = 'home'; localStorage.setItem('golosa_cover_seen', '1'); }
  else this.authView = this.preferredAuthView();
} catch (e) { this.authView = 'home'; }
if (this.authView === 'riderLogin') this.riderLoadDev();
const go = () => this.fbInit();
if (window.FB) go(); else window.addEventListener('fb-ready', go);
},
role: null, treeAcc: { pub: {}, see: {} }, gv: window.gvDefault(), gvUser: '', gvLoaded: false, gvKey: '', gvSubs: [], gvProd: [], tip: 0, chats: [], chatTick: 0, chatBox: { open: false, buyerId: '', supplierId: '', buyerName: '', supplierName: '', text: '', busy: false }, escFilter: 'act', escrowForm: { open: false, o: null, data: '', name: '', msg: '', busy: false }, quotes: [], quoteBusy: false, quoteForm: { open: false, p: null, li: 0, qty: 1, note: '', needBy: '' }, qrForm: { id: '', total: '', days: '', valid: '', note: '' }, appStatus: null, applications: [], appFilter: 'pending', apply: { step: 1, type: '', name: '', phone: '', department: 'Francisco Morazán', municipality: 'Distrito Central', zone: 'Comayagüela', email: '', bizName: '', address: '', what: '', volume: '', unit: 'libra', pack: 'caja', delivery: 'both', sellsTo: 'local', vehicle: 'moto', sent: false, busy: false, msg: '' }, favs: (function(){ try { return JSON.parse(localStorage.getItem('golosa_favs') || '[]'); } catch (e) { return []; } })(), authView: 'home', authName: '', authPass: '', authError: '', sellerName: '',
cust: null, custForm: { name: '', phone: '', pass: '', ref: '', photo: '' }, showCustPass: false,
menuItems: [], menuInfo: { address: '' }, custCity: (function(){ try { const c = localStorage.getItem('golosa_city'); return window.GOLOSA_CITIES[c] ? c : 'tgu'; } catch (e) { return 'tgu'; } })(), custZone: (function(){ try { return localStorage.getItem('golosa_zone') || ''; } catch (e) { return ''; } })(), merchants: [], merchantPhotoRequests: [], selectedMerchantId: '', merchantForm: { id:'', name:'', description:'', address:'', sellerName:'', zone:'Comayagüela', shipFee:0, commissionPct:0, cover:'', status:'published', visibility:'all', kind:'retail', audience:'merchants' }, merchantSellerEdit: { name:'', description:'', address:'', hours:'' }, merchantProducts: [], productForm: { id:'', name:'', price:0, desc:'', category:'Platos', images:[], comps:[], available:true, unit:'libra', levels:[{ name:'Unidad', qty:1, price:0, min:1 }], avail:'now', leadDays:1, delivery:'both', origin:'', season:'', cold:false }, productEditing:false, pubFilter:'pending', dispatchChoice:'auto', cart: {}, orderNote: '', itemNotes: {}, prepChoice: {}, cashClosures: {}, orderSent: null, orderMsg: '', myOrders: [], busy: false,
orders: [], newOrderBanner: null, audioCtx: null, unsubs: [], baseUnsubs: [], wholesalers: [], wholesaleProducts: [], myWholesale: [], wsView: 'catalog', wsSel: '', wsCart: {}, wsCartSup: '', wsNote: '', wsBusy: false, merchantKind: 'retail',
WA: '50494149886',
SELLER_HASH: '', ADMIN_HASH: '',
async sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); },
fbErr(e, fallback) {
  const code = String((e && e.code) || ''), all = code + ' ' + String((e && e.message) || '');
  if (!navigator.onLine || code === 'golosa/offline') return 'Sin conexión a Internet. No se envió nada. Intenta cuando vuelva la señal.';
  if (!window.FB) return 'No se pudo cargar la app completa. Recarga la página.';
  if (/golosa\/timeout|deadline-exceeded/i.test(all)) return 'La conexión está lenta. Revisa si el cambio se guardó antes de repetirlo.';
  if (/unavailable|network-request-failed|Failed to fetch/i.test(all)) return 'No pudimos conectar con el servidor. Revisa tu señal e intenta de nuevo.';
  if (/permission|insufficient/i.test(all)) return 'No tienes permiso para esta acción. Cierra sesión, vuelve a entrar o contacta a soporte.';
  if (/existe/i.test(all)) return 'Ese número de usuario ya existe';
  if (/resource-exhausted|quota/i.test(all)) return 'El servicio está saturado. Intenta más tarde.';
  if (/invalid-argument|too large|longer than|exceeds/i.test(all)) return 'El archivo o los datos son demasiado grandes. Usa una foto más liviana.';
  if (e && e.message && e.message.length < 120 && !/Firebase|TypeError|undefined/i.test(e.message)) return e.message;
  return fallback || 'No se pudo completar. Intenta de nuevo.';
},

fbInit() {
this.fbStop();
this.baseUnsubs.push(window.FB.watchMenu(m => { this.menuItems = m.items || []; this.menuInfo = Object.assign({ address: '' }, m.info || {}); this.menuBuild = m.build || { price: 60, options: [] }; if (!this.selectedMerchantId && this.merchants.length && this.role !== 'seller') this.selectedMerchantId = this.merchants[0].id; }));
if (window.FB.watchTreeAccess) this.baseUnsubs.push(window.FB.watchTreeAccess(d => { this.treeAcc = { pub: (d && d.pub) || {}, see: (d && d.see) || {} }; }));
if (window.FB.watchMerchants) this.baseUnsubs.push(window.FB.watchMerchants(async l => { l = this.v2NoWholesale(l); this.merchants = this.v2MerchantsFor(l); this.gvSync(); this.gvWholesale(); if (!this.selectedMerchantId && l.length && this.role !== 'seller') this.selectedMerchantId = l[0].id; if (this.role === 'seller') { const sm = this.v2Auth === 'fb' ? l.find(x => x.id === this.selectedMerchantId) : l.find(x => String(x.sellerName || '').trim().toLowerCase() === String(this.sellerName || '').trim().toLowerCase()); if (sm) { this.selectedMerchantId = sm.id; this.merchantSellerEdit = { name: sm.name || '', description: sm.description || '', address: sm.address || '', hours: sm.hours || '' }; } else { this.selectedMerchantId = ''; this.merchantSellerEdit = { name: '', description: '', address: '', hours: '' }; } } if (this.role === 'admin' && !l.length && this.menuItems.length && !this._merchantMigrationStarted) { this._merchantMigrationStarted = true; const first = this.menuItems.find(x => x.image); try { await window.FB.saveMerchant('golosa-default', { name:'Golosa Restaurante', description:'Comidas y desayunos', address:this.menuInfo.address || '', zone:'Comayagüela', shipFee:Number(this.cfg && this.cfg.shipFee) || 0, commissionPct:0, tempCover:first ? first.image : '', cover:'', status:'published', visibility:'all', legacyMenu:true,audience:'public',kind:'retail', createdAt:Date.now() }); } catch(e) { console.warn('Migración inicial de comercio:',e); this._merchantMigrationStarted = false; } } }));
if (window.FB.watchPhotoRequests) this.baseUnsubs.push(window.FB.watchPhotoRequests(l => { this.merchantPhotoRequests = l.filter(x => x.status !== 'done'); }));
if (window.FB.watchMerchantProducts) this.baseUnsubs.push(window.FB.watchMerchantProducts(l => { this.merchantProducts = this.v2ProductsFor(l); }));
},
fbStop() { (this.baseUnsubs || []).forEach(u => { try { u(); } catch (e) {} }); this.baseUnsubs = []; },
preferredAuthView() { return 'home'; },
goAuth(v) {
  const p = { custLogin: 'customer', sellerLogin: 'seller', riderLogin: 'rider', adminLogin: 'admin' }[v];
  if (p) { try { localStorage.setItem('golosa_preferred_profile', p); } catch (e) {} }
  this.authView = v; this.authPass = ''; this.authError = '';
},
async custEnter() {
if (this.cust && window.FB.SECURE) { let r = {}; try { r = await window.FB.api('cust', { phone: this.cust.phone, pass: this.authPass }); } catch (e) {} if (r.ok) this.startCustomer(); else this.authError = r.msg || 'Clave incorrecta'; return; }
if (this.cust) {
const h = await this.custHash(this.cust.phone, this.authPass); if (this.cust.pass === h || this.cust.pass === this.authPass) { this.cust.pass = h; this.saveCustLocal(); this.startCustomer(); } else { this.authError = 'Clave incorrecta'; }
} else if (this.authPass === '1234') { this.authView = 'custProfile'; this.authError = ''; }
else { this.authError = 'Clave incorrecta'; }
},
custHash(ph, p) { return this.sha('cust:' + ph + ':' + p).then(x => 'h:' + x); },
async custCreate() {
this.authError = '';
const f = this.custForm;
const phone = String(f.phone).replace(/\D/g, '');
if (!f.name.trim()) { this.authError = 'Escribe tu nombre'; return; }
if (phone.length < 8) { this.authError = 'Escribe un celular válido (mín. 8 dígitos)'; return; }
this.cust = { name: f.name.trim(), phone: phone, pass: '', address: (f.address || '').trim(), photo: f.photo || '' };
try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
if (window.FB.SECURE) { let r = {}; try { r = await window.FB.api('cust', { phone: phone, pass: f.pass || '', name: this.cust.name }); } catch (e) {} if (!r.ok) { this.cust = null; try { localStorage.removeItem('sabor_customer'); } catch (e) {} this.authError = r.msg || 'No se pudo crear la cuenta'; return; } }
this.startCustomer();
this.registerReferral(f.ref); f.ref = '';
},
resetPhone: '',
showCheckout: false, payMethod: '', paidWith: '', proofData: '', proofName: '', checkoutMsg: '', showMyOrders: false,
showProof: false, proofView: { loading: false, err: '', data: '', name: '' }, etaInputs: {},
statusLabel(s) { return { pending: 'Esperando confirmación', confirmed: 'En preparación', on_the_way: 'En camino', delivered: 'Entregado', rejected: 'Rechazado' }[s] || s; },
payLabel(o) { return o.payMethod === 'cash' ? 'Efectivo' : (o.payMethod === 'transfer' ? 'Transferencia' : 'No indicado'); },
async markPaid(o) {
try { await window.FB.updateOrder(o.id, { paid: true, paidAt: Date.now() }); this.showNotification('Pago confirmado'); } catch (e) { this.showNotification('No se pudo confirmar. Revisa Internet'); }
},
async viewProof(o) {
this.proofView = { loading: true, err: '', data: '', name: '' }; this.showProof = true;
if (!o.proofId) { this.proofView = { loading: false, err: 'Este pedido no tiene comprobante', data: '', name: '' }; return; }
try {
const p = await window.FB.getProof(o.proofId);
this.proofView = p ? { loading: false, err: '', data: p.data, name: p.name } : { loading: false, err: 'No se encontró el comprobante', data: '', name: '' };
} catch (e) { this.proofView = { loading: false, err: 'No se pudo cargar. Revisa Internet', data: '', name: '' }; }
},
async updateEta(o) {
const m = parseInt(this.etaInputs[o.id] !== undefined ? this.etaInputs[o.id] : (o.prepMinutes || 15));
if (!m || m < 1 || m > 180) { this.showNotification('Escribe minutos entre 1 y 180'); return; }
try { await window.FB.updateOrder(o.id, { prepMinutes: m, etaAt: Date.now() + m * 60000 }); this.showNotification('Tiempo actualizado: ' + m + ' min'); } catch (e) { this.showNotification('No se pudo actualizar. Revisa Internet'); }
},
async markDelivered(o) {
try { const deliveredAt=Date.now(); const m=this.merchants.find(x=>x.id===o.merchantId); const pct=Number(o.merchantCommissionPct ?? (m&&m.commissionPct))||0; await window.FB.updateOrder(o.id, { status: 'delivered', deliveredAt, platformCommission:Number(o.total||0)*pct/100, weeklyFeeStatus:'accrued', commissionPct:pct }); this.showNotification('Pedido entregado'); } catch (e) { this.showNotification('No se pudo marcar. Revisa Internet'); }
},
// ===================== REPARTIDOR =====================
// ===== Cuentas: Google, recuperación, ajustes =====
gUser: null, gForm: { phone: '', address: '' }, recKind: 'customer', recKey: '', recCode: '', recNew1: '', recNew2: '', recMsg: '', resets: [], recShown: null, sellerTemp: '',
showSettings: false, setF: { name: '', phone: '', address: '', photo: '', cur: '', new1: '', new2: '', msg: '' },
get pendingResets() { return this.resets.filter(r => r.status === 'pending').sort((a, b) => a.at - b.at); },
genCode() { const al = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', a = crypto.getRandomValues(new Uint8Array(6)); return Array.from(a, x => al[x % al.length]).join(''); },
saveCustLocal() { try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {} },
custSyncProfile() {
const c = this.cust; if (!c || !window.FB) return;
window.FB.setCustomer(c.phone, { name: c.name, phone: c.phone, address: c.address || '', photo: c.photo || '', email: c.email || '', uid: c.uid || '', gps: this.custGps || null, updatedAt: Date.now() }).catch(() => {});
},
googleErrMsg(e) {
  const c = String((e && e.code) || '');
  if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request' || c === 'auth/user-cancelled') return 'Cancelaste el inicio con Google. Puedes intentarlo otra vez.';
  if (c === 'auth/unauthorized-domain') return 'Google no está autorizado en este sitio. Administrador: agrega este dominio en Firebase → Authentication → Configuración → Dominios autorizados.';
  if (c === 'auth/operation-not-allowed') return 'El acceso con Google está apagado. Administrador: actívalo en Firebase → Authentication → Método de acceso → Google.';
  if (c === 'auth/network-request-failed') return 'Sin conexión. Revisa tu Internet e intenta otra vez.';
  if (c === 'auth/operation-not-supported-in-this-environment' || c === 'auth/web-storage-unsupported') return 'Google no funciona abriendo el archivo directo. Abre Golosa desde su dirección web (https) en Chrome, o crea tu cuenta con nombre y celular.';
  if (c === 'auth/popup-blocked') return 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta otra vez.';
  return 'No se pudo entrar con Google' + (c ? ' (' + c.replace('auth/', '') + ')' : '') + '. Puedes crear tu cuenta con nombre, celular y foto.';
},
async googleEnter() {
  this.authError = '';
  let g; try { g = await window.FB.googleSignIn(); } catch (e) { console.error('google', e); this.authError = this.googleErrMsg(e); return; }
  if (!g) return; // se abrió la redirección de Google; al volver se completa solo
  return this.googleAfter(g);
},
async googleAfter(g) {
  let prof = null; try { prof = await window.FB.findCustomerByUid(g.uid); } catch (e) {}
  if (prof) { this.cust = { name: prof.name, phone: prof.phone, pass: '', address: prof.address || '', photo: prof.photo || g.photo, email: g.email, uid: g.uid }; this.saveCustLocal(); this.startCustomer(); return; }
  this.gUser = g; this.gForm = { phone: '', address: '' }; this.authView = 'custGoogle';
},
async googleFinish() {
const g = this.gUser, ph = String(this.gForm.phone).replace(/\D/g, '');
if (!g) { this.goAuth('custLogin'); return; }
if (ph.length < 8) { this.authError = 'Escribe un celular válido'; return; }
let ex = null; try { ex = await window.FB.getCustomer(ph); } catch (e) {}
if (ex && ex.uid && ex.uid !== g.uid) { this.authError = 'Ese celular ya está registrado en otra cuenta'; return; }
this.cust = { name: (ex && ex.name) || g.name, phone: ph, pass: '', address: (this.gForm.address || '').trim() || (ex && ex.address) || '', photo: (ex && ex.photo) || g.photo || '', email: g.email, uid: g.uid };
this.saveCustLocal(); this.authError = ''; this.startCustomer();
},
async recoverRequest() {
this.recMsg = '';
const kind = this.recKind, key = kind === 'rider' ? this.riderNorm(this.recKey) : String(this.recKey).replace(/\D/g, '');
if (!key) { this.recMsg = 'Escribe tu ' + (kind === 'rider' ? 'número de usuario' : 'celular'); return; }
try {
if (window.FB.SECURE) { const r = await window.FB.api('reqReset', { kind: kind, key: key }); this.recMsg = r.ok ? '✅ Solicitud enviada. Cuando te manden la clave temporal vuelve aquí.' : (r.msg || 'No se pudo enviar'); return; }
if (kind === 'customer' && await window.FB.sendCustomerReset(key)) { this.recMsg = '✅ Te enviamos un enlace a tu correo para crear una clave nueva. Revisa también Spam.'; return; }
await window.FB.addReset(kind + '_' + key, { kind: kind, key: key, name: (kind === 'rider' ? 'Repartidor ' : 'Cliente ') + key, phone: kind === 'rider' ? '' : key, status: 'pending', at: Date.now() });
this.recMsg = '✅ Solicitud enviada. El administrador te contactará.';
} catch (e) { this.recMsg = 'No se pudo enviar. Revisa Internet'; }
},
async recoverUse() {
const key = String(this.recKey).replace(/\D/g, ''), code = this.recCode.trim().toUpperCase();
if (!key || !code) { this.recMsg = 'Escribe tu celular y la clave temporal'; return; }
if (this.recNew1.length < 4 || this.recNew1 === '1234') { this.recMsg = 'Crea una clave de 4 o más caracteres (distinta de 1234)'; return; }
if (this.recNew1 !== this.recNew2) { this.recMsg = 'Las claves nuevas no coinciden'; return; }
if (window.FB.SECURE) { let q = {}; try { q = await window.FB.api('useReset', { key: key, code: code, pass: this.recNew1 }); } catch (e) {} if (!q.ok) { this.recMsg = 'Clave temporal incorrecta o vencida'; return; } const pf = q.profile; this.cust = { name: pf.name, phone: key, pass: await this.custHash(key, this.recNew1), address: pf.address || '', photo: pf.photo || '', email: pf.email || '', uid: pf.uid || '' }; this.saveCustLocal(); this.recCode = ''; this.recNew1 = ''; this.recNew2 = ''; this.recMsg = ''; this.startCustomer(); return; }
let r, prof; try { r = await window.FB.getReset('customer_' + key); prof = await window.FB.getCustomer(key); } catch (e) { this.recMsg = 'No se pudo conectar. Revisa Internet'; return; }
if (!r || r.status !== 'ready' || !r.tempHash || r.tempHash !== await this.sha('rec:' + key + ':' + code) || Date.now() - (r.readyAt || 0) > 48 * 3600000 || !prof) { this.recMsg = 'Clave temporal incorrecta o vencida'; return; }
this.cust = { name: prof.name, phone: key, pass: await this.custHash(key, this.recNew1), address: prof.address || '', photo: prof.photo || '', email: prof.email || '', uid: prof.uid || '' };
this.saveCustLocal(); window.FB.updateReset('customer_' + key, { status: 'used', usedAt: Date.now(), tempHash: '' }).catch(() => {});
this.recCode = ''; this.recNew1 = ''; this.recNew2 = ''; this.recMsg = ''; this.startCustomer();
},
async resetGenerate(r) {
const ph = String(r.phone || (r.kind === 'customer' ? r.key : '')).replace(/\D/g, ''), full = ph.length === 8 ? '504' + ph : ph;
if (full) window.open('https://wa.me/' + full + '?text=' + encodeURIComponent('Golosa: recibimos tu solicitud de acceso.'), '_blank');
try { await window.FB.updateReset(r.id, { status: 'done', doneAt: Date.now() }); this.showNotification('Solicitud atendida'); } catch (e) { this.showNotification('No se pudo actualizar. Revisa Internet'); }
},
async sellerHashNow() { try { const a = await window.FB.getAuthCfg(); return (a && a.sellerHash) || this.SELLER_HASH; } catch (e) { return this.SELLER_HASH; } },
async sellerResetTemp() { const c = this.genCode(); try { await window.FB.setAuthCfg({ sellerHash: await this.sha(c) }); this.sellerTemp = c; } catch (e) { this.showNotification('No se pudo generar. Revisa Internet'); } },
openSettings() {
const c = this.cust || {}, f = { cur: '', new1: '', new2: '', msg: '' };
this.setF = this.role === 'customer' ? Object.assign(f, { name: c.name || '', phone: c.phone || '', address: c.address || '', photo: c.photo || '' }) : Object.assign(f, { name: this.cfg.sellerDisplay || this.sellerName || '', phone: '', address: '', photo: this.cfg.sellerPhoto || '' });
this.showSettings = true;
},
async custPhotoPick(ev) { const f = ev.target.files && ev.target.files[0]; if (f) this.custForm.photo = await this.imgData(f, 160, 14000); },
async setPhotoPick(ev) { const f = ev.target.files && ev.target.files[0]; if (f) this.setF.photo = await this.imgData(f, 160, 14000); },
async saveSettings() {
const f = this.setF; f.msg = '';
if (!f.name.trim()) { f.msg = 'Escribe tu nombre'; return; }
const wantsPass = !!(f.cur || f.new1 || f.new2);
if (this.role === 'customer') {
const old = this.cust.phone, ph = String(f.phone).replace(/\D/g, '');
if (ph.length < 8) { f.msg = 'Escribe un celular válido'; return; }
if (ph !== old) { let ex = null; try { ex = await window.FB.getCustomer(ph); } catch (e) {} if (ex && ex.uid !== this.cust.uid) { f.msg = 'Ese número ya está registrado'; return; } }
if (wantsPass) {
if (this.cust.pass !== f.cur && this.cust.pass !== await this.custHash(this.cust.phone, f.cur)) { f.msg = 'La clave actual no coincide'; return; }
if (f.new1.length < 4 || f.new1 === '1234') { f.msg = 'La clave nueva debe tener 4 o más caracteres (distinta de 1234)'; return; }
if (f.new1 !== f.new2) { f.msg = 'Las claves nuevas no coinciden'; return; }
this.cust.pass = await this.custHash(ph, f.new1);
}
Object.assign(this.cust, { name: f.name.trim(), phone: ph, address: f.address.trim(), photo: f.photo || '' });
this.saveCustLocal(); this.custSyncProfile(); this.showSettings = false;
if (ph !== old) { this.showNotification('Número cambiado. Vuelve a entrar con el nuevo'); this.logout(); } else this.showNotification('Ajustes guardados ✅');
return;
}
try {
if (wantsPass) {
if (this.v2Auth !== 'fb' && (window.FB.SECURE ? !(await window.FB.api('login', { kind: 'seller', pass: f.cur })).ok : await this.sha(f.cur) !== await this.sellerHashNow())) { f.msg = 'La clave actual no coincide'; return; }
if (f.new1.length < (this.v2Auth === 'fb' ? 6 : 4)) { f.msg = 'La clave nueva debe tener al menos ' + (this.v2Auth === 'fb' ? 6 : 4) + ' caracteres'; return; }
if (f.new1 !== f.new2) { f.msg = 'Las claves nuevas no coinciden'; return; }
if (this.v2Auth === 'fb') { try { await window.FB.changeMyPassword(f.cur, f.new1); } catch (e) { f.msg = 'La clave actual no coincide'; return; } } else await window.FB.setAuthCfg({ sellerHash: await this.sha(f.new1) });
}
await this.v2SaveSellerProfile(f);
this.showSettings = false; this.showNotification('Ajustes guardados ✅');
} catch (e) { f.msg = 'No se pudo guardar. Revisa Internet'; }
},
// ===== fin cuentas =====
// ===== Dinero: envío, ganancias, cartera =====
cfg: { shipFee: 0, riderPay: 0, cycleStart: 0, sellerAccounts: [] }, cfgForm: { shipFee: 0, riderPay: 0 }, payments: [], payView: null,
payForm: { riderId: '', type: 'seller_to_rider', amount: '', receipt: '', msg: '' }, riderRemit: { amount: '', receipt: '', msg: '' },
acctForm: { bank: '', holder: '', number: '' }, acctMsg: '', riderAcct: { bank: '', holder: '', number: '', msg: '' },
riderDoc: null, riderEdit: { name: '', phone: '', photo: '' },
startConfig() {
if (!window.FB) return;
this.unsubs.push(window.FB.watchConfig(c => {
this.cfg = this.v2Overlay(Object.assign({ shipFee: 0, riderPay: 0, cycleStart: 0, sellerAccounts: [] }, c || {}));
if ((this.role === 'seller' || this.role === 'admin') && (!this.cfg.cycleStart || Date.now() - this.cfg.cycleStart >= 60 * 86400000)) window.FB.setConfig({ cycleStart: Date.now() }).catch(() => {});
}));
},
get shipFee() { return Number(this.cfg.shipFee) || 0; },
get grandTotal() { return this.cartTotal + this.shipFee + (Number(this.tip) || 0); },
gt(o) { return o.grandTotal != null ? o.grandTotal : (o.total || 0); },
riderPayOf(o) { return o.riderPay != null ? Number(o.riderPay) : (Number(this.cfg.riderPay) || 0); },
riderBal(id) {
const del = this.orders.filter(o => o.status === 'delivered' && o.riderId === id), pays = this.payments.filter(p => p.riderId === id);
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0), td = new Date().toDateString();
const d0 = new Date(); d0.setHours(0, 0, 0, 0); const mon = d0.getTime() - ((d0.getDay() + 6) % 7) * 86400000;
const when = o => o.deliveredAt || o.createdAt, tr = del.filter(o => o.payMethod !== 'cash'), cash = del.filter(o => o.payMethod === 'cash');
const today = del.filter(o => new Date(when(o)).toDateString() === td);
return {
today: sum(today, o => this.riderPayOf(o)), todayCount: today.length,
sellerOwes: Math.max(0, sum(tr, o => this.riderPayOf(o)) - sum(pays.filter(p => p.type === 'seller_to_rider'), p => p.amount)),
owesSeller: Math.max(0, sum(cash, o => this.gt(o) - this.riderPayOf(o)) - sum(pays.filter(p => p.type === 'rider_to_seller'), p => p.amount)),
weekPending: sum(tr.filter(o => when(o) >= mon), o => this.riderPayOf(o))
};
},
get riderStats() { return this.riderBal(this.riderId); },
get cycleDay() { return this.cfg.cycleStart ? Math.min(60, Math.floor((Date.now() - this.cfg.cycleStart) / 86400000) + 1) : 1; },
get doneOrders() { return this.orders.filter(o => o.status === 'delivered' && (o.deliveredAt || o.createdAt) >= (this.cfg.cycleStart || 0)).sort((a, b) => (b.deliveredAt || b.createdAt) - (a.deliveredAt || a.createdAt)); },
openWallet() { this.cfgForm = { shipFee: this.cfg.shipFee || 0, riderPay: this.cfg.riderPay || 0 }; this.activeTab = 'wallet'; },
async saveCfg() { try { await window.FB.setConfig({ shipFee: Math.max(0, Number(this.cfgForm.shipFee) || 0), riderPay: Math.max(0, Number(this.cfgForm.riderPay) || 0) }); this.showNotification('Costos guardados'); } catch (e) { this.showNotification('No se pudo guardar. Revisa Internet'); } },
async setRiderPay(o, v) { try { await window.FB.updateOrder(o.id, { riderPay: Math.max(0, Number(v) || 0) }); this.showNotification('Pago del repartidor actualizado'); } catch (e) { this.showNotification('No se pudo cambiar'); } },
imgData(file, max, maxChars) {
return window.gxPhoto.upload(file).catch(e => { this.showNotification(e.message); return ''; });
},
async pickReceipt(ev, target) { const f = ev.target.files && ev.target.files[0]; if (f) target.receipt = await this.imgData(f, 900, 110000); },
async savePayment(rid, rname, type, form) {
const amount = Number(form.amount);
if (!(amount > 0)) { form.msg = 'Escribe la cantidad en números'; return false; }
if (!form.receipt) { form.msg = 'Adjunta la foto del recibo de pago'; return false; }
try { await window.FB.addPayment({ riderId: rid, riderName: rname, type: type, amount: amount, receipt: form.receipt, merchantId: this.role === 'seller' ? window.FB.getScope().merchantId : '', at: Date.now(), by: this.role === 'rider' ? this.riderName : (this.sellerName || 'Vendedora') }); form.amount = ''; form.receipt = ''; form.msg = ''; this.showNotification('Pago registrado ✅'); return true; }
catch (e) { form.msg = 'No se pudo guardar. Revisa Internet'; return false; }
},
async sellerPay() { const r = this.riders.find(x => x.id === this.payForm.riderId); if (!r) { this.payForm.msg = 'Elige un repartidor'; return; } await this.savePayment(r.id, r.name, this.payForm.type, this.payForm); },
async riderRemitSend() { await this.savePayment(this.riderId, this.riderName, 'rider_to_seller', this.riderRemit); },
async addSellerAcct() {
const a = this.acctForm, l = (this.cfg.sellerAccounts || []).slice();
if (!a.bank.trim() || !a.holder.trim() || !a.number.trim()) { this.acctMsg = 'Completa banco, titular y número'; return; }
if (l.length >= 5) { this.acctMsg = 'Máximo 5 cuentas'; return; }
l.push({ bank: a.bank.trim(), holder: a.holder.trim(), number: a.number.trim() });
try { await this.v2SaveAccts(l); this.acctForm = { bank: '', holder: '', number: '' }; this.acctMsg = ''; } catch (e) { this.acctMsg = 'No se pudo guardar'; }
},
async removeSellerAcct(i) { const l = (this.cfg.sellerAccounts || []).slice(); l.splice(i, 1); try { await this.v2SaveAccts(l); } catch (e) {} },
async riderAddAcct() {
const a = this.riderAcct, l = ((this.riderDoc && this.riderDoc.accounts) || []).slice();
if (!a.bank.trim() || !a.holder.trim() || !a.number.trim()) { a.msg = 'Completa banco, titular y número'; return; }
if (l.length >= 5) { a.msg = 'Máximo 5 cuentas'; return; }
l.push({ bank: a.bank.trim(), holder: a.holder.trim(), number: a.number.trim() });
try { await window.FB.updateRider(this.riderId, { accounts: l }); this.riderAcct = { bank: '', holder: '', number: '', msg: '' }; } catch (e) { a.msg = 'No se pudo guardar'; }
},
async riderRemoveAcct(i) { const l = ((this.riderDoc && this.riderDoc.accounts) || []).slice(); l.splice(i, 1); try { await window.FB.updateRider(this.riderId, { accounts: l }); } catch (e) {} },
riderEditLoad() { const d = this.riderDoc || {}; this.riderEdit = { name: d.name || this.riderName, phone: d.phone || this.riderPhone, photo: d.photo || '' }; },
async riderPhotoPick(ev) { const f = ev.target.files && ev.target.files[0]; if (f) this.riderEdit.photo = await this.imgData(f, 160, 14000); },
async riderSaveProfile() {
const e = this.riderEdit; if (!e.name.trim()) { this.showNotification('Escribe tu nombre'); return; }
try { await window.FB.updateRider(this.riderId, { name: e.name.trim(), phone: e.phone.trim(), photo: e.photo || '' }); this.riderName = e.name.trim(); this.riderPhone = e.phone.trim(); this.showNotification('Perfil guardado ✅'); }
catch (er) { this.showNotification('No se pudo guardar. Revisa Internet'); }
},
// ===== fin dinero =====
VEHICLE_LIST: VEHICLE_LIST,
intro: true,
riders: [], riderForm: { name: '', phone: '', id: '', pass: '', zone:'Comayagüela' }, riderCreated: null, riderMsg: '', assignSel: {},
riderUser: '', riderDev: null, riderPin: '', riderPinTries: 0, riderPending: null, riderNew1: '', riderNew2: '', riderOld: '', riderPinNew: '', riderSecMsg: '', showRiderSec: false,
riderId: '', riderName: '', riderPhone: '', riderVehicle: 'moto', riderTab: 'home', riderOnline: true, riderBusy: false, riderPos: null, riderGpsErr: '',
custGps: null, custGpsMsg: '', custOutOfZone: false, custDistKm: 0,
showTrack: false, trackInline: false, trackDestMode: 'customer', merchantLocText: '', merchantGpsBusy: false, trackMode: 'customer', trackOrder: null, trackMe: null, trackFollow: true, trackRoute: null,
vehicleByKey(k) { return VEHICLE_LIST.find(v => v.key === k) || VEHICLE_LIST[0]; },
vehicleOf(o) { return this.vehicleByKey(o && o.vehicle); },
vehIcon(o) { return o && o.vehicle ? this.vehicleByKey(o.vehicle).icon : '🛵'; },
vehVerb(o) { return o && o.vehicle ? this.vehicleByKey(o.vehicle).verb : 'va en camino'; },

// ---------- ADMIN: gestión de repartidores ----------
riderNorm(x) { return String(x || '').trim().toLowerCase(); },
riderHash(id, pass) { return this.sha('rider:' + id + ':' + pass); },
nextRiderId() { const n = this.riders.map(r => parseInt(r.id)).filter(x => !isNaN(x)); return String(Math.max(1000, ...n) + 1); },
genPass() { return String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); },
riderShareText(c) { return 'Hola ' + c.name + ', este es tu acceso de repartidor de Golosa. Usuario: ' + c.id + ' · Clave temporal: ' + c.pass + '. Al entrar por primera vez te pedirá crear tu propia contraseña.'; },
async toggleRider(r) { try { await window.FB.updateRider(r.id, { active: r.active === false }); } catch (e) { this.showNotification('No se pudo cambiar. Revisa Internet'); } },
async removeRider(r) {
if (!window.confirm('¿Eliminar a ' + r.name + '? Ya no podrá entrar a la app.')) return;
try { await window.FB.deleteRider(r.id); this.showNotification('Repartidor eliminado'); } catch (e) { this.showNotification('No se pudo eliminar. Revisa Internet'); }
},

// ---------- VENDEDORA: despachar ----------
get activeRiders() { return this.gvCan('repartidores_disponibles') ? this.riders.filter(r => r.active !== false) : []; },
riderBusyCount(id) { return this.orders.filter(o => o.riderId === id && (o.status === 'confirmed' || o.status === 'on_the_way')).length; },
async assignRider(o) {
const r = this.riders.find(x => x.id === this.assignSel[o.id]);
if (!r) { this.showNotification('Elige un repartidor'); return; }
try { await window.FB.updateOrder(o.id, { riderId: r.id, riderName: r.name, riderPhone: r.phone || '', assignedAt: Date.now(), assignedBy: this.sellerName }); this.showNotification('Pedido asignado a ' + r.name); }
catch (e) { this.showNotification('No se pudo asignar. Revisa Internet'); }
},
async unassignRider(o) {
try { await window.FB.updateOrder(o.id, { riderId: null, riderName: null, riderPhone: null, assignedAt: null }); this.showNotification('Asignación quitada'); }
catch (e) { this.showNotification('No se pudo quitar. Revisa Internet'); }
},

// ---------- REPARTIDOR: acceso ----------
riderLoadDev() {
try { this.riderDev = JSON.parse(localStorage.getItem(RIDER.devKey) || 'null'); } catch (e) { this.riderDev = null; }
this.riderUser = this.riderDev ? this.riderDev.id : ''; this.riderPin = ''; this.riderPinTries = 0;
},
riderDevSave(f) { this.riderDev = Object.assign({}, this.riderDev || {}, f); try { localStorage.setItem(RIDER.devKey, JSON.stringify(this.riderDev)); } catch (e) {} },
async riderLoginPin() {
const d = this.riderDev; if (!d || !d.pinHash) return;
if (this.riderPinTries >= 5) { this.authError = 'Demasiados intentos. Entra con tu contraseña.'; return; }
if (await this.sha('pin:' + d.id + ':' + this.riderPin) !== d.pinHash) { this.riderPinTries++; this.authError = 'Código incorrecto'; return; }
this.authError = ''; await this.riderResume(d.id);
},
async riderLoginBio() {
const d = this.riderDev; if (!d || !d.credId) return;
try {
await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: this.unb64(d.credId) }], userVerification: 'required', timeout: 60000 } });
} catch (e) { this.authError = 'No se pudo verificar. Usa tu código o contraseña.'; return; }
this.authError = ''; await this.riderResume(d.id);
},
riderStartSession(prof) {
if (window.FB && window.FB.setScope) window.FB.setScope({ role: this.v2Auth === 'fb' ? 'rider' : 'legacy', riderId: prof.id });
this.riderId = prof.id; this.riderName = prof.name; this.riderPhone = prof.phone || '';
const same = this.riderDev && this.riderDev.id === prof.id;
this.riderDevSave({ id: prof.id, name: prof.name, credId: same ? (this.riderDev.credId || '') : '', pinHash: same ? (this.riderDev.pinHash || '') : '' });
this.showRiderSec = !(this.riderDev.credId || this.riderDev.pinHash);
this.role = 'rider'; this.authError = ''; this.authPass = ''; this.riderTab = 'home'; this.riderSecMsg = '';
this.startRider();
},
async riderEnableBio() {
try {
const cred = await navigator.credentials.create({ publicKey: {
challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Golosa' },
user: { id: new TextEncoder().encode('rider-' + this.riderId), name: 'rider-' + this.riderId, displayName: this.riderName },
pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
this.riderDevSave({ credId: this.b64(cred.rawId) }); this.riderSecMsg = '✅ Huella / patrón activado en este teléfono';
} catch (e) { this.riderSecMsg = 'No se pudo activar. El teléfono debe tener huella o patrón configurado'; }
},
async riderSavePin() {
if (!/^\d{4,6}$/.test(this.riderPinNew)) { this.riderSecMsg = 'El código debe tener de 4 a 6 números'; return; }
this.riderDevSave({ pinHash: await this.sha('pin:' + this.riderId + ':' + this.riderPinNew) });
this.riderPinNew = ''; this.riderSecMsg = '✅ Código guardado. Ya puedes entrar con él en este teléfono';
},
riderForget() { try { localStorage.removeItem(RIDER.devKey); } catch (e) {} this.riderDev = { id: this.riderId, name: this.riderName, credId: '', pinHash: '' }; this.riderSecMsg = 'Se quitaron la huella y el código de este teléfono'; },

// ---------- REPARTIDOR: pedidos y GPS ----------
startRider() {
this.stopSubs();
try { this.riderVehicle = localStorage.getItem('golosa_rider_vehicle') || 'moto'; } catch (e) {}
if (!VEHICLE_LIST.some(v => v.key === this.riderVehicle)) this.riderVehicle = 'moto';
try { this.audioCtx = this.audioCtx || new (window.AudioContext || window.webkitAudioContext)(); this.audioCtx.resume(); } catch (e) {}
RIDER.seen = null;
if (window.FB) this.unsubs.push(window.FB.watchRider(this.riderId, p => {
this.riderDoc = p || null;
if (!p || p.active === false) { this.showNotification('El administrador desactivó tu usuario'); this.logout(); }
}));
this.startConfig(); if (window.FB) this.unsubs.push(window.FB.watchPayments(this.riderId, l => { this.payments = l; }));
if (window.FB) this.unsubs.push(window.FB.watchOrders(list => {
this.orders = list;
const ids = new Set(this.riderQueue.map(o => o.id + ':' + (o.riderId || '')));
if (RIDER.seen) {
const fresh = this.riderQueue.filter(o => !RIDER.seen.has(o.id + ':' + (o.riderId || '')));
if (fresh.length) {
this.showNotification(fresh.some(o => o.riderId) ? '📌 La vendedora te asignó un pedido' : '🛵 Nuevo pedido disponible');
this.playTone(); try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
}
}
RIDER.seen = ids;
if (this.riderOnline || this.riderMine.length > 0) this.riderStartGps(); else this.riderStopGps();
if (this.showTrack && this.trackMode === 'rider') this.riderMapPush();
}));
},
get riderAssigned() { return this.orders.filter(o => o.status === 'confirmed' && o.riderId && o.riderId === this.riderId).sort((a, b) => (a.assignedAt || 0) - (b.assignedAt || 0)); },
get riderAvailable() { return this.orders.filter(o => o.status === 'confirmed' && !o.riderId).sort((a, b) => (a.confirmedAt || a.createdAt) - (b.confirmedAt || b.createdAt)); },
get riderQueue() { return this.riderAssigned.concat(this.riderAvailable); },
get riderMine() { return this.orders.filter(o => o.status === 'on_the_way' && o.riderId && o.riderId === this.riderId).sort((a, b) => (a.acceptedAt || 0) - (b.acceptedAt || 0)); },
get riderDoneToday() { const t = new Date().toDateString(); return this.orders.filter(o => o.status === 'delivered' && o.riderId && o.riderId === this.riderId && new Date(o.deliveredAt || o.createdAt).toDateString() === t).length; },
riderToggleOnline() {
this.riderOnline = !this.riderOnline;
try { if(this.riderId && window.FB.updateRider) window.FB.updateRider(this.riderId,{online:this.riderOnline,onlineUpdatedAt:Date.now()}).catch(()=>{}); } catch(e) {}
if (this.riderOnline) {
this.showNotification('🟢 Estás En línea y listo para recibir pedidos');
this.riderStartGps();
} else {
this.showNotification('⚪ Cambiaste a Fuera de línea');
if (this.riderMine.length === 0) this.riderStopGps();
}
},
get riderTotalDone() {
return this.orders.filter(o => o.status === 'delivered' && o.riderId && o.riderId === this.riderId).length;
},
get riderRecentDelivered() {
return this.orders
.filter(o => o.status === 'delivered' && o.riderId && o.riderId === this.riderId)
.sort((a, b) => (b.deliveredAt || b.createdAt) - (a.deliveredAt || a.createdAt))
.slice(0, 10);
},
get riderRating() {
const rated = this.orders.filter(o => o.riderId === this.riderId && Number(o.rating) > 0);
if (!rated.length) return '4.9';
return (rated.reduce((a, o) => a + Number(o.rating), 0) / rated.length).toFixed(1);
},
riderPayText(o) {
if (o.payMethod === 'cash') return '💵 Cobrar al cliente: ' + this.formatMoney(this.gt(o)) + ' (productos ' + this.formatMoney(o.total) + ' + envío ' + this.formatMoney(o.shipFee || 0) + ') · Paga con ' + this.formatMoney(o.paidWith) + ' · Cambio: ' + this.formatMoney(o.change) + ' · Tu pago: ' + this.formatMoney(this.riderPayOf(o)) + ' (te lo quedas del cobro)';
if (o.payMethod === 'transfer') return '🏦 Ya pagado por transferencia, no cobres. Tu pago: ' + this.formatMoney(this.riderPayOf(o)) + ' (pendiente, se paga cada semana)';
return 'Método de pago no indicado';
},
navUrl(o) { return this.mapsLink(o && o.custLat, o && o.custLng, o && o.address); },
wazeUrl(o) { return this.wazeLink(o && o.custLat, o && o.custLng, o && o.address); },
riderSetVehicle(k) {
this.riderVehicle = k;
try { localStorage.setItem('golosa_rider_vehicle', k); } catch (e) {}
this.riderMine.forEach(o => { window.FB.updateOrder(o.id, { vehicle: k }).catch(() => {}); });
},
riderGetPos() {
return new Promise((resolve, reject) => {
if (!navigator.geolocation) { reject({ code: 0 }); return; }
navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 });
});
},
riderStartGps() {
if (RIDER.watchId !== null) return;
if (!navigator.geolocation) { this.riderGpsErr = 'Este dispositivo no tiene GPS'; return; }
this.riderGpsErr = '';
RIDER.last = null;
RIDER.watchId = navigator.geolocation.watchPosition(
p => this.riderOnPos(p),
e => { this.riderGpsErr = e && e.code === 1 ? 'Permiso de ubicación denegado' : (e && e.code === 3 ? 'Señal GPS lenta, reintentando...' : 'No se pudo leer el GPS'); },
{ enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
);
this.riderWake();
if (!RIDER.visBound) { RIDER.visBound = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && RIDER.watchId !== null) this.riderWake(); }); }
},
riderStopGps() {
if (RIDER.watchId !== null) { try { navigator.geolocation.clearWatch(RIDER.watchId); } catch (e) {} RIDER.watchId = null; }
try { if (RIDER.wake) { RIDER.wake.release(); RIDER.wake = null; } } catch (e) {}
RIDER.last = null; this.riderPos = null;
},
async riderWake() {
try { if ('wakeLock' in navigator && !RIDER.wake) { RIDER.wake = await navigator.wakeLock.request('screen'); RIDER.wake.addEventListener('release', () => { RIDER.wake = null; }); } } catch (e) {}
},
async riderDeliverFromMap() { const o = this.trackOrder; if (!o) return; await this.riderDeliver(o); this.closeTrack(); },
riderLogout() {
if (this.riderMine.length > 0 && !window.confirm('Tienes entregas en curso. Si sales, dejarás de compartir tu ubicación. ¿Salir de todos modos?')) return;
this.logout();
},
riderCleanup() { this.riderStopGps(); RIDER.seen = null; RIDER.cprev = null; this.riderGpsErr = ''; this.riderTab = 'avail'; this.riderPending = null; this.riderPin = ''; this.riderOld = ''; this.riderNew1 = ''; this.riderNew2 = ''; this.riderSecMsg = ''; this.riderId = ''; },
distM(la1, lo1, la2, lo2) {
const R = 6371000, r = x => x * Math.PI / 180, dLa = r(la2 - la1), dLo = r(lo2 - lo1);
const a = Math.sin(dLa / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(dLo / 2) ** 2;
return 2 * R * Math.asin(Math.sqrt(a));
},

// ---------- CLIENTE: GPS y rastreo ----------
custGetGps(isRetry) {
  this.custGpsMsg = ''; this.custOutOfZone = false;
  const manual = ' Puedes continuar tu pedido escribiendo la dirección manualmente.';
  const offline = (typeof navigator.onLine === 'boolean' && !navigator.onLine) ? 'Sin conexión a Internet. ' : '';
  if (!navigator.geolocation) { this.custGps = null; this.custGpsMsg = 'Este dispositivo no tiene GPS.' + manual; return; }
  const ok = p => {
    this.custGps = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; this.custGpsMsg = '';
    this.custCheckCoverage();
  };
  const fail = e => {
    const c = e && e.code;
    if ((c === 2 || c === 3) && !isRetry) {
      // segundo intento con menor precisión (red/wifi), útil cuando el GPS no tiene señal
      navigator.geolocation.getCurrentPosition(ok, e2 => {
        this.custGps = null;
        this.custGpsMsg = offline + (e2 && e2.code === 3 ? 'La ubicación tardó demasiado.' : 'No se pudo determinar tu ubicación (sin señal de GPS o red).') + ' Toca «Actualizar» para reintentar.' + manual;
      }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
      return;
    }
    this.custGps = null;
    this.custGpsMsg = c === 1
      ? 'Permiso de ubicación denegado. Actívalo en los ajustes si quieres que el repartidor te encuentre mejor.' + manual
      : offline + 'No se pudo obtener tu ubicación. Toca «Actualizar» para reintentar.' + manual;
  };
  navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
},
coverageCfg() {
  const c = this.cfg || {}; const n = (v, d) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v))) ? d : Number(v);
  return { lat: n(c.coverLat, 14.0723), lng: n(c.coverLng, -87.1921), km: n(c.coverKm, 15) };
},
custCheckCoverage() {
  if (!this.custGps) { this.custOutOfZone = false; return; }
  const cv = this.coverageCfg();
  const d = this.distM(cv.lat, cv.lng, this.custGps.lat, this.custGps.lng) / 1000;
  this.custDistKm = Math.round(d * 10) / 10; this.custOutOfZone = d > cv.km;
},
get trackableOrder() { return this.myOrders.find(o => o.status === 'on_the_way' || (o.status === 'confirmed' && o.riderId)) || null; },
custNotifyRider(list) {
const prev = RIDER.cprev;
if (prev) list.forEach(o => {
const b = prev[o.id]; if (!b) return;
if (o.status === 'on_the_way' && b.s !== 'on_the_way') { this.showNotification('🛵 ¡Tu pedido va en camino! Míralo en el mapa de la pestaña Pedido'); try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {} }
else if (o.status === 'confirmed' && o.riderId && !b.r) { this.showNotification('🛵 ' + (o.riderName || 'Un repartidor') + ' será tu repartidor'); }
});
RIDER.cprev = {}; list.forEach(o => { RIDER.cprev[o.id] = { s: o.status, r: o.riderId || '' }; });
},
get trackHasPos() { const o = this.trackOrder; return !!o && Number.isFinite(o.riderLat) && Number.isFinite(o.riderLng); },
get trackWaitText() {
if (this.trackMode === 'rider') return '📡 Esperando tu señal GPS...';
const o = this.trackOrder; return o && o.status === 'confirmed' ? '⏳ El repartidor aún no sale. Verás su recorrido aquí.' : '📡 Esperando la señal GPS del repartidor...';
},
get trackStatusText() { const o = this.trackOrder; if (!o) return ''; if (this.trackMode === 'rider') return o.status === 'delivered' ? '🎉 Entregado' : 'Entrega en curso'; return o.status === 'delivered' ? '🎉 ¡Entregado!' : (o.status === 'on_the_way' ? '🛵 En camino' : (o.riderId ? '📌 Repartidor asignado' : this.statusLabel(o.status))); },
get trackRiderLine() { const o = this.trackOrder; if (!o) return ''; if (o.status === 'delivered') return '¡Tu pedido fue entregado!'; return (o.riderName || 'Tu repartidor') + (o.vehicle ? ' ' + this.vehVerb(o) : ' · asignado'); },
trackDestLL(o) {
if (this.trackMode === 'rider' && this.trackDestMode === 'pickup') return this.pickupLL(o);
if (o && Number.isFinite(o.custLat) && Number.isFinite(o.custLng)) return [o.custLat, o.custLng];
if (this.trackMode === 'customer' && this.trackMe) return [this.trackMe.lat, this.trackMe.lng];
return null;
},
trackEtaInfo() {
const o = this.trackOrder, d = this.trackDestLL(o);
if (!o || !d || !this.trackHasPos) return null;
const v = this.vehicleByKey(o.vehicle); let km, mins;
if (this.trackRoute) { km = this.trackRoute.km; mins = (v.key === 'moto' || v.key === 'carro') ? this.trackRoute.min : Math.max(1, Math.ceil(km / v.kmh * 60)); }
else { km = this.distM(o.riderLat, o.riderLng, d[0], d[1]) / 1000 * 1.3; mins = Math.max(1, Math.ceil(km / v.kmh * 60)); }
return { km: km, mins: mins };
},
fmtKm(km) { return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km'; },
get trackSubLine() {
const o = this.trackOrder; if (!o) return '';
if (o.status === 'delivered') return '¡Buen provecho! 🍽️';
if (o.status !== 'on_the_way') return 'Saldrá en cuanto acepte la entrega';
if (!this.trackHasPos) return 'Esperando ubicación...';
const secs = Math.max(0, Math.round((this.nowTs - (o.riderUpdatedAt || this.nowTs)) / 1000));
let t = secs < 5 ? 'Ubicación en vivo' : 'Actualizado hace ' + (secs < 60 ? secs + ' s' : Math.round(secs / 60) + ' min');
const e = this.trackEtaInfo(); if (e) t += ' · a ' + this.fmtKm(e.km) + ' de ti (~' + e.mins + ' min)';
return t;
},
get trackClientSub() {
const o = this.trackOrder; if (!o) return '';
const d = this.trackDestLL(o);
if (!d) return 'El cliente no compartió su GPS: guíate por la dirección escrita';
const e = this.trackEtaInfo(); if (!e) return 'Esperando tu GPS...';
return 'A ' + this.fmtKm(e.km) + ' · ~' + e.mins + ' min';
},
riderIcon(k) {
const v = this.vehicleByKey(k);
return L.divIcon({ className: '', html: '<div class="rider-pin" style="--c:' + v.color + '"><span>' + v.icon + '</span></div>', iconSize: [50, 50], iconAnchor: [25, 25] });
},
destIcon(em) { return L.divIcon({ className: '', html: '<div class="dest-pin"><span>' + (em || '🏠') + '</span></div>', iconSize: [42, 42], iconAnchor: [21, 50] }); },
openTrack(o) {
if (!o) return;
if (!window.L) { this.showNotification('El mapa no cargó. Revisa tu Internet'); return; }
if (this.showTrack) this.closeTrack();
this.trackMode = 'customer'; this.trackOrder = o; this.trackFollow = true; this.trackMe = null; this.trackRoute = null; this.showTrack = true;
this.nowTs = Date.now();
TRK.timer = setInterval(() => { this.nowTs = Date.now(); }, 1000);
setTimeout(() => {
if (!this.showTrack) return;
this.trackBuildMap();
this.trackApply(o);
this.trackLocateMe();
if (window.FB) TRK.unsub = window.FB.watchOrder(o.id, d => this.trackApply(d));
}, 80);
},
openRiderMap(o, toPickup) {
if (!o) return;
if (!window.L) { this.showNotification('El mapa no cargó. Revisa tu Internet'); return; }
if (this.showTrack) this.closeTrack();
this.trackMode = 'rider'; this.trackDestMode = toPickup ? 'pickup' : 'customer'; if (toPickup && RIDER.watchId === null) this.riderStartGps(); this.trackOrder = Object.assign({}, o); this.trackFollow = true; this.trackMe = null; this.trackRoute = null; this.showTrack = true;
this.nowTs = Date.now();
TRK.timer = setInterval(() => { this.nowTs = Date.now(); }, 1000);
setTimeout(() => { if (!this.showTrack) return; this.trackBuildMap(); this.riderMapPush(); }, 80);
},
riderMapPush() {
if (!this.showTrack || this.trackMode !== 'rider' || !this.trackOrder) return;
const base = this.riderMine.find(x => x.id === this.trackOrder.id) || (this.trackDestMode === 'pickup' ? this.riderQueue.find(x => x.id === this.trackOrder.id) : null);
if (!base) { this.closeTrack(); return; }
const o = Object.assign({}, base, { vehicle: this.riderVehicle });
const p = this.riderPos; if (p) { o.riderLat = p.lat; o.riderLng = p.lng; o.riderUpdatedAt = p.ts; }
this.trackApply(o);
},
trackBuildMap() {
const el = document.getElementById(this.trackInline ? 'trkMapInline' : 'trkMap'); if (!el) return;
TRK.map = L.map(el, { zoomControl: false, attributionControl: true }).setView([14.0723, -87.1921], 13);
const base = {
'🌈 Colorido': L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO' }),
'🌙 Nocturno': L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '&copy; OpenStreetMap &copy; CARTO' }),
'🛰️ Satélite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri' })
};
base['🌈 Colorido'].addTo(TRK.map);
L.control.layers(base, null, { position: 'topright', collapsed: true }).addTo(TRK.map);
L.control.zoom({ position: 'bottomleft' }).addTo(TRK.map);
TRK.routeCase = L.polyline([], { color: '#ffffff', weight: 12, opacity: .95, lineCap: 'round', lineJoin: 'round' }).addTo(TRK.map);
TRK.routeLine = L.polyline([], { color: '#7c3aed', weight: 7, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(TRK.map);
TRK.trail = L.polyline([], { color: '#f97316', weight: 4, opacity: .85, dashArray: '2 9', lineCap: 'round' }).addTo(TRK.map);
TRK.map.on('dragstart', () => { TRK.follow = false; this.trackFollow = false; });
TRK.follow = true; TRK.fitted = false; TRK.routeAt = 0; TRK.routeFrom = null;
setTimeout(() => { if (TRK.map) TRK.map.invalidateSize(); }, 150);
},
trackSyncDest(o) {
const d = this.trackDestLL(o);
if (!d || !TRK.map) return;
if (!TRK.dest) { TRK.dest = L.marker(d, { icon: this.destIcon(this.trackMode === 'rider' && this.trackDestMode === 'pickup' ? '🏪' : '🏠'), keyboard: false, zIndexOffset: 500 }).addTo(TRK.map).bindTooltip(this.trackMode === 'rider' ? (this.trackDestMode === 'pickup' ? 'Comercio' : 'Cliente') : 'Aquí te entregamos', { permanent: true, direction: 'top', offset: [0, -48] }); }
else TRK.dest.setLatLng(d);
},
trackFitOnce(ll) {
if (!TRK.map || TRK.fitted) return false;
const d = TRK.dest ? TRK.dest.getLatLng() : null;
if (ll && d) { TRK.fitted = true; TRK.map.fitBounds(L.latLngBounds([ll, [d.lat, d.lng]]), { padding: [80, 80], maxZoom: 17 }); return true; }
if (!ll && d) { TRK.map.setView([d.lat, d.lng], 15); }
return false;
},
async trackFetchRoute(o) {
const d = this.trackDestLL(o);
if (!d || !TRK.map || !TRK.routeLine || TRK.routeBusy) return;
const from = [o.riderLat, o.riderLng], now = Date.now();
if (TRK.routeFrom && now - TRK.routeAt < 12000 && this.distM(TRK.routeFrom[0], TRK.routeFrom[1], from[0], from[1]) < 60) return;
TRK.routeBusy = true; TRK.routeAt = now; TRK.routeFrom = from;
try {
const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), 7000);
const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + from[1] + ',' + from[0] + ';' + d[1] + ',' + d[0] + '?overview=full&geometries=geojson', { signal: ctrl.signal });
clearTimeout(tm);
const j = await r.json();
if (!(j.code === 'Ok' && j.routes && j.routes[0])) throw new Error('sin ruta');
const rt = j.routes[0], pts = rt.geometry.coordinates.map(c => [c[1], c[0]]);
if (TRK.routeLine) { TRK.routeLine.setLatLngs(pts); TRK.routeCase.setLatLngs(pts); }
this.trackRoute = { km: rt.distance / 1000, min: Math.max(1, Math.ceil(rt.duration / 60)) };
} catch (e) {
if (TRK.routeLine) { TRK.routeLine.setLatLngs([from, d]); TRK.routeCase.setLatLngs([from, d]); }
this.trackRoute = null;
}
TRK.routeBusy = false;
},
trackRecenter() {
TRK.follow = true; this.trackFollow = true;
if (TRK.marker && TRK.map) TRK.map.setView(TRK.marker.getLatLng(), Math.max(TRK.map.getZoom(), 16), { animate: true });
},
trackLocateMe() {
if (!navigator.geolocation) return;
navigator.geolocation.getCurrentPosition(p => {
if (!TRK.map || this.trackMode !== 'customer') return;
this.trackMe = { lat: p.coords.latitude, lng: p.coords.longitude };
const o = this.trackOrder;
if (o && o.id && window.FB && (o.status === 'confirmed' || o.status === 'on_the_way')) window.FB.updateOrder(o.id, { custLat: p.coords.latitude, custLng: p.coords.longitude, custAcc: p.coords.accuracy || null, custGpsAt: Date.now() }).catch(() => {});
if (o) this.trackApply(Object.assign({}, o));
}, e => { if (e && e.code === 1) this.showNotification('Activa tu GPS para que el repartidor te ubique mejor'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
},
// =================== FIN REPARTIDOR ===================
build: { price: 60, options: [] }, menuBuild: { price: 60, options: [] },
customCart: [], showItem: false, itemSel: null, itemComps: [], showBuild: false, buildMsg: '', showThanks: false, nowTs: Date.now(), timerId: null, orderLive: null, orderLiveUn: null,
loadBuild() { try { const b = localStorage.getItem('sabor_build'); if (b) this.build = JSON.parse(b); } catch (e) {} },
saveBuild() { try { localStorage.setItem('sabor_build', JSON.stringify(this.build)); } catch (e) {} },
BUILD_EGGS: [{ name: 'Huevo picado', extra: 0 }, { name: 'Huevo en torta', extra: 0 }, { name: 'Huevo con tomate y cebolla', extra: 0 }, { name: 'Huevo cocido', extra: 0 }, { name: 'Huevo picado con chorizo', extra: 15 }],
BUILD_COMPS: ['Frijoles fritos', 'Frijoles parados', 'Frijoles salteados', 'Plátano maduro', 'Mantequilla', 'Queso', 'Quesillo', 'Aguacate'],
BUILD_SIDES: ['Tortillas de maíz (2 uds.)', 'Pan blanco'],
buildEgg: '', buildComps: [], buildSide: '',
openBuild() { this.buildEgg = ''; this.buildComps = []; this.buildSide = ''; this.buildMsg = ''; this.showBuild = true; },
get buildBase() { return Number(this.menuBuild && this.menuBuild.price) || 60; },
get buildPrice() { const e = this.BUILD_EGGS.find(x => x.name === this.buildEgg); return this.buildBase + (e ? e.extra : 0); },
get buildValid() { return !!this.buildEgg && this.buildComps.length >= 1 && this.buildComps.length <= 3 && !!this.buildSide; },
addBuild() {
if (!this.buildValid) { this.buildMsg = 'Elige 1 huevo, de 1 a 3 complementos y 1 acompañamiento'; return; }
this.customCart.push({ name: 'Desayuno a tu gusto: ' + this.buildEgg + ' · ' + this.buildComps.join(', ') + ' · ' + this.buildSide, price: this.buildPrice, qty: 1 });
this.showBuild = false;
},
startThanks() { this.showThanks = true; this.startClock(); },
startClock() { this.nowTs = Date.now(); if (this.timerId) clearInterval(this.timerId); this.timerId = setInterval(() => { this.nowTs = Date.now(); }, 1000); },
stopClock() { if (this.timerId) { clearInterval(this.timerId); this.timerId = null; } },
orderKey() { return 'golosa_last_order_v1_' + ((this.cust && this.cust.phone) || ''); },
get applyTree() { return window.GOLOSA_TREE; },
get applyTypes() { return [{ id: 'cliente', icon: '🛒', label: 'Cliente', desc: 'Compro y recibo pedidos', kind: 'cliente', grp: 'cliente' }].concat(window.GOLOSA_TREE.flatMap(g => g.items)); },
get applyGroups() { const n = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = n(this.apply && this.apply.q).trim(); if (!q) return window.GOLOSA_TREE; return window.GOLOSA_TREE.map(g => ({ id: g.id, icon: g.icon, label: g.label, items: g.items.filter(t => g.id === 'otros' || n(t.label).includes(q) || n(g.label).includes(q)) })).filter(g => g.items.length); },
appFields(type) { const t = this.appType(type); let f = (window.GOLOSA_KF && window.GOLOSA_KF[t.kind]) || []; if (type === 'otro') f = [{ k: 'cual', l: '¿Cuál es tu oficio o negocio?', t: 'text' }].concat(f); return f; },
gvUserOf(m) { if (!m) return { rol_base: 'cliente' }; return { id: m.id, rol_base: window.gvRolBase(m), rubros: [window.GV_RUBRO[m.category]].filter(Boolean) }; },
get gvMine() { return window.getAllowedModules(this.gvUserOf(this.sellerMerchantRec), this.gv); },
gvCan(mod) { return !this.gv.enabled || this.role !== 'seller' || this.gvMine.includes(mod); },
gvSupplierMods(m) { const t = (this.gv.supplierModules || {})[m.id]; return t || (['finca','ganaderia-y-lacteos','avicola-y-huevos','apicultura-y-miel','cafe-y-cacao'].includes(m.category) ? ['finqueros_locales'] : (m.category === 'insumos-agricolas' ? ['insumos_agricolas'] : [])); },
gvSeesSupplier(m) { return !this.gv.enabled || this.role !== 'seller' || this.gvSupplierMods(m).some(x => this.gvMine.includes(x)); },
gvList(rol, rubro) { const c = this.gv.visibilityMatrix[rol] || { base: [], rubros: {} }; return (rubro ? (c.rubros || {})[rubro] : c.base) || []; },
gvToggle(rol, rubro, mod, on) { const c = this.gv.visibilityMatrix[rol] || (this.gv.visibilityMatrix[rol] = { base: [], rubros: {} }); const l = this.gvList(rol, rubro).filter(x => x !== mod); if (on) l.push(mod); if (rubro) { if (!c.rubros) c.rubros = {}; c.rubros[rubro] = l; } else c.base = l; this.gvSave(); },
gvOverride(mod) { const o = this.gv.adminOverrides[this.gvUser] || {}; return (o.allow || []).includes(mod) ? 'allow' : ((o.deny || []).includes(mod) ? 'deny' : ''); },
gvSetOverride(mod, v) { const o = this.gv.adminOverrides[this.gvUser] || {}; const allow = (o.allow || []).filter(x => x !== mod), deny = (o.deny || []).filter(x => x !== mod); if (v === 'allow') allow.push(mod); if (v === 'deny') deny.push(mod); this.gv.adminOverrides[this.gvUser] = { allow, deny }; this.gvSave(); },
gvTag(id, mod, on) { const m = (this.merchants || []).find(x => x.id === id); const l = this.gvSupplierMods(m).filter(x => x !== mod); if (on) l.push(mod); this.gv.supplierModules[id] = l; this.gvSave(); },
gvStop() { (this.gvSubs || []).forEach(u => u()); (this.gvProd || []).forEach(u => u()); this.gvSubs = []; this.gvProd = []; this.gvKey = ''; },
gvWholesale() {
  if (this.role !== 'seller' || !window.FB || !window.FB.watchWholesalers) return;
  const mods = this.gv.enabled ? window.GV_SUPPLY.filter(x => this.gvMine.includes(x)) : null, key = JSON.stringify(mods);
  if (key === this.gvKey) return;
  this.gvStop(); this.gvKey = key; this.wholesalers = []; this.wholesaleProducts = [];
  let ids = null;
  this.gvSubs = [window.FB.watchWholesalers(l => {
    this.wholesalers = l;
    const next = mods ? l.map(m => m.id).sort().join() : '';
    if (next === ids) return;
    ids = next; (this.gvProd || []).forEach(u => u());
    this.gvProd = [window.FB.watchWholesaleProducts(p => { this.wholesaleProducts = p; }, mods ? l.map(m => m.id) : null)];
  }, mods)];
},
async gvSync() {
  if (this.role !== 'admin' || !this.gvLoaded) return;
  for (const m of (this.merchants || []).filter(x => x.kind === 'wholesale')) {
    const t = this.gvSupplierMods(m);
    if (JSON.stringify(m.gvMods || []) !== JSON.stringify(t)) await window.FB.setGvMods(m.id, [...t]);
  }
},
async gvSave() { try { this.gvLoaded = true; await this.gvSync(); await window.FB.saveVisibility(JSON.parse(JSON.stringify(this.gv))); this.showNotification('✅ Visibilidad guardada'); } catch (e) { this.showNotification('No se pudo guardar. Revisa Internet o las reglas de Firestore'); } },
treeAllows(m) { const c = m && m.category; if (!c) return true; const A = this.treeAcc || { pub: {}, see: {} }; if (A.pub[c] === false) return false; if (!this.role || this.role === 'admin' || this.role === 'customer') return true; const own = this.sellerMerchantRec; if (own && own.id === m.id) return true; const mine = own && this.appType(own.category).grp; return !!(mine && (A.see[mine] || []).includes(this.appType(c).grp)); },
treePub(id, v) { this.treeAcc.pub[id] = v; },
treeSee(v, p) { const a = this.treeAcc.see[v] || []; this.treeAcc.see[v] = a.includes(p) ? a.filter(x => x !== p) : a.concat(p); },
async treeSave() { try { await window.FB.saveTreeAccess(JSON.parse(JSON.stringify(this.treeAcc))); this.showNotification('✅ Visibilidad guardada'); } catch (e) { this.showNotification('No se pudo guardar. Revisa Internet'); } },
apGps() {
  const a = this.apply;
  const manual = ' Puedes crear tu cuenta sin ella: el repartidor usará tu dirección y referencias.';
  if (!navigator.geolocation) { a.msg = 'Este teléfono no permite ubicación.' + manual; return; }
  a.msg = 'Buscando tu ubicación…';
  const ok = p => { a.lat = p.coords.latitude; a.lng = p.coords.longitude; a.msg = ''; };
  const fail = e => { a.msg = (e && e.code === 1 ? 'El permiso de ubicación está bloqueado. Actívalo para este sitio en los ajustes del navegador.' : 'No se pudo obtener tu ubicación. Revisa que el GPS esté encendido y vuelve a tocar el botón.') + manual; };
  navigator.geolocation.getCurrentPosition(ok, e => {
    if (e && e.code === 1) return fail(e);
    navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 });
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
},
async carrierPhoto(ev, k) { const f = ev.target.files && ev.target.files[0]; if (f) this.apply.extra[k] = await this.imgData(f, k === 'photo' ? 320 : 900, k === 'photo' ? 40000 : 90000); },
carrierDay(d) { const l = this.apply.extra.dayList || []; this.apply.extra.dayList = l.includes(d) ? l.filter(x => x !== d) : l.concat(d); },
cameraError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (['spec','about','mode','materials','visits'].some(k => !v(k))) return 'Completa la especialidad y los detalles de tus servicios';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio o equipo';
  if (!(x.coverage || []).length) return 'Agrega al menos una zona de cobertura';
  if (!(x.dayList || []).length || !x.from || !x.to) return 'Indica tus días y horario';
  return '';
},
computerError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio';
  if (!(x.mode || []).length || ['materials','parts','license','transport','visits','emergency'].some(k => !x[k])) return 'Completa los detalles de tus servicios';
  if (!(x.coverage || []).length) return 'Agrega al menos una zona de cobertura';
  if (!(x.dayList || []).length || !x.from || !x.to) return 'Indica tus días y horario';
  return '';
},
coolingError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio';
  if (!x.materials || !x.parts || !x.transport || !x.visits || !x.home || !x.workshop || !x.emergency || !x.after) return 'Completa los detalles de tus servicios';
  if (!(x.coverage || []).length) return 'Agrega al menos una zona de cobertura';
  if (!(x.dayList || []).length || !x.from || !x.to) return 'Indica tus días y horario';
  return '';
},
carpenterError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio';
  if (['place','measure','materials','transport','install'].some(k => !v(k))) return 'Completa lugar de trabajo, visitas, materiales, transporte e instalación';
  if (!(x.mats || []).length && !v('otherMat')) return 'Indica los materiales que utilizas';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
welderError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio';
  if (['place','measure','materials','transport','install'].some(k => !v(k))) return 'Completa lugar de trabajo, visitas, materiales, transporte e instalación';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
phoneError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!Object.keys(x.cat || {}).length && !(x.custom || []).length) return 'Marca o agrega al menos un servicio';
  if (Object.values(x.res || {}).some(r => Number(r.p) > 0 && !r.u)) return 'Indica si cada precio es de repuesto, mano de obra o ambos';
  if (!(x.mode || []).length) return 'Indica dónde atiendes';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
painterError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length && !(x.custom || []).length) return 'Elige o agrega al menos un servicio';
  if (!['pHour', 'pDay', 'pM2', 'pML', 'pRoom', 'pWall', 'pDoor', 'pWindow', 'pCeil', 'pFull'].some(k => Number(x[k]) > 0) && !(x.custom || []).length && v('pProject') !== 'Precio negociable') return 'Indica al menos un precio';
  if (['materials','prep','cracks','sanding','transport','emergency'].some(k => !v(k))) return 'Completa materiales, preparación, reparaciones, transporte y emergencias';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
plumberError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length && !(x.custom || []).length) return 'Elige o agrega al menos un servicio';
  if (!['pHour', 'pDay', 'pVisit', 'pInstall', 'pRepair', 'pPoint', 'pPipe', 'pDrain', 'pUnclog', 'pMaint', 'pGear'].some(k => Number(x[k]) > 0) && !(x.custom || []).length && v('pProject') !== 'Precio negociable') return 'Indica al menos un precio';
  if (!v('materials') || !v('transport') || !v('visits') || !v('quote')) return 'Completa materiales, transporte, visita y cotización';
  if (['emergency','home','weekend','holidays'].some(k => !v(k))) return 'Indica emergencias, domicilio, fines de semana y festivos';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
electricError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length && !(x.custom || []).length) return 'Elige o agrega al menos un servicio';
  if (!['pHour', 'pDay', 'pVisit', 'pPoint', 'pOutlet', 'pSwitch', 'pLamp', 'pMeter', 'pPanel', 'pMaint', 'pFull'].some(k => Number(x[k]) > 0) && !(x.custom || []).length && v('pProject') !== 'Precio negociable') return 'Indica al menos un precio';
  if (!v('materials') || !v('transport') || !v('visits') || !v('quote')) return 'Completa materiales, transporte, visita y cotización';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
masonError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega tu fotografía de perfil';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (v('whatsapp').replace(/\D/g, '').length < 8) return 'Escribe tu número de WhatsApp';
  if (!(x.works || []).length) return 'Agrega fotos de tus trabajos';
  if (v('years') === '') return 'Indica tus años de experiencia';
  if (!(x.services || []).length) return 'Elige al menos una especialidad';
  if (!v('team') || (v('team') === 'Con cuadrilla' && !(Number(x.helpers) > 0))) return 'Indica si trabajas solo o cuántos ayudantes tienes';
  if (!v('materials')) return 'Indica cómo manejas los materiales';
  if (!['pDay','pHour','pM2','pML','pM3'].some(k => Number(x[k]) > 0) && v('pJob') !== 'Precio acordado' && v('pContract') !== 'Precio negociado') return 'Indica al menos una forma de cobro';
  if (!v('transport') || !v('visits') || !v('sizes')) return 'Completa transporte, visitas y tipo de trabajos';
  if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
taxiError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega la fotografía del conductor';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (['tipo','brand','model','year','color','placa','cap'].some(k => !v(k))) return 'Completa todos los datos del vehículo';
  if (!x.vehiclePhoto) return 'Agrega la fotografía del vehículo';
  const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (!v('licenseUntil') || v('licenseUntil') < today) return 'Indica una licencia vigente';
  if (!x.license || !x.vehicleDoc) return 'Agrega las fotos de la licencia y los documentos del vehículo';
  if (!(Number(x.price) > 0)) return 'Indica tu tarifa base';
  if (!(x.coverage || []).length) return 'Agrega al menos un punto de recogida';
  if (!(x.rutas || []).length) return 'Agrega al menos una ruta con su precio';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  return '';
},
carrierError() {
  const x = this.apply.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega la fotografía del conductor';
  if (!/^\d{13}$/.test(v('dni').replace(/[\s-]/g, ''))) return 'El DNI debe tener 13 dígitos';
  if (['tipo', 'brand', 'model', 'year', 'color', 'placa'].some(k => !v(k))) return 'Completa todos los datos del vehículo';
  if (!(Number(x.cap) > 0) || !v('capUnit')) return 'Indica la capacidad y si es en toneladas o libras';
  const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (!v('licenseUntil') || v('licenseUntil') < today) return 'Indica una licencia vigente';
  if (!x.license || !x.vehicleDoc) return 'Agrega las fotos de la licencia y la documentación del vehículo';
  if (this.apply.type === 'mudanzas-y-fletes') {
    if (!window.gxMunis(this.apply.department).includes(this.apply.municipality)) return 'Vuelve atrás y elige tu municipio de la lista';
    if (!(x.services || []).length || !(Number(x.price) > 0)) return 'Elige tus servicios y tu tarifa desde';
    if (!(x.coverage || []).length) return 'Agrega al menos un lugar de cobertura';
  } else if (!v('deps') || !v('rutas')) return 'Indica departamentos y zonas';
  if (!(x.dayList || []).length || !v('from') || !v('to')) return 'Elige tus días y horas';
  const n = ['bank', 'holder', 'account'].filter(k => v(k)).length;
  return n && n < 3 ? 'Completa banco, titular y cuenta, o deja los tres vacíos' : '';
},
async riderApplyPhoto(ev) { const f = ev.target.files && ev.target.files[0]; if (f) this.apply.extra.photo = await this.imgData(f, 320, 40000); },
riderApplyError() {
  const a = this.apply, x = a.extra || {}, v = k => String(x[k] || '').trim();
  if (!x.photo) return 'Agrega una foto clara de tu rostro';
  if (v('dni').replace(/[\s-]/g, '').length !== 13 || !/^[\d\s-]+$/.test(v('dni'))) return 'El DNI debe tener 13 dígitos';
  if (a.vehicle === 'otro' && !v('otherVehicle')) return 'Escribe qué transporte usas';
  if (['moto', 'carro'].includes(a.vehicle) && (!v('brand') || !v('model') || !v('color') || !v('plate'))) return 'Completa marca, modelo, color y placa';
  if (!v('coverage') || !v('days') || !v('hours')) return 'Completa zonas, días y horario';
  const bank = ['bank', 'holder', 'account'].filter(k => v(k)).length;
  if (bank && bank < 3) return 'Completa banco, titular y número de cuenta, o deja los tres vacíos';
  return '';
},
async apPhotos(e, f) {
  const files = Array.from(e.target.files || []).slice(0, 6 - (this.apply.extra[f.k] || []).length); e.target.value = '';
  for (const file of files) { const d = await this.imgData(file, 640, 70000); if (d) this.apply.extra[f.k] = (this.apply.extra[f.k] || []).concat(d).slice(0, 6); }
},
async clientSubmit() {
  const a = this.apply; a.msg = '';
  if (!a.address.trim()) { a.msg = 'Escribe tu dirección de entrega'; return; }
  if (!a.refs.trim()) { a.msg = 'Agrega una referencia para que el repartidor te encuentre'; return; }
  const phone = String(a.phone).replace(/\D/g, ''), dph = String(a.dphone || a.phone).replace(/\D/g, '');
  const username = String(a.user || '').trim().toLowerCase();
  const email = String(a.email || '').trim().toLowerCase();
  if (dph.length < 8) { a.msg = 'Escribe un teléfono válido para el repartidor'; return; }
  if (!window.FB || !window.FB.createAccess || !window.FB.setCustomerLogin) { a.msg = 'No está disponible el registro seguro. Recarga la aplicación.'; return; }
  a.busy = true;
  try {
    await window.FB.ensureAnon();
    const keys = await Promise.all([username, email, phone].map(v => this.sha('golosa-customer-login:' + v)));
    const campos = ['usuario', 'correo', 'celular'], usados = [];
    for (let n = 0; n < keys.length; n++) {
      if (await window.FB.getCustomerLogin(keys[n])) usados.push(campos[n]);
    }
    if (usados.length) throw new Error('Ya hay una cuenta con este ' + usados.join(' y ') + '. Si es tuya, inicia sesión; si no, toca «Atrás» y cámbialo.');
    const authEmail = /^\S+@\S+\.\S+$/.test(email) ? email : '';
    const uid = await window.FB.createAccess(authEmail || username, a.pass);
    await window.FB.loginStaff(authEmail || username, a.pass);
    await window.FB.bindRole(uid, { role: 'customer', username: username });
    this.cust = {
      uid: uid, name: a.name.trim(), phone: phone, username: username, email: email,
      address: a.address.trim(), refs: a.refs.trim(), lat: a.lat || null, lng: a.lng || null,
      deliveryPhone: dph, photo: ''
    };
    await window.FB.setCustomer(phone, {
      uid: uid, name: this.cust.name, phone: phone, username: username, email: email,
      address: this.cust.address, refs: this.cust.refs, lat: this.cust.lat, lng: this.cust.lng,
      deliveryPhone: dph, createdAt: Date.now()
    });
    for (const key of keys) await window.FB.setCustomerLogin(key, Object.assign({ uid: uid, username: username, createdAt: Date.now() }, authEmail ? { authEmail: authEmail } : {}));
    try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
    if (window.FB.setScope) window.FB.setScope({ role: 'customer' });
    this.startCustomer();
    if (a.secOn && this.webauthnOk) await this.enableBio();
    a.msg = '';
  } catch (e) {
    console.error('clientSubmit', e);
    const code = String(e && e.code || '');
    a.msg = e && e.message && !code ? e.message :
      code === 'auth/email-already-in-use' ? 'Ese usuario ya está registrado. Elige otro.' :
      code === 'auth/weak-password' ? 'La contraseña debe tener al menos 6 caracteres.' :
      code === 'permission-denied' ? 'Firebase bloqueó el registro. Publica las reglas actualizadas.' :
      'No se pudo crear la cuenta. Revisa tu conexión e intenta nuevamente.';
  }
  a.busy = false;
},
appType(id) { return this.applyTypes.find(t => t.id === id) || { icon: '📝', label: id || '—', desc: '' }; },
applyStart() { this.apply = { step: 1, type: '', name: '', phone: '', department: 'Francisco Morazán', municipality: 'Distrito Central', zone: 'Comayagüela', email: '', bizName: '', address: '', what: '', volume: '', unit: 'libra', pack: 'caja', delivery: 'both', sellsTo: 'local', vehicle: 'moto', extra: {}, q: '', user: '', pass: '', pass2: '', secOn: true, refs: '', dphone: '', lat: null, lng: null, sent: false, busy: false, msg: '' }; this.goAuth('apply'); },
applyChooseType(id) { const a = this.apply; a.type = String(id || ''); a.step = 2; a.name = ''; a.phone = ''; a.department = 'Francisco Morazán'; a.municipality = 'Distrito Central'; a.zone = 'Comayagüela'; a.email = ''; a.bizName = ''; a.address = ''; a.what = ''; a.volume = ''; a.unit = 'libra'; a.pack = 'caja'; a.delivery = 'both'; a.sellsTo = 'local'; a.vehicle = 'moto'; a.extra = {}; a.refs = ''; a.dphone = ''; a.lat = null; a.lng = null; a.msg = ''; a.sent = false; },
applyNext() {
  const a = this.apply; a.msg = '';
  if (a.type === 'cliente' && a.step === 2) {
    if (!a.name.trim()) { a.msg = 'Escribe tu nombre completo'; return; }
    if (!/^[a-z0-9._-]{3,}$/i.test(a.user.trim())) { a.msg = 'Usuario: mínimo 3 letras o números, sin espacios'; return; }
    if (!/^\S+@\S+\.\S+$/.test(a.email.trim())) { a.msg = 'Escribe un correo válido'; return; }
    if (String(a.phone).replace(/\D/g, '').length < 8) { a.msg = 'Escribe un celular válido (8 números)'; return; }
    if (String(a.pass).length < 6) { a.msg = 'La contraseña debe tener mínimo 6 caracteres'; return; }
    if (a.pass !== a.pass2) { a.msg = 'Las contraseñas no son iguales'; return; }
    a.step = 3; return;
  }
  if (a.step === 2) {
    if (a.type === 'albanil-y-construccion') a.zone = a.municipality;
    if (a.type === 'mototaxi-y-taxi') a.zone = a.municipality;
    if (a.type === 'tecnico-de-electrodomesticos') { if (!a.bizName.trim()) { a.msg = 'Escribe el nombre del negocio'; return; } }
    else if (!a.name.trim()) { a.msg = 'Escribe tu nombre completo'; return; }
    if (String(a.phone).replace(/\D/g, '').length < 8) { a.msg = 'Escribe un celular válido (8 números)'; return; }
    if (!String(a.department || '').trim() || !String(a.municipality || '').trim() || !String(a.zone || '').trim()) { a.msg = 'Completa departamento, municipio y zona'; return; }
  }
  a.step = Math.min(3, a.step + 1);
},
async applySubmit() {
  const a = this.apply; a.msg = '';
  if (a.type === 'cliente') return this.clientSubmit();
  if (a.type === 'transportista' || a.type === 'mudanzas-y-fletes') { a.msg = this.carrierError(); if (a.msg) return; }
  if (a.type !== 'rider' && a.type !== 'transportista' && a.type !== 'mudanzas-y-fletes' && a.type !== 'mototaxi-y-taxi' && a.type !== 'albanil-y-construccion' && a.type !== 'electricista' && a.type !== 'plomero' && a.type !== 'pintor' && a.type !== 'soldador' && a.type !== 'carpintero' && a.type !== 'tecnico-de-aire-acondicionado' && a.type !== 'tecnico-en-computadoras-y-soporte' && a.type !== 'reparacion-de-celulares' && a.type !== 'instalacion-de-antenas-y-camaras' && a.type !== 'tecnico-en-paneles-solares' && (!String(a.bizName || '').trim() || !String(a.what || '').trim())) { a.msg = 'Cuéntanos el nombre de tu negocio y qué vendes'; return; }
  if (a.type === 'tecnico-de-electrodomesticos') {
    if (!/^\d{13}$/.test(String(a.extra.dni || '').replace(/[\s-]/g, ''))) { a.msg = 'El DNI debe tener 13 dígitos'; return; }
    if (!a.name.trim()) { a.msg = 'Escribe tu nombre completo'; return; }
  }
  if (a.type === 'mototaxi-y-taxi') { a.msg = this.taxiError(); if (a.msg) return; }
  if (a.type === 'albanil-y-construccion') { a.msg = this.masonError(); if (a.msg) return; }
  if (a.type === 'electricista') { a.msg = this.electricError(); if (a.msg) return; }
  if (a.type === 'plomero') { a.msg = this.plumberError(); if (a.msg) return; }
  if (a.type === 'pintor') { a.msg = this.painterError(); if (a.msg) return; }
  if (a.type === 'soldador') { a.msg = this.welderError(); if (a.msg) return; }
  if (a.type === 'carpintero') { a.msg = this.carpenterError(); if (a.msg) return; }
      if (a.type === 'tecnico-de-aire-acondicionado') { a.msg = this.coolingError(); if (a.msg) return; }
      if (a.type === 'tecnico-en-computadoras-y-soporte') { a.msg = this.computerError(); if (a.msg) return; }
  if (a.type === 'reparacion-de-celulares') { a.msg = this.phoneError(); if (a.msg) return; }
  if (a.type === 'instalacion-de-antenas-y-camaras' || a.type === 'tecnico-en-paneles-solares') { a.msg = this.cameraError(); if (a.msg) return; }
  if (a.type === 'rider') { a.msg = this.riderApplyError(); if (a.msg) return; }
  if (!window.FB) { a.msg = 'La app no está lista. Recarga la página'; return; }
  a.busy = true;
  try {
    const _lim = ms => new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms));
    await Promise.race([window.FB.ensureAnon(), _lim(12000)]);
    const applicantUid = window.FB.uid();
    if (!applicantUid) {
      const e = new Error('No se pudo autenticar esta solicitud. Activa el proveedor Anónimo en Firebase Authentication y vuelve a intentar.');
      e.code = 'golosa/anonymous-auth-required'; throw e;
    }
    // Solo se envían campos propios del tipo elegido; no se reutilizan valores
    // de otro comercio, oficio o socio que haya usado esta pantalla.
    const safeExtra = {};
    for (const f of this.appFields(a.type)) {
      const v = a.extra && a.extra[f.k];
      if (v !== undefined && v !== null && v !== '') safeExtra[f.k] = Array.isArray(v) ? v.slice(0, 6) : String(v);
    }
    if (a.type === 'tecnico-de-electrodomesticos') safeExtra.dni = String(a.extra.dni).trim();
    if (a.type === 'rider') for (const k of ['photo', 'dni', 'otherVehicle', 'brand', 'model', 'color', 'plate', 'coverage', 'days', 'hours', 'bank', 'holder', 'account']) {
      const v = String((a.extra && a.extra[k]) || '').trim();
      if (v) safeExtra[k] = v;
    }
    if (a.type === 'transportista' || a.type === 'mudanzas-y-fletes') {
      for (const k of ['photo', 'dni', 'tipo', 'brand', 'model', 'year', 'color', 'placa', 'cap', 'capUnit', 'licenseUntil', 'license', 'vehicleDoc', 'deps', 'rutas', 'from', 'to', 'bank', 'holder', 'account']) if (a.extra[k]) safeExtra[k] = String(a.extra[k]).trim();
      safeExtra.days = (a.extra.dayList || []).join(', ');
      a.what = safeExtra.tipo + ' · capacidad ' + safeExtra.cap + ' ' + safeExtra.capUnit;
      if (a.type === 'mudanzas-y-fletes') {
        const x = a.extra, join = k => (x[k] || []).join('; ');
        Object.assign(safeExtra, { services: (x.services || []).join(', '), price: String(x.price), coverage: join('coverage'), dests: join('dests'), missing: String(x.missing || '').trim() });
        a.what += ' · ' + safeExtra.services + ' · desde L ' + safeExtra.price + ' · Cubre: ' + safeExtra.coverage + (safeExtra.dests ? ' · Traslados a: ' + safeExtra.dests : '');
        a.zone = a.municipality;
      }
    }
    if (a.type === 'mototaxi-y-taxi') {
      for (const k of ['photo','dni','tipo','brand','model','year','color','placa','cap','vehiclePhoto','licenseUntil','license','vehicleDoc','price','from','to','bank','holder','account','missing']) if (a.extra[k]) safeExtra[k] = String(a.extra[k]).trim();
      for (const k of ['coverage','dests','rutas']) safeExtra[k] = (a.extra[k] || []).join('; ');
      safeExtra.days = (a.extra.dayList || []).join(', ');
      a.what = safeExtra.tipo + ' · ' + safeExtra.cap + ' pasajeros · tarifa base L ' + safeExtra.price + ' · Rutas: ' + safeExtra.rutas;
      a.zone = a.municipality;
    }
    if (a.type === 'albanil-y-construccion') {
      const x = a.extra;
      for (const k of ['photo','dni','whatsapp','years','team','helpers','materials','pDay','pHour','pM2','pML','pM3','pJob','pContract','pLabor','pWith','minimum','duration','transport','visits','sizes','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const prices = [['pDay','día'],['pHour','hora'],['pM2','m²'],['pML','metro lineal'],['pM3','m³']].filter(p => Number(x[p[0]]) > 0).map(p => 'L ' + x[p[0]] + ' por ' + p[1]).join(', ');
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = 'Servicios: ' + safeExtra.services + '. Precios: ' + (prices || 'a cotizar') + '. Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : '') + '.';
    }
    if (a.type === 'electricista') {
      const x = a.extra, P = [['pHour', 'hora'], ['pDay', 'día'], ['pVisit', 'visita'], ['pPoint', 'punto'], ['pOutlet', 'tomacorriente'], ['pSwitch', 'interruptor'], ['pLamp', 'lámpara'], ['pMeter', 'metro de cable'], ['pPanel', 'tablero'], ['pMaint', 'mantenimiento'], ['pFull', 'instalación completa']];
      for (const k of ['photo', 'dni', 'whatsapp', 'years', 'pHour', 'pDay', 'pVisit', 'pPoint', 'pOutlet', 'pSwitch', 'pLamp', 'pMeter', 'pPanel', 'pMaint', 'pFull', 'pProject', 'materials', 'transport', 'visits', 'quote', 'warranty', 'duration', 'from', 'to', 'missing', 'bank', 'holder', 'account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const prices = P.filter(p => Number(x[p[0]]) > 0).map(p => 'L ' + x[p[0]] + ' por ' + p[1]).concat(x.custom || []);
      if (x.pProject === 'Precio negociable') prices.push('Proyectos: precio negociable');
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = ['Servicios: ' + safeExtra.services, 'Precios: ' + prices.join('; '), x.materials, 'Cotización ' + x.quote.toLowerCase() + '. Transporte: ' + x.transport + '. Visita de diagnóstico: ' + x.visits, x.warranty ? 'Garantía: ' + x.warranty : '', x.duration ? 'Tiempo estimado: ' + x.duration : '', 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].filter(Boolean).join('\n');
    }
    if (a.type === 'plomero') {
      const x = a.extra, P = [['pHour', 'hora'], ['pDay', 'día'], ['pVisit', 'visita'], ['pInstall', 'instalación'], ['pRepair', 'reparación'], ['pPoint', 'punto de agua'], ['pPipe', 'metro de tubería'], ['pDrain', 'metro de drenaje'], ['pUnclog', 'destape'], ['pMaint', 'mantenimiento'], ['pGear', 'equipo instalado']];
      for (const k of ['photo', 'dni', 'whatsapp', 'years', 'pHour', 'pDay', 'pVisit', 'pInstall', 'pRepair', 'pPoint', 'pPipe', 'pDrain', 'pUnclog', 'pMaint', 'pGear', 'pProject', 'materials', 'transport', 'visits', 'quote', 'warranty', 'duration', 'emergency', 'home', 'weekend', 'holidays', 'from', 'to', 'missing', 'bank', 'holder', 'account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const prices = P.filter(p => Number(x[p[0]]) > 0).map(p => 'L ' + x[p[0]] + ' por ' + p[1]).concat(x.custom || []);
      if (x.pProject === 'Precio negociable') prices.push('Proyectos: precio negociable');
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = ['Servicios: ' + safeExtra.services, 'Precios: ' + prices.join('; '), x.materials, 'Cotización ' + x.quote.toLowerCase() + '. Transporte: ' + x.transport + '. Visita de diagnóstico: ' + x.visits, 'Emergencias: ' + x.emergency + '. A domicilio: ' + x.home + '. Fines de semana: ' + x.weekend + '. Festivos: ' + x.holidays, x.warranty ? 'Garantía: ' + x.warranty : '', x.duration ? 'Tiempo estimado: ' + x.duration : '', 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].filter(Boolean).join('\n');
    }
    if (a.type === 'pintor') {
      const x = a.extra, P = [['pHour', 'hora'], ['pDay', 'día'], ['pM2', 'metro cuadrado'], ['pML', 'metro lineal'], ['pRoom', 'habitación'], ['pWall', 'pared'], ['pDoor', 'puerta'], ['pWindow', 'ventana'], ['pCeil', 'techo'], ['pFull', 'trabajo completo']];
      for (const k of ['photo', 'dni', 'whatsapp', 'years', 'pHour', 'pDay', 'pM2', 'pML', 'pRoom', 'pWall', 'pDoor', 'pWindow', 'pCeil', 'pFull', 'pProject', 'materials', 'brand', 'coats', 'prep', 'cracks', 'sanding', 'transport', 'duration', 'warranty', 'emergency', 'from', 'to', 'missing', 'bank', 'holder', 'account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const prices = P.filter(p => Number(x[p[0]]) > 0).map(p => 'L ' + x[p[0]] + ' por ' + p[1]).concat(x.custom || []);
      if (x.pProject === 'Precio negociable') prices.push('Proyectos: precio negociable');
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = ['Servicios: ' + safeExtra.services, 'Precios: ' + prices.join('; '), x.materials, x.brand ? 'Pintura: ' + x.brand : '', 'Manos de pintura: ' + (x.coats || 'a convenir') + '. Preparación: ' + x.prep + '. Grietas: ' + x.cracks + '. Lijado y empastado: ' + x.sanding + '. Transporte: ' + x.transport + '. Emergencias: ' + x.emergency, x.warranty ? 'Garantía: ' + x.warranty : '', x.duration ? 'Tiempo estimado: ' + x.duration : '', 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].filter(Boolean).join('\n');
    }
    if (a.type === 'soldador') {
      const x = a.extra;
      for (const k of ['photo', 'dni', 'whatsapp', 'years', 'place', 'measure', 'materials', 'mtypes', 'sizes', 'finish', 'transport', 'install', 'duration', 'warranty', 'from', 'to', 'missing', 'bank', 'holder', 'account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + n + ': ' + (Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio')).concat((x.custom || []).map(c => '• ' + c));
      safeExtra.catalog = JSON.stringify(x.cat || {});
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = ['Servicios publicados:', ...list, 'Trabajo: ' + x.place + '. Visitas para medir: ' + x.measure + '. ' + x.materials, x.mtypes ? 'Materiales: ' + x.mtypes : '', x.sizes ? 'Espesores y medidas: ' + x.sizes : '', x.finish ? 'Acabados: ' + x.finish : '', 'Transporte: ' + x.transport + '. Instalación: ' + x.install, x.duration ? 'Tiempo estimado: ' + x.duration : '', x.warranty ? 'Garantía: ' + x.warranty : '', 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].filter(Boolean).join('\n');
    }
    if (a.type === 'carpintero') {
      const x = a.extra;
      for (const k of ['photo', 'dni', 'whatsapp', 'years', 'place', 'measure', 'wood', 'otherMat', 'sizes', 'finish', 'varnish', 'materials', 'install', 'transport', 'duration', 'warranty', 'params', 'from', 'to', 'missing', 'bank', 'holder', 'account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
      for (const k of ['services','coverage','dests','custom','mats']) safeExtra[k] = (x[k] || []).join('; ');
      safeExtra.works = (x.works || []).slice(0, 6);
      safeExtra.days = (x.dayList || []).join(', ');
      const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + n + ': ' + (Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio')).concat((x.custom || []).map(c => '• ' + c));
      safeExtra.catalog = JSON.stringify(x.cat || {});
      a.bizName = String(a.name).trim(); a.zone = a.municipality;
      a.what = ['Servicios publicados:', ...list, 'Trabajo: ' + x.place + '. Visitas para medir: ' + x.measure + '. ' + x.materials, x.wood ? 'Madera: ' + x.wood : '', 'Materiales: ' + (x.mats || []).concat(x.otherMat || []).join(', '), x.sizes ? 'Medidas: ' + x.sizes : '', x.finish ? 'Color y acabado: ' + x.finish : '', x.varnish ? 'Barniz o pintura: ' + x.varnish : '', 'Transporte: ' + x.transport + '. Instalación: ' + x.install, x.params ? 'Otros: ' + x.params : '', x.duration ? 'Tiempo estimado: ' + x.duration : '', x.warranty ? 'Garantía: ' + x.warranty : '', 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].filter(Boolean).join('\n');
    }
      if (a.type === 'tecnico-de-aire-acondicionado') {
        const x = a.extra;
        for (const k of ['photo','dni','whatsapp','years','equip','brand','btu','gas','materials','parts','transport','visits','home','workshop','emergency','after','duration','warranty','params','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
        for (const k of ['services','segment','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
        safeExtra.works = (x.works || []).slice(0, 6);
        safeExtra.days = (x.dayList || []).join(', ');
        const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + n + ': ' + (Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio')).concat((x.custom || []).map(c => '• ' + c));
        safeExtra.catalog = JSON.stringify(x.cat || {});
        a.bizName = String(a.name).trim(); a.zone = a.municipality;
        const d = [['Equipos', x.equip], ['Marcas', x.brand], ['BTU', x.btu], ['Refrigerantes', x.gas], ['Tipo de servicio', safeExtra.segment], ['Precio incluye', x.materials], ['Repuestos', x.parts], ['Transporte', x.transport], ['Visita de diagnóstico', x.visits], ['A domicilio', x.home], ['En taller', x.workshop], ['Emergencias', x.emergency], ['Fuera de horario', x.after], ['Tiempo estimado', x.duration], ['Garantía', x.warranty], ['Otros', x.params]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]);
        a.what = ['Servicios publicados:', ...list, ...d, 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].join('\n');
      }
      if (a.type === 'tecnico-en-computadoras-y-soporte') {
        const x = a.extra;
        for (const k of ['photo','dni','whatsapp','years','equip','brand','os','repair','license','materials','parts','transport','visits','emergency','duration','warranty','params','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
        for (const k of ['services','mode','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
        safeExtra.works = (x.works || []).slice(0, 6);
        safeExtra.days = (x.dayList || []).join(', ');
        const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + n + ': ' + (Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio')).concat((x.custom || []).map(c => '• ' + c));
        safeExtra.catalog = JSON.stringify(x.cat || {});
        a.bizName = String(a.name).trim(); a.zone = a.municipality;
        const d = [['Dispositivos', x.equip], ['Marcas y modelos', x.brand], ['Sistemas', x.os], ['Reparaciones', x.repair], ['Modalidad', safeExtra.mode], ['Precio incluye', x.materials], ['Repuestos', x.parts], ['Licencias legítimas', x.license], ['Transporte', x.transport], ['Diagnóstico', x.visits], ['Emergencias', x.emergency], ['Tiempo estimado', x.duration], ['Garantía', x.warranty], ['Otros', x.params]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]);
        a.what = ['Servicios publicados:', ...list, ...d, 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].join('\n');
      }
      if (a.type === 'instalacion-de-antenas-y-camaras') {
        const x = a.extra;
        for (const k of ['photo','dni','whatsapp','years','spec','about','brand','mode','materials','visits','warranty','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
        for (const k of ['coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
        safeExtra.works = (x.works || []).slice(0, 6);
        safeExtra.days = (x.dayList || []).join(', ');
        safeExtra.catalog = JSON.stringify(x.cat || {});
        const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + [n, v.m, v.d, v.q, Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio'].filter(Boolean).join(' · ')).concat((x.custom || []).map(c => '• ' + c));
        a.bizName = String(a.name).trim(); a.zone = a.municipality;
        const d = [['Especialidad', x.spec], ['Descripción', x.about], ['Experiencia (años)', x.years], ['Marcas y modelos', x.brand], ['Atención', x.mode], ['Precio incluye', x.materials], ['Visita', x.visits], ['Garantía', x.warranty]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]);
        a.what = ['Servicios publicados:', ...list, ...d, 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].join('\n');
      }
      if (a.type === 'tecnico-en-paneles-solares') {
        const x = a.extra;
        for (const k of ['photo','dni','whatsapp','years','spec','about','brand','mode','materials','visits','warranty','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
        for (const k of ['coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
        safeExtra.works = (x.works || []).slice(0, 6);
        safeExtra.days = (x.dayList || []).join(', ');
        safeExtra.catalog = JSON.stringify(x.cat || {});
        const list = Object.entries(x.cat || {}).map(([n, v]) => '• ' + [n, v.m, v.d, v.q, Number(v.p) > 0 ? 'L ' + v.p + ' (' + v.u.toLowerCase() + ')' : 'consultar precio'].filter(Boolean).join(' · ')).concat((x.custom || []).map(c => '• ' + c));
        a.bizName = String(a.name).trim(); a.zone = a.municipality;
        const d = [['Especialidad', x.spec], ['Descripción', x.about], ['Experiencia (años)', x.years], ['Marcas y modelos', x.brand], ['Atención', x.mode], ['Precio incluye', x.materials], ['Visita', x.visits], ['Garantía', x.warranty]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]);
        a.what = ['Servicios publicados:', ...list, ...d, 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].join('\n');
      }
      if (a.type === 'reparacion-de-celulares') {
        const x = a.extra;
        for (const k of ['photo','dni','whatsapp','years','brand','models','ptype','quality','origin','pwarranty','warranty','duration','urgent','from','to','missing','bank','holder','account']) if (x[k]) safeExtra[k] = String(x[k]).trim();
        for (const k of ['services','mode','coverage','dests','custom']) safeExtra[k] = (x[k] || []).join('; ');
        safeExtra.works = (x.works || []).slice(0, 6);
        safeExtra.days = (x.dayList || []).join(', ');
        const line = (n, p, u) => '• ' + n + ': ' + (p > 0 ? 'L ' + p + ' (' + u + ')' : 'consultar precio');
        const list = Object.entries(x.cat || {}).map(([n, v]) => {
          const mo = Number(v.mo) || 0, rp = Number(v.rp) || 0;
          return line(n, Number(v.p) || mo + rp, [v.u.toLowerCase(), mo && 'mano de obra L ' + mo, rp && 'repuesto L ' + rp].filter(Boolean).join(', '));
        }).concat(Object.entries(x.res || {}).map(([n, v]) => line('Repuesto: ' + n, Number(v.p) || 0, v.u.toLowerCase())), (x.custom || []).map(c => '• ' + c));
        safeExtra.stock = x.stock || [];
        safeExtra.devices = x.devices || [];
        safeExtra.catalog = JSON.stringify({ servicios: x.cat || {}, recursos: x.res || {} });
        a.bizName = String(a.name).trim(); a.zone = a.municipality;
        const d = [['Especialidades', safeExtra.services], ['Marcas y modelos', (x.devices || []).join('; ')], ['Tipos de repuesto', x.ptype], ['Repuestos', x.origin], ['Calidad', x.quality], ['Garantía del repuesto', x.pwarranty], ['Garantía de mano de obra', x.warranty], ['Tiempo estimado', x.duration], ['Modalidad', safeExtra.mode], ['Servicio urgente', x.urgent]].filter(r => r[1]).map(r => r[0] + ': ' + r[1]);
        a.what = ['Servicios publicados:', ...list, ...d, 'Cobertura: ' + safeExtra.coverage + (safeExtra.dests ? '; ' + safeExtra.dests : ''), 'Atiende: ' + safeExtra.days + ', ' + x.from + ' a ' + x.to].join('\n');
      }
    const payload = {
      type: String(a.type), name: String(a.name || '').trim(), phone: String(a.phone || '').trim(),
      department: String(a.department || '').trim(), municipality: String(a.municipality || '').trim(),
      zone: String(a.zone || '').trim(), email: String(a.email || '').trim(),
      bizName: String(a.bizName || '').trim(), address: String(a.address || '').trim(),
      what: String(a.what || '').trim(), volume: String(a.volume || '').trim(),
      unit: a.unit, pack: a.pack, delivery: a.delivery, sellsTo: a.sellsTo,
      vehicle: a.vehicle, extra: safeExtra, group: this.appType(a.type).grp || '', applicantUid
    };
    const _ref = await Promise.race([window.FB.addApplication(payload), _lim(20000)]);
    try { localStorage.setItem('golosa_app_id', _ref.id); } catch (e) {}
    a.sent = true;
  } catch (e) {
    console.error('applySubmit', e);
    const code = String((e && e.code) || '');
    a.msg = code === 'permission-denied'
      ? 'Firebase rechazó la solicitud. Publica las reglas de applications y confirma que Authentication > Anónimo esté activado.'
      : code === 'golosa/anonymous-auth-required'
        ? (e.message || 'Activa el inicio de sesión anónimo en Firebase Authentication.')
        : code === 'auth/network-request-failed' ? 'No hay conexión con Firebase. Revisa Internet e intenta de nuevo.'
        : code === 'timeout' ? 'Tardó demasiado en responder. Revisa tu Internet e intenta de nuevo.'
        : code === 'unavailable' ? 'Firebase no está disponible en este momento. Intenta de nuevo.'
        : 'No se pudo enviar (' + (code || 'error de conexión') + '). Revisa Firebase e intenta de nuevo';
  }
  a.busy = false;
},
async unifiedEnter() {
  const raw = String(this.authName || '').trim();
  if (!raw) { this.authError = 'Escribe tu usuario, correo o celular'; return; }
  if (!this.authPass) { this.authError = 'Escribe tu contraseña'; return; }
  this.authError = '';
  const normalized = raw.toLowerCase();
  try {
    if (window.FB && window.FB.getCustomerLogin) {
      await window.FB.ensureAnon();
      const lookupValues = [normalized];
      const digits = raw.replace(/\D/g, '');
      if (/^\d{8,}$/.test(digits) && digits !== normalized) lookupValues.push(digits);
      let lookup = null;
      for (const value of lookupValues) {
        const key = await this.sha('golosa-customer-login:' + value);
        lookup = await window.FB.getCustomerLogin(key);
        if (lookup) break;
      }
      if (lookup && lookup.username) {
        await window.FB.loginStaff(lookup.authEmail || lookup.username, this.authPass);
        const r = await window.FB.myRole();
        if (!r || r.role !== 'customer') throw new Error('Esta cuenta no tiene perfil de cliente.');
        const profile = await window.FB.findCustomerByUid(r.uid);
        if (!profile) throw new Error('No encontramos los datos de tu cuenta. Contacta a soporte.');
        this.cust = profile;
        try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
        if (window.FB.setScope) window.FB.setScope({ role: 'customer' });
        return this.startCustomer();
      }
    }
  } catch (e) {
    this.authError = e && e.code === 'auth/wrong-password' || e && e.code === 'auth/invalid-credential'
      ? 'Usuario o contraseña incorrectos'
      : (e && e.message && !e.code ? e.message : 'No se pudo iniciar sesión. Verifica tus datos.');
    return;
  }
  await this.staffEnter();
},
async unifiedBio() {
  this.authError = '';
  if (!this.webauthnOk) { this.authError = 'Este navegador no permite huella, PIN o patrón del teléfono'; return; }
  try { this.riderLoadDev(); } catch (e) {}
  if (this.cust && this.cust.credId) return this.bioEnter();
  if (this.riderDev && this.riderDev.credId) return this.riderLoginBio();
  this.authError = 'Primero entra con tu contraseña y activa la huella o el patrón en tu perfil';
},
async staffEnter() {
  const raw = String(this.authName || '').trim().toLowerCase(), pass = this.authPass;
  if (!raw || !pass) { this.authError = 'Escribe tu usuario y tu contraseña'; return; }
  this.authError = '';
  const cands = (raw.includes('@') || raw.indexOf('rider.') === 0) ? [raw] : [raw, 'rider.' + raw];
  let r = null, used = '', last = null;
  for (const u of cands) { try { await window.FB.loginStaff(u, pass); r = await window.FB.myRole(); if (r) { used = u; break; } } catch (e) { last = e; } }
  if (!r) {
    try { await window.FB.signOutUser(); } catch (e) {}
    if (LEGACY_LOGIN && (!last || this.v2CanFallback(last))) {
      const orig = String(this.authName || '').trim();
      this.authError = '';
      if (orig.indexOf('@') < 0) { this.riderUser = orig; await this.riderEnter(); if (this.role || this.authView === 'riderChange') return; }
      this.authName = orig; this.authError = ''; await this.sellerEnter(); if (this.role) return;
      this.authName = orig; this.authError = 'Usuario o contraseña incorrectos'; return;
    }
    this.authError = last ? this.v2AuthMsg(last) : 'Tu cuenta aún no tiene un rol asignado'; return;
  }
  if (r.role === 'admin') { this.authName = used; return this.adminEnter(); }
  if (r.role === 'rider') { this.riderUser = used; return this.riderEnter(); }
  if (r.role === 'merchant') { this.authName = used; return this.sellerEnter(); }
  try { await window.FB.signOutUser(); } catch (e) {}
  this.authError = 'Esta cuenta no tiene acceso a ningún menú';
},
get pendingApps() { return (this.applications || []).filter(a => a.status === 'pending'); },
get filteredApps() { return (this.applications || []).filter(a => a.status === this.appFilter); },
appCount(st) { return (this.applications || []).filter(a => a.status === st).length; },
async approveApplication(a) {
  if (this.role !== 'admin' || this.v2Auth !== 'fb') { this.showNotification('Entra con tu cuenta de administrador de Firebase para aprobar'); return; }
  if (!window.confirm('¿Aprobar a ' + a.name + ' como ' + this.appType(a.type).label + '?')) return;
  this.v2Busy = true;
  const pass = this.genPass(), now = Date.now();
  try {
    let user = '', linkedId = '';
    if (a.type === 'rider') {
      const id = this.nextRiderId(); linkedId = id;
      const x = a.extra || {}, more = {};
      ['photo', 'otherVehicle', 'brand', 'model', 'color', 'plate', 'coverage', 'days', 'hours'].forEach(k => { if (x[k]) more[k] = x[k]; });
      if (x.account) more.accounts = [{ bank: x.bank, holder: x.holder, number: x.account }];
      await window.FB.addRider({ ...more, id: id, name: a.name, phone: a.phone || '', department: a.department || '', municipality: a.municipality || '', zone: a.zone || 'Comayagüela', vehicle: a.vehicle || '', online: false, active: true, createdAt: now, createdBy: 'solicitud' }, { hash: await this.riderHash(id, pass), mustChange: true, createdAt: now });
      user = await this.v2RiderAccess(id, a.name, pass);
    } else {
      const wholesale = ['finca', 'mayorista', 'exportador', 'transportista'].includes(a.type), id = 'merchant-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : (now + '-' + Math.random().toString(36).slice(2, 10))); linkedId = id;
      const base = this.v2SlugUser(a.bizName || a.name) || ('user' + String(now).slice(-5));
      let uid = null, tryUser = base;
      for (let i = 0; i < 4 && !uid; i++) {
        try { uid = await window.FB.createAccess(tryUser, pass); }
        catch (e) { if (e && e.code === 'auth/email-already-in-use') tryUser = base + '.' + Math.floor(10 + Math.random() * 90); else throw e; }
      }
      if (!uid) throw new Error('No se pudo crear el usuario');
      user = tryUser;
      // Documento público: solo información comercial que puede ver un cliente.
      // Los datos personales y campos específicos de la afiliación quedan aislados
      // en merchantPrivate, accesible únicamente al admin y al dueño autenticado.
      await window.FB.saveMerchant(id, { ...(a.type === 'reparacion-de-celulares' ? { stock: (a.extra && a.extra.stock) || [], devices: (a.extra && a.extra.devices) || [] } : {}), works: (['albanil-y-construccion','electricista','plomero','pintor','soldador','carpintero','tecnico-de-aire-acondicionado','tecnico-en-computadoras-y-soporte','reparacion-de-celulares','instalacion-de-antenas-y-camaras','tecnico-en-paneles-solares'].includes(a.type) && a.extra && a.extra.works) || [], id: id, name: String(a.bizName || a.name).trim(), description: a.what || '', address: a.address || '', department: a.department || '', municipality: a.municipality || '', zone: a.zone || 'Comayagüela', shipFee: 0, commissionPct: 0, cover: '', status: 'published', visibility: 'all', category: a.type, kind: wholesale ? 'wholesale' : 'retail', activities: a.type === 'transportista' ? ['freight_transport'] : [], freightEnabled: a.type === 'transportista', audience: wholesale ? 'merchants' : 'public', updatedAt: now, coverProtected: true, ...((a.type === 'transportista' || a.type === 'mudanzas-y-fletes') && a.extra && a.extra.photo ? { services: a.extra.services || '', priceFrom: a.extra.price || '', coverage: a.extra.coverage || '', dests: a.extra.dests || '', photo: a.extra.photo, phone: a.phone || '', driverName: a.name, vehicleType: a.extra.tipo || '', capacity: (a.extra.cap || '') + ' ' + (a.extra.capUnit || '') } : {}) });
      await window.FB.saveMerchantPrivate(id, { sellerName: user, ownerName: a.name || '', ownerPhone: a.phone || '', ownerEmail: a.email || '', applicantUid: a.applicantUid || '', applicationId: a.id || '', profile: a.extra || {}, supply: { unit: a.unit || '', pack: a.pack || '', delivery: a.delivery || '', sellsTo: a.sellsTo || '', volume: a.volume || '' }, createdAt: now });
      await window.FB.bindRole(uid, { role: 'merchant', merchantId: id, username: user });
    }
    this.v2Cred = { kind: this.appType(a.type).label, name: a.name, user: user, pass: pass, phone: a.phone || '' };
    await window.FB.updateApplication(a.id, { status: 'approved', approvedAt: now, username: user, linkedId: linkedId });
    this.showNotification('✅ Solicitud aprobada. Envíale su usuario y clave');
  } catch (e) { console.error('approve', e); this.showNotification(this.v2AccessErr ? this.v2AccessErr(e) : 'No se pudo aprobar'); }
  this.v2Busy = false;
},
async rejectApplication(a) {
  if (!window.confirm('¿Rechazar la solicitud de ' + a.name + '?')) return;
  try { await window.FB.updateApplication(a.id, { status: 'rejected', rejectedAt: Date.now() }); } catch (e) { this.showNotification('No se pudo rechazar'); }
},
appWaLink() { const c = this.v2Cred; if (!c) return '#'; let p = String(c.phone || '').replace(/\D/g, ''); if (p.length === 8) p = '504' + p; return 'https://wa.me/' + p + '?text=' + encodeURIComponent(this.v2CredText() + '\nEntra en la app con «Entrar con mi usuario».'); },
async checkAppStatus() { this.appStatus = { loading: true }; let id = ''; try { id = localStorage.getItem('golosa_app_id') || ''; } catch (e) {} if (!id) { this.appStatus = { none: true }; return; } try { const r = await window.FB.getApplication(id); this.appStatus = r || { none: true }; } catch (e) { this.appStatus = { error: true }; } },
get myMid() { const m = this.sellerMerchantRec; return (m && m.id) || this.selectedMerchantId; },
get quotesIn() { const id = this.myMid; return (this.quotes || []).filter(q => q.supplierId === id); },
get quotesOut() { const id = this.myMid; return (this.quotes || []).filter(q => q.buyerMerchantId === id); },
get openQuotesIn() { return this.quotesIn.filter(q => q.status === 'open').length; },
get readyQuotesOut() { return this.quotesOut.filter(q => q.status === 'quoted').length; },
quoteStatusText(q) { return { open: '⏳ Esperando respuesta', quoted: '💬 Cotización recibida', accepted: '✅ Aceptada · pedido enviado', declined: '❌ El proveedor no puede cotizar', rejected: '🚫 Rechazada por el comprador' }[q.status] || q.status; },
get quoteEstimate() { const f = this.quoteForm; if (!f.p) return 0; const l = this.wsLevels(f.p)[f.li] || this.wsLevels(f.p)[0]; return (Number(f.qty) || 0) * (Number(l.price) || 0); },
quoteOpen(p) { const l0 = this.wsLevels(p)[0]; this.quoteForm = { open: true, p: p, li: 0, qty: Math.max(1, Number(l0.min) || 1), note: '', needBy: '' }; },
async quoteSend() {
  const f = this.quoteForm, p = f.p, me = this.sellerMerchantRec, qty = Number(f.qty) || 0;
  if (!p || !me) { this.showNotification('Tu cuenta todavía no está vinculada a un comercio'); return; }
  if (qty <= 0) { this.showNotification('Escribe la cantidad que necesitas'); return; }
  const l = this.wsLevels(p)[f.li] || this.wsLevels(p)[0];
  this.quoteBusy = true;
  try {
    await window.FB.ensureAnon();
    await window.FB.addQuote({ supplierId: p.merchantId, supplierName: p.merchantName || '', buyerMerchantId: me.id, buyerName: me.name || this.sellerName, buyerPhone: String(me.phone || me.whatsapp || '').trim(), buyerUid: window.FB.uid(), productId: p.id, productName: p.name, unit: p.unit || '', levelName: l.name, levelQty: Number(l.qty) || 1, qty: qty, listPrice: Number(l.price) || 0, note: String(f.note || '').trim(), needBy: String(f.needBy || '').trim() });
    this.quoteForm.open = false; this.wsView = 'quotes'; this.showNotification('💬 Cotización pedida a ' + (p.merchantName || 'el proveedor'));
  } catch (e) { console.error('quoteSend', e); this.showNotification(this.fbErr(e, 'No se pudo enviar. Revisa Internet')); }
  this.quoteBusy = false;
},
quoteReplyOpen(q) { this.qrForm = { id: q.id, total: '', days: '', valid: '', note: '' }; },
async quoteReplySend(q) {
  const f = this.qrForm, total = Number(f.total) || 0;
  if (total <= 0) { this.showNotification('Escribe el precio total de la cotización'); return; }
  try { await window.FB.updateQuote(q.id, { status: 'quoted', reply: { total: total, days: Number(f.days) || 0, valid: String(f.valid || '').trim(), note: String(f.note || '').trim(), at: Date.now() } }); this.qrForm.id = ''; this.showNotification('✅ Cotización enviada'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo enviar la cotización')); }
},
async quoteDecline(q) { if (!window.confirm('¿Decir que no puedes cotizar esto?')) return; try { await window.FB.updateQuote(q.id, { status: 'declined' }); } catch (e) { this.showNotification('No se pudo actualizar'); } },
async quoteReject(q) { if (!window.confirm('¿Rechazar esta cotización?')) return; try { await window.FB.updateQuote(q.id, { status: 'rejected' }); } catch (e) { this.showNotification('No se pudo actualizar'); } },
async quoteAccept(q) {
  const r = q.reply, me = this.sellerMerchantRec; if (!r || !me) { this.showNotification('No se pudo aceptar. Recarga la app'); return; }
  const sup = (this.wholesalers || []).find(m => m.id === q.supplierId) || { id: q.supplierId, name: q.supplierName };
  if (!window.confirm('¿Aceptar la cotización por ' + this.formatMoney(r.total) + '? Se enviará el pedido al proveedor.')) return;
  const now = Date.now(), total = Number(r.total) || 0;
  const items = [{ name: q.productName + ' · cotizado (' + q.qty + ' ' + q.levelName + ')', price: total, qty: 1, note: '' }];
  const order = { merchantId: sup.id, merchantName: sup.name || '', merchantZone: sup.zone || '', merchantCommissionPct: Number(sup.commissionPct) || 0, customerName: me.name || this.sellerName, phone: String(me.phone || me.whatsapp || '').trim(), address: me.address || '', items, note: 'Cotización aceptada' + (r.days ? ' · entrega en ' + r.days + ' día(s)' : ''), total, status: 'pending', createdAt: now, payMethod: 'cash', paid: false, paidWith: total, change: 0, prepMinutes: 15, etaAt: now + 900000, shipFee: 0, grandTotal: total, custPhoto: me.photo || '', wholesale: true, buyerMerchantId: me.id, buyerMerchantName: me.name || '' };
  if (this.merchantHasGps(me)) { order.custLat = Number(me.lat); order.custLng = Number(me.lng); order.custGpsAt = now; }
  try { await window.FB.ensureAnon(); order.custUid = window.FB.uid(); } catch (e) {}
  try { const dc = String(Math.floor(1000 + Math.random() * 9000)); order.delCodeH = await this.sha('dc:' + now + ':' + dc); localStorage.setItem('golosa_dc_' + now, dc); } catch (e) {}
  try { await window.FB.addOrder(order); await window.FB.updateQuote(q.id, { status: 'accepted', acceptedAt: now }); this.wsView = 'orders'; this.showNotification('🏭 Pedido enviado a ' + (sup.name || 'el proveedor')); }
  catch (e) { console.error('quoteAccept', e); this.showNotification(this.fbErr(e, 'No se pudo enviar el pedido. Revisa Internet')); }
},
notifyQuotes(l) {
  const prev = V2.qPrev, cur = {}, mid = this.myMid;
  (l || []).forEach(q => { cur[q.id] = q.status;
    if (prev) {
      if (q.supplierId === mid && !prev[q.id] && q.status === 'open') { this.showNotification('💬 ' + (q.buyerName || 'Un comercio') + ' pide cotización de ' + q.productName); v2Play('msg'); }
      if (q.buyerMerchantId === mid && prev[q.id] && prev[q.id] !== q.status && q.status === 'quoted') { this.showNotification('💬 ' + (q.supplierName || 'El proveedor') + ' te envió una cotización'); v2Play('msg'); }
    } });
  V2.qPrev = cur;
},
escrowText(o) { const e = o.escrow; if (!e) return ''; return { awaiting: '⏳ Golosa está verificando tu pago', held: '🛡️ Tu dinero está protegido: Golosa lo retiene hasta que recibas tu pedido', release_requested: '✅ Confirmaste la entrega. Golosa pagará al proveedor', disputed: '⚠️ Reportaste un problema. Golosa lo está revisando', released: '💵 Pago entregado al proveedor', refunded: '↩️ Tu dinero fue devuelto' }[e.status] || ''; },
escrowSellerText(o) { const e = o.escrow; if (!e) return ''; return { awaiting: '⏳ El comprador pagó con pago protegido. Golosa está verificando', held: '🛡️ Pago retenido por Golosa: puedes despachar con confianza', release_requested: '✅ El comprador confirmó la entrega. Golosa te liberará el pago', disputed: '⚠️ El comprador reportó un problema. Golosa lo está revisando', released: '💵 Pago liberado: ' + this.formatMoney(e.payout != null ? e.payout : o.total), refunded: '↩️ Pago devuelto al comprador' }[e.status] || ''; },
escrowFee(o) { return Math.round((Number(o.total) || 0) * (Number(o.merchantCommissionPct) || 0)) / 100; },
escrowGroup(f) { return { act: ['awaiting', 'release_requested', 'disputed'], held: ['held'], done: ['released', 'refunded'] }[f] || []; },
escrowCount(f) { const g = this.escrowGroup(f); return (this.orders || []).filter(o => o.escrow && g.includes(o.escrow.status)).length; },
get escrowList() { const g = this.escrowGroup(this.escFilter); return (this.orders || []).filter(o => o.escrow && g.includes(o.escrow.status)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); },
escrowOpen(o) { this.escrowForm = { open: true, o: o, data: '', name: '', msg: '', busy: false }; },
escrowPick(ev) {
  const f = ev.target.files && ev.target.files[0], F = this.escrowForm; F.msg = ''; F.data = ''; F.name = '';
  if (!f) return;
  if (!f.type.startsWith('image/')) { F.msg = 'Sube una imagen del comprobante'; return; }
  window.gxPhoto.upload(f, 'proofs').then(url => { F.data = url; F.name = f.name; }).catch(e => { F.msg = e.message; });
},
async escrowPay() {
  const F = this.escrowForm, o = F.o; if (!o) return;
  if (!F.data) { F.msg = 'Sube el comprobante de la transferencia'; return; }
  F.busy = true;
  try { const proofId = await window.FB.addProof(F.data, F.name, o.merchantId); await window.FB.updateOrder(o.id, { escrow: { status: 'awaiting', proofId: proofId, amount: Number(o.total) || 0, paidAt: Date.now() } }); F.open = false; this.showNotification('🛡️ Comprobante enviado. Golosa verificará tu pago'); }
  catch (e) { console.error('escrowPay', e); F.msg = this.fbErr(e, 'No se pudo enviar. Revisa Internet'); }
  F.busy = false;
},
async escrowReceived(o) { if (!window.confirm('¿Ya recibiste tu pedido completo y en buen estado? Golosa le pagará al proveedor.')) return; try { await window.FB.updateOrder(o.id, { 'escrow.status': 'release_requested', 'escrow.buyerConfirmedAt': Date.now() }); this.showNotification('✅ Gracias. Golosa pagará al proveedor'); } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo confirmar')); } },
async escrowProblem(o) { const r = String(window.prompt('Cuéntanos qué pasó con tu pedido:', '') || '').trim(); if (!r) return; try { await window.FB.updateOrder(o.id, { 'escrow.status': 'disputed', 'escrow.reason': r.slice(0, 400), 'escrow.disputedAt': Date.now() }); this.showNotification('⚠️ Golosa revisará tu caso'); } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo enviar')); } },
async escrowAdmin(o, act) {
  if (this.role !== 'admin') return; const now = Date.now(); let patch, msg;
  if (act === 'hold') { patch = { 'escrow.status': 'held', 'escrow.heldAt': now }; msg = '🛡️ Pago confirmado y retenido'; }
  else if (act === 'release') { const fee = this.escrowFee(o), payout = Math.round(((Number(o.total) || 0) - fee) * 100) / 100; if (!window.confirm('¿Liberar al proveedor ' + this.formatMoney(payout) + '? (Comisión de Golosa: ' + this.formatMoney(fee) + ')')) return; patch = { 'escrow.status': 'released', 'escrow.releasedAt': now, 'escrow.fee': fee, 'escrow.payout': payout }; msg = '💵 Pago liberado. Transfiere ' + this.formatMoney(payout) + ' al proveedor'; }
  else { if (!window.confirm('¿Devolver ' + this.formatMoney(o.total) + ' al comprador?')) return; patch = { 'escrow.status': 'refunded', 'escrow.refundedAt': now }; msg = '↩️ Marcado como devuelto. Transfiere el dinero al comprador'; }
  try { await window.FB.updateOrder(o.id, patch); this.showNotification(msg); } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo actualizar')); }
},
chatKey(b, sp) { return b + '__' + sp; },
chatSeenGet(k) { const m = window.__chatSeen || (window.__chatSeen = (function () { try { return JSON.parse(localStorage.getItem('golosa_chat_seen') || '{}'); } catch (e) { return {}; } })()); return m[k] || 0; },
chatMark() {
  const b = this.chatBox; if (!b.open) return; const k = this.chatKey(b.buyerId, b.supplierId);
  setTimeout(() => { const m = window.__chatSeen || (window.__chatSeen = {}); m[k] = Date.now(); try { localStorage.setItem('golosa_chat_seen', JSON.stringify(m)); } catch (e) {} this.chatTick = (this.chatTick || 0) + 1; }, 0);
},
chatMine(m) { return m.from === 'supplier' ? m.supplierId === this.myMid : m.buyerMerchantId === this.myMid; },
get chatMsgs() { const k = this.chatKey(this.chatBox.buyerId, this.chatBox.supplierId); return (this.chats || []).filter(m => m.threadId === k); },
get chatThreads() {
  this.chatTick; const by = {};
  (this.chats || []).forEach(m => { const t = by[m.threadId] || (by[m.threadId] = { key: m.threadId, buyerId: m.buyerMerchantId, supplierId: m.supplierId, buyerName: m.buyerName, supplierName: m.supplierName, last: m, unread: false }); if (m.createdAt >= t.last.createdAt) t.last = m; });
  return Object.values(by).map(t => { t.unread = !this.chatMine(t.last) && t.last.createdAt > this.chatSeenGet(t.key); return t; }).sort((a, b) => b.last.createdAt - a.last.createdAt);
},
get chatUnread() { return this.chatThreads.filter(t => t.unread).length; },
chatOpen(buyerId, supplierId, buyerName, supplierName) { this.chatBox = { open: true, buyerId: buyerId, supplierId: supplierId, buyerName: buyerName || '', supplierName: supplierName || '', text: '', busy: false }; },
async chatSend() {
  const b = this.chatBox, text = String(b.text || '').trim().slice(0, 500), me = this.sellerMerchantRec;
  if (!text || b.busy) return; if (!me || !b.buyerId || !b.supplierId) { this.showNotification('Tu cuenta todavía no está vinculada a un comercio'); return; }
  b.busy = true;
  try { await window.FB.addChat({ threadId: this.chatKey(b.buyerId, b.supplierId), buyerMerchantId: b.buyerId, buyerName: b.buyerName, supplierId: b.supplierId, supplierName: b.supplierName, from: this.myMid === b.supplierId ? 'supplier' : 'buyer', fromName: me.name || '', text: text }); b.text = ''; }
  catch (e) { console.error('chatSend', e); this.showNotification(this.fbErr(e, 'No se pudo enviar el mensaje')); }
  b.busy = false;
},
notifyChats(l) {
  const list = l || [], max = list.reduce((a, m) => Math.max(a, m.createdAt || 0), 0), prev = V2.chMax;
  if (prev != null) list.filter(m => (m.createdAt || 0) > prev && !this.chatMine(m)).forEach(m => {
    const open = this.chatBox.open && m.threadId === this.chatKey(this.chatBox.buyerId, this.chatBox.supplierId);
    if (!open) { this.showNotification('💬 ' + (m.fromName || 'Mensaje') + ': ' + String(m.text || '').slice(0, 60)); v2Play('msg'); }
  });
  V2.chMax = Math.max(prev || 0, max);
},
toggleFav(item) { if (!Array.isArray(this.favs)) this.favs = []; const k = String(item && item.name || ''), i = this.favs.indexOf(k); if (i >= 0) this.favs.splice(i, 1); else this.favs.push(k); try { localStorage.setItem('golosa_favs', JSON.stringify(this.favs)); } catch (e) {} },
isFav(item) { return Array.isArray(this.favs) && this.favs.indexOf(String(item && item.name || '')) >= 0; },
rememberOrder(o) { try { if (o) localStorage.setItem(this.orderKey(), JSON.stringify(o)); } catch (e) {} },
forgetOrder() { try { localStorage.removeItem(this.orderKey()); } catch (e) {} },
isActiveOrder(o) { return !!o && (o.status === 'pending' || o.status === 'confirmed' || o.status === 'on_the_way'); },
watchLiveOrder(id) {
if (this.orderLiveUn) { try { this.orderLiveUn(); } catch (e) {} this.orderLiveUn = null; }
if (!id || !window.FB || !window.FB.watchOrder) return;
const un = window.FB.watchOrder(id, d => { if (!d) return; this.orderLive = d; if (this.isActiveOrder(d)) this.rememberOrder(d); else this.forgetOrder(); });
this.orderLiveUn = un; this.unsubs.push(un);
},
restoreOrder() {
let o = null; try { o = JSON.parse(localStorage.getItem(this.orderKey()) || 'null'); } catch (e) {}
if (!o) return;
if (o.createdAt && this.isActiveOrder(o) && Date.now() - o.createdAt < 12 * 3600 * 1000) { this.orderSent = o; this.startClock(); this.watchLiveOrder(o.id); }
else this.forgetOrder();
},
syncOrderFromList(l) {
const list = l || [];
let cur = this.orderSent;
if (cur) {
const m = list.find(x => x.createdAt === cur.createdAt);
if (m) { if (!cur.id) { this.orderSent = Object.assign({}, cur, { id: m.id }); } if (this.isActiveOrder(m)) this.rememberOrder(m); else this.forgetOrder(); cur = m; }
if (this.isActiveOrder(cur) || this.isActiveOrder(this.orderLive)) return;
}
const act = list.find(o => this.isActiveOrder(o));
if (act && (!this.orderSent || act.createdAt !== this.orderSent.createdAt)) { this.orderSent = act; this.rememberOrder(act); this.startClock(); this.watchLiveOrder(act.id); }
},
get currentOrder() { if (!this.orderSent) return null; return this.myOrders.find(x => x.createdAt === this.orderSent.createdAt) || (this.orderLive && this.orderLive.createdAt === this.orderSent.createdAt ? this.orderLive : null) || this.orderSent; },
get remainingSecs() { const o = this.currentOrder; if (!o) return 0; return Math.max(0, Math.ceil(((o.etaAt || (o.createdAt + 900000)) - this.nowTs) / 1000)); },
get etaMinutes() { return Math.ceil(this.remainingSecs / 60); },
get biz() { const m = this.sellerMerchantRec; const t = m ? this.appType(m.category) : {}; return (m && window.GOLOSA_BIZ[m.category]) || window.GOLOSA_BIZ[t.kind] || window.GOLOSA_BIZ.generic; },
// Cada vendedor ve solo los movimientos de su propio comercio
get myHistory() {
if (this.role !== 'seller') return this.history;
const mid = this.selectedMerchantId;
const old = new Set(this.orders.filter(o => o.merchantId === mid).map(o => 'Pedido en línea: ' + this.itemsText(o) + ' (' + o.customerName + ')'));
return this.history.filter(h => h.merchantId ? h.merchantId === mid : old.has(h.description));
},
    attrText(p) { return Object.values((p && p.attrs) || {}).filter(Boolean).join(' · '); },
    get sellerMerchantRec() { return (this.merchants || []).find(x => x.id === this.selectedMerchantId) || null; },
get heroPhoto() { const m = this.sellerMerchantRec; return (this.cfg && this.cfg.sellerPhoto) || (m && (m.cover || m.tempCover)) || ''; },
get heroName() { const m = this.sellerMerchantRec; return (m && m.name) || (this.merchantSellerEdit && this.merchantSellerEdit.name) || (this.cfg && this.cfg.sellerDisplay) || this.sellerName || 'Mi comercio'; },
get timerText() { const s = this.remainingSecs; return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); },
get timerMsg() { return this.remainingSecs > 0 ? 'Tiempo estimado de entrega' : 'Tu desayuno ya debe estar listo'; },
get orderStatus() { const o = this.currentOrder; return o ? o.status : 'pending'; },
get prepPct() { const o = this.currentOrder; const tot = ((o && o.prepMinutes) || 15) * 60; return Math.min(100, Math.max(0, 100 - this.remainingSecs / tot * 100)); },
get webauthnOk() { return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext); },
b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); },
unb64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); },
async enableBio() {
try {
const cred = await navigator.credentials.create({ publicKey: {
challenge: crypto.getRandomValues(new Uint8Array(32)),
rp: { name: 'Golosa' },
user: { id: new TextEncoder().encode(this.cust.phone), name: this.cust.phone, displayName: this.cust.name },
pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
timeout: 60000 } });
this.cust.credId = this.b64(cred.rawId);
try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
this.showNotification('Huella / patrón activado');
} catch (e) { this.showNotification('No se pudo activar. El celular debe tener huella o patrón configurado'); }
},
async bioEnter() {
try {
await navigator.credentials.get({ publicKey: {
challenge: crypto.getRandomValues(new Uint8Array(32)),
allowCredentials: [{ type: 'public-key', id: this.unb64(this.cust.credId) }],
userVerification: 'required', timeout: 60000 } });
if (window.FB && window.FB.myRole) {
  const r = await window.FB.myRole();
  if (!r || r.role !== 'customer' || r.uid !== this.cust.uid) { this.authError = 'Por seguridad, inicia sesión una vez con tu contraseña para reactivar la huella en este dispositivo.'; return; }
}
if (window.FB && window.FB.setScope) window.FB.setScope({ role: 'customer' });
this.startCustomer();
} catch (e) { this.authError = 'No se pudo verificar. Usa tu contraseña.'; }
},
async resetPass() {
const ph = String(this.resetPhone).replace(/\D/g, '');
if (!this.cust || ph !== this.cust.phone) { this.authError = 'Ese celular no coincide con el de tu cuenta'; return; }
const p = String(this.custForm.pass);
if (p.length < 4 || p === '1234') { this.authError = 'Crea una clave de 4 o más caracteres (distinta de 1234)'; return; }
this.cust.pass = await this.custHash(this.cust.phone, p);
try { localStorage.setItem('sabor_customer', JSON.stringify(this.cust)); } catch (e) {}
this.custForm.pass = '';
this.startCustomer();
},
stopSubs() {
(this.unsubs || []).forEach(u => { try { u(); } catch (e) {} }); this.unsubs = []; this.orderLiveUn = null;
},
startCustomer() {
this.stopSubs();
if (window.FB && window.FB.setScope) window.FB.setScope({ role: 'customer' });
this.role = 'customer'; this.authError = ''; this.customerView = 'categories'; this.customerCategory = ''; this.menuQuery = '';
this.restoreOrder();
if (window.FB) this.unsubs.push(window.FB.watchMyOrders(this.cust.phone, l => { this.custNotifyRider(l); this.myOrders = l; this.syncOrderFromList(l); }));
this.startConfig(); this.custSyncProfile();
try { this.offersSeen = JSON.parse(localStorage.getItem('sabor_offers_seen_' + this.cust.phone) || '[]'); } catch (e) { this.offersSeen = []; }
if (window.FB) this.unsubs.push(window.FB.watchOffers(this.cust.phone, (l, added) => {
this.offers = l;
if (added.length) { this.showNotification('🎁 ¡Tienes una oferta nueva!'); try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {} }
}));
},
startStaff() {
this.stopSubs();
try { if (window.FB) this.fbInit(); } catch (e) {}
try { if (this.role === 'admin' && window.FB && window.FB.ensureAudience) window.FB.migrateSecurity().then(() => window.FB.ensureAudience()).then(r => { if (r && !r.skipped && (r.merchants || r.products)) this.showNotification('✅ Visibilidad preparada: ' + r.merchants + ' comercios, ' + r.products + ' productos'); }).catch(e => console.warn('ensureAudience', e)); } catch (e) {}
try { this.audioCtx = this.audioCtx || new (window.AudioContext || window.webkitAudioContext)(); this.audioCtx.resume(); } catch (e) {}
try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {}
if (window.FB) this.unsubs.push(window.FB.watchOrders((list, added) => {
this.orders = this.v2OrdersFor(list);
this.checkNewPending(list, added);
}));
if (window.FB) this.unsubs.push(window.FB.watchRiders(l => { this.riders = l; }));
if (window.FB && window.FB.watchVisibility) this.unsubs.push(window.FB.watchVisibility(d => { this.gvLoaded = !!d.visibilityMatrix; const g = window.gvMerge(d); this.gv = g.cfg; if (this.role === 'admin' && this.gvLoaded && g.added) window.FB.saveVisibility(JSON.parse(JSON.stringify(g.cfg))).catch(() => {}); this.gvSync(); this.gvWholesale(); }));
if (this.role === 'admin' && window.FB && window.FB.watchApplications) this.unsubs.push(window.FB.watchApplications(l => { this.applications = l; }));
if (this.role === 'seller' && window.FB && window.FB.watchWholesalers) {
this.gvKey = ''; this.gvWholesale(); this.unsubs.push(() => this.gvStop());
this.unsubs.push(window.FB.watchMyWholesale(l => { this.notifyWholesale(l); this.myWholesale = l; }));
if (window.FB.watchChats) this.unsubs.push(window.FB.watchChats(l => { this.notifyChats(l); this.chats = l; }));
if (window.FB.watchQuotes) this.unsubs.push(window.FB.watchQuotes(l => { this.notifyQuotes(l); this.quotes = l; }));
}
this.startConfig(); if (window.FB) this.unsubs.push(window.FB.watchPayments(null, l => { this.payments = l; }));
if (window.FB) this.unsubs.push(window.FB.watchResets(l => { this.resets = l; }));
if (window.FB && window.FB.watchMerchantPrivate) this.unsubs.push(window.FB.watchMerchantPrivate(l => { const mp = {}; l.forEach(x => { mp[x.id] = x; }); this.merchantPriv = mp; }));
if (this.role === 'admin' && window.FB && window.FB.watchUserRoles) this.unsubs.push(window.FB.watchUserRoles(l => { this.userRoles = l; }));
if (this.role === 'admin' && window.FB) this.unsubs.push(window.FB.watchReferrals((l, ch) => {
this.referrals = l;
ch.forEach(r => {
if (r.type === 'added') { this.showNotification('👋 Nuevo referido: ' + r.friendName); this.playTone(); }
else if (r.firstOrder && !r.rewardSent && this.inRange(r)) { this.showNotification('🛒 ' + r.friendName + ' hizo su primera compra'); this.playTone(); }
});
}));
},
checkNewPending(list, added) {
const seen = this._seenPend || (this._seenPend = {});
const mine = o => !!o && o.status === 'pending' && (this.role !== 'seller' || this.v2Own(o));
const initial = !this._pendInit; this._pendInit = true;
const fresh = [];
(list || []).forEach(o => { if (o.status === 'pending') { if (!seen[o.id] && mine(o) && (this.role === 'seller' || !initial)) fresh.push(o); seen[o.id] = 1; } });
(added || []).forEach(o => { if (mine(o) && !fresh.some(x => x.id === o.id)) fresh.push(o); });
if (fresh.length) this.notifyOrder(fresh[fresh.length - 1]);
try { this.v2Tick(); } catch (e) {}
},
notifyOrder(o) {
this.newOrderBanner = 'Nuevo pedido de ' + o.customerName + ' (' + this.formatMoney(o.total) + ')';
if (this.role !== 'seller') this.playTone();
try { if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {}
try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Nuevo pedido', { body: o.customerName + ': ' + this.itemsText(o) }); } catch (e) {}
},
playTone() {
try {
const ctx = this.audioCtx || new (window.AudioContext || window.webkitAudioContext)(); this.audioCtx = ctx; if (ctx.state === 'suspended') ctx.resume();
const notes = [659, 784, 988, 784, 988, 1319]; let t = ctx.currentTime;
for (let r = 0; r < 2; r++) notes.forEach(f => {
const o = ctx.createOscillator(), g = ctx.createGain();
o.type = 'sine'; o.frequency.value = f;
g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.3); t += 0.3;
});
} catch (e) {}
},
logout() {
if (this.role === 'admin' || this.role === 'seller') { if (window.FB && window.FB.signOutUser) window.FB.signOutUser().catch(() => {}); }
if (window.FB && window.FB.setScope) window.FB.setScope({}); this.v2Auth = ''; this.merchantPriv = {}; this.userRoles = []; this.v2Cred = null;
if (window.FB && window.FB.SECURE) window.FB.googleSignOut().catch(() => {});
this.riderCleanup(); this.closeTrack();
if (V2.supUnsub) { try { V2.supUnsub(); } catch (e) {} V2.supUnsub = null; } V2.supKey = ''; V2.supGot = false; V2.supReady = false; this.supAll = [];
this.unsubs.forEach(u => { try { u(); } catch (e) {} }); this.unsubs = [];
this.stopClock(); this.orderLive = null; this.orderLiveUn = null; this.showThanks = false; this._seenPend = {}; this._pendInit = false; this.newOrderBanner = null; this.wholesalers = []; this.wholesaleProducts = []; this.myWholesale = []; this.wsSel = ''; this.wsCart = {}; this.wsCartSup = ''; this.wsView = 'catalog'; V2.wsPrev = null;
this.role = null; this.authView = this.preferredAuthView(); if (this.authView === 'riderLogin') this.riderLoadDev(); this.authPass = ''; this.authName = ''; this.orders = []; this.myOrders = []; this.offers = []; this.referrals = []; this.cart = {}; this.orderSent = null; this.showCustPass = false;
try { if (window.FB) this.fbInit(); } catch (e) {}
},
itemsText(o) { return (o.items || []).map(i => i.qty + ' x ' + i.name + (i.note ? ' (' + i.note + ')' : '')).join(', '); },
// ---------- Persistencia local del cliente ----------
DRAFT_KEY: 'golosa_draft_v1',
get draftSnapshot() {
  const cart = {}; Object.keys(this.cart || {}).forEach(k => { if (this.cart[k] > 0) cart[k] = this.cart[k]; });
  const names = Object.keys(cart).concat((this.customCart || []).map(c => c.name)); const notes = {};
  Object.keys(this.itemNotes || {}).forEach(k => { if (names.includes(k) && this.itemNotes[k]) notes[k] = this.itemNotes[k]; });
  return JSON.stringify({ cart, customCart: this.customCart || [], orderNote: this.orderNote || '', itemNotes: notes, merchantId: this.selectedMerchantId || '', address: (this.cust && this.cust.address) || '', name: (this.cust && this.cust.name) || (this.custForm && this.custForm.name) || '', phone: (this.cust && this.cust.phone) || (this.custForm && this.custForm.phone) || '' });
},
saveCustDraft(snap) {
  try {
    const d = JSON.parse(snap); let old = {};
    try { old = JSON.parse(localStorage.getItem(this.DRAFT_KEY) || '{}') || {}; } catch (e) {}
    if (this.role !== 'customer') { d.cart = old.cart || {}; d.customCart = old.customCart || []; d.orderNote = old.orderNote || ''; d.itemNotes = old.itemNotes || {}; d.merchantId = old.merchantId || d.merchantId; }
    d.address = d.address || old.address || ''; d.name = d.name || old.name || ''; d.phone = d.phone || old.phone || ''; d.ts = Date.now();
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(d));
  } catch (e) {}
},
restoreCustDraft() {
  try {
    const raw = localStorage.getItem(this.DRAFT_KEY); if (!raw) return;
    const d = JSON.parse(raw) || {};
    if (d.cart && typeof d.cart === 'object') { const c = {}; Object.keys(d.cart).forEach(k => { const q = Math.floor(Number(d.cart[k])); if (q > 0) c[k] = q; }); this.cart = c; }
    if (Array.isArray(d.customCart)) this.customCart = d.customCart.filter(x => x && x.name).map(x => ({ name: String(x.name), price: Number(x.price) || 0, qty: Math.max(1, Math.floor(Number(x.qty)) || 1) }));
    if (typeof d.orderNote === 'string') this.orderNote = d.orderNote;
    if (d.itemNotes && typeof d.itemNotes === 'object') this.itemNotes = d.itemNotes;
    if (d.merchantId) this.selectedMerchantId = d.merchantId;
    if (this.cust && !this.cust.address && d.address) this.cust.address = d.address;
    if (d.name && !this.custForm.name) this.custForm.name = d.name;
    if (d.phone && !this.custForm.phone) this.custForm.phone = d.phone;
  } catch (e) {}
},
bindCustDraft() {
  this.$watch('draftSnapshot', v => this.saveCustDraft(v));
  // si el comercio guardado ya no existe, volver al primero disponible
  this.$watch('merchants', l => { if (l && l.length && this.selectedMerchantId && !l.some(m => m.id === this.selectedMerchantId)) this.selectedMerchantId = l[0].id; });
},
// ---------- Pedir de nuevo ----------
reorderFrom(o) {
  if (!o || !(o.items || []).length) return;
  if (o.merchantId && o.merchantId !== this.selectedMerchantId && this.merchants.some(m => m.id === o.merchantId)) this.selectedMerchantId = o.merchantId;
  const menu = this.visibleMenu || [];
  const cart = Object.assign({}, this.cart), custom = (this.customCart || []).slice(), notes = Object.assign({}, this.itemNotes);
  let added = 0, missing = 0;
  o.items.forEach(it => {
    const q = Math.max(1, Math.floor(Number(it.qty)) || 1); const m = menu.find(x => x.name === it.name);
    if (m) { cart[m.name] = (cart[m.name] || 0) + q; added++; if (it.note) notes[m.name] = it.note; }
    else if (/ \+ /.test(it.name) || String(it.name).indexOf('Desayuno a tu gusto') === 0) { custom.push({ name: it.name, price: Number(it.price) || 0, qty: q }); added++; if (it.note) notes[it.name] = it.note; }
    else missing++;
  });
  this.cart = cart; this.customCart = custom; this.itemNotes = notes;
  if (o.note && !this.orderNote) this.orderNote = o.note;
  this.custTab = 'menu';
  this.showNotification(added ? ('🔁 ' + added + ' producto(s) agregados a tu carrito' + (missing ? ' · ' + missing + ' ya no disponible(s)' : '')) : 'Esos productos ya no están disponibles');
},
// ---------- Cierre de caja (vendedora) ----------
get cashDayKey() { return (this.selectedMerchantId || '_') + '|' + new Date().toLocaleDateString('en-CA'); },
get cashClose() {
  const list = this.confirmedToday.filter(o => o.status !== 'rejected');
  const sum = f => { const a = list.filter(f); return { n: a.length, total: a.reduce((s, o) => s + (Number(o.total) || 0), 0) }; };
  const cash = sum(o => o.payMethod === 'cash'), transfer = sum(o => o.payMethod === 'transfer'), other = sum(o => o.payMethod !== 'cash' && o.payMethod !== 'transfer');
  const counter = this.liquidation.counter, cashTotal = cash.total + counter;
  return { cash, transfer, other, counter, cashTotal, transferTotal: transfer.total, total: cashTotal + transfer.total + other.total };
},
get cashClosedToday() { return (this.cashClosures || {})[this.cashDayKey] || null; },
loadCashClosures() { try { this.cashClosures = JSON.parse(localStorage.getItem('golosa_cierres_v1') || '{}') || {}; } catch (e) { this.cashClosures = {}; } },
closeCash() {
  const c = this.cashClose;
  if (!window.confirm('¿Cerrar la caja de hoy?\nEfectivo: ' + this.formatMoney(c.cashTotal) + '\nTransferencia: ' + this.formatMoney(c.transferTotal) + '\nTotal: ' + this.formatMoney(c.total))) return;
  const rec = { closedAt: Date.now(), by: this.sellerName || '', cash: c.cashTotal, cashOnline: c.cash.total, counter: c.counter, transfer: c.transferTotal, other: c.other.total, total: c.total, orders: c.cash.n + c.transfer.n + c.other.n };
  const all = Object.assign({}, this.cashClosures); all[this.cashDayKey] = rec;
  Object.entries(all).sort((a, b) => (b[1].closedAt || 0) - (a[1].closedAt || 0)).slice(60).forEach(e => { delete all[e[0]]; });
  this.cashClosures = all;
  try { localStorage.setItem('golosa_cierres_v1', JSON.stringify(all)); this.showNotification('🧾 Caja cerrada y guardada'); } catch (e) { this.showNotification('Caja cerrada, pero no se pudo guardar en este dispositivo'); }
},
cashCloseText() {
  const c = this.cashClose; const m = this.merchants.find(x => x.id === this.selectedMerchantId);
  return ['🧾 Cierre de caja · ' + (m ? m.name : 'Golosa') + ' · ' + new Date().toLocaleDateString('es-HN'),
    '💵 Efectivo online: ' + this.formatMoney(c.cash.total) + ' (' + c.cash.n + ')', '🏪 Mostrador: ' + this.formatMoney(c.counter),
    '💵 TOTAL EFECTIVO: ' + this.formatMoney(c.cashTotal), '🏦 TOTAL TRANSFERENCIA: ' + this.formatMoney(c.transferTotal) + ' (' + c.transfer.n + ')',
    (c.other.n ? 'Sin método indicado: ' + this.formatMoney(c.other.total) + '\n' : '') + 'TOTAL DEL DÍA: ' + this.formatMoney(c.total)].join('\n');
},
async shareCashClose() {
  const txt = this.cashCloseText();
  try { if (navigator.share) { await navigator.share({ title: 'Cierre de caja', text: txt }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(txt); this.showNotification('Resumen copiado'); } catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank'); }
},
// ---------- Repartidor: pasos de entrega y contacto ----------
// ---------- Mapa en vivo dentro de la pestaña Pedido (cliente) ----------
bindInlineTrack() {
  this.$watch('inlineTrackKey', k => {
    if (k) { const o = this.trackableOrder; this.$nextTick(() => setTimeout(() => { if (this.inlineTrackKey === k && o) this.openTrackInline(o); }, 60)); }
    else if (this.trackInline) this.closeTrack();
  });
},
openTrackInline(o) {
  if (!o || !window.L) return;
  if (this.showTrack) this.closeTrack();
  this.trackMode = 'customer'; this.trackInline = true; this.trackOrder = o; this.trackFollow = true; this.trackMe = null; this.trackRoute = null; this.showTrack = true;
  this.nowTs = Date.now();
  TRK.timer = setInterval(() => { this.nowTs = Date.now(); }, 1000);
  setTimeout(() => {
    if (!this.showTrack || !this.trackInline) return;
    if (!document.getElementById('trkMapInline')) { this.closeTrack(); return; }
    this.trackBuildMap(); this.trackApply(o);
    if (!Number.isFinite(o.custLat)) this.trackLocateMe();
    if (window.FB) TRK.unsub = window.FB.watchOrder(o.id, d => { if (d) this.trackApply(d); });
  }, 120);
},
// ---------- Enlaces de navegación ----------
numOrNaN(v) { return (v === null || v === undefined || v === '') ? NaN : Number(v); },
mapsLink(lat, lng, q) { const a = this.numOrNaN(lat), b = this.numOrNaN(lng); return Number.isFinite(a) && Number.isFinite(b) ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + a + ',' + b : 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(q || ''); },
wazeLink(lat, lng, q) { const a = this.numOrNaN(lat), b = this.numOrNaN(lng); return Number.isFinite(a) && Number.isFinite(b) ? 'waze://?ll=' + a + ',' + b + '&navigate=yes' : 'waze://?q=' + encodeURIComponent(q || '') + '&navigate=yes'; },
// ---------- Ubicación GPS del comercio (para recoger pedidos) ----------
merchantHasGps(m) { return !!m && Number.isFinite(this.numOrNaN(m.lat)) && Number.isFinite(this.numOrNaN(m.lng)); },
merchantOf(o) { return (this.merchants || []).find(x => x.id === (o && o.merchantId)) || null; },
pickupLL(o) { const m = this.merchantOf(o); return this.merchantHasGps(m) ? [Number(m.lat), Number(m.lng)] : null; },
saveMerchantGps() {
  const m = this.sellerMerchantRec || this.merchants.find(x => x.id === this.selectedMerchantId) || this.merchants[0];
  if (!m) { this.showNotification('No se encontró tu negocio'); return; }
  if (!navigator.geolocation) { this.showNotification('Este dispositivo no tiene GPS. Pega las coordenadas abajo.'); return; }
  this.merchantGpsBusy = true;
  navigator.geolocation.getCurrentPosition(async p => {
    try {
      const acc = Math.round(p.coords.accuracy || 0);
      if (acc > 150 && !window.confirm('La precisión es baja (±' + acc + ' m). Sal a un lugar abierto o acércate a una ventana. ¿Guardar de todos modos?')) { this.merchantGpsBusy = false; return; }
      await window.FB.saveMerchant(m.id, { lat: p.coords.latitude, lng: p.coords.longitude, locAcc: acc, locAt: Date.now(), locBy: this.sellerName || '' });
      this.showNotification('📍 Ubicación del negocio guardada (±' + acc + ' m)');
    } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar la ubicación')); }
    this.merchantGpsBusy = false;
  }, e => {
    this.merchantGpsBusy = false;
    this.showNotification(e && e.code === 1 ? 'Permiso de ubicación denegado. Actívalo en los ajustes o pega las coordenadas.' : 'No se pudo obtener el GPS. Inténtalo afuera o pega las coordenadas.');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
},
async saveMerchantLocText() {
  const m = this.sellerMerchantRec || this.merchants.find(x => x.id === this.selectedMerchantId) || this.merchants[0];
  if (!m) return;
  const s = String(this.merchantLocText || '');
  const r = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|ll|query|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/) || s.match(/(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)/);
  if (!r) { this.showNotification('No encontré coordenadas. Los enlaces cortos no sirven: abre el enlace en Maps y copia las coordenadas (ej: 14.0723, -87.1921).'); return; }
  const lat = Number(r[1]), lng = Number(r[2]);
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) { this.showNotification('Coordenadas no válidas'); return; }
  if (!(lat > 12 && lat < 16.6 && lng > -89.5 && lng < -83) && !window.confirm('Esas coordenadas quedan fuera de Honduras. ¿Guardar de todos modos?')) return;
  try { await window.FB.saveMerchant(m.id, { lat, lng, locAcc: null, locAt: Date.now(), locBy: this.sellerName || '' }); this.merchantLocText = ''; this.showNotification('📍 Ubicación del negocio guardada'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar la ubicación')); }
},
riderPhoneDigits(p) { const d = String(p || '').replace(/\D/g, ''); return d.length === 8 ? '504' + d : d; },
riderWaUrl(o) { return 'https://wa.me/' + this.riderPhoneDigits(o && (o.deliveryPhone || o.phone)) + '?text=' + encodeURIComponent('Hola ' + ((o && o.customerName) || '') + ', soy ' + (this.riderName || 'tu repartidor') + ' de Golosa. Voy en camino con tu pedido.'); },
async riderArrive(o) {
  try { await window.FB.updateOrder(o.id, { arrivedAt: Date.now() }); this.showNotification('📍 Marcaste que llegaste. Ahora entrega el pedido'); }
  catch (e) { this.showNotification('No se pudo marcar. Revisa Internet'); }
},
openItem(item) { this.itemSel = item; this.itemComps = []; this.showItem = true; },
toggleComp(i) { const k = this.itemComps.indexOf(i); if (k >= 0) this.itemComps.splice(k, 1); else this.itemComps.push(i); },
get itemPrice() { const it = this.itemSel; if (!it) return 0; return (Number(it.price) || 0) + (it.comps || []).reduce((a, c, i) => a + (this.itemComps.includes(i) ? (Number(c.price) || 0) : 0), 0); },
addItem(buy) {
const it = this.itemSel; if (!it) return;
if (this.itemComps.length === 0) { this.changeQty(it, 1); }
else { const names = this.itemComps.slice().sort((a, b) => a - b).map(i => it.comps[i].name); this.customCart.push({ name: it.name + ' + ' + names.join(', '), price: this.itemPrice, qty: 1 }); }
this.showItem = false;
if (buy) this.openCheckout(); else this.showNotification('Agregado al pedido. ¡Sigue comprando!');
},
changeQty(item, d) { const q = Math.max(0, (this.cart[item.name] || 0) + d); this.cart = Object.assign({}, this.cart, { [item.name]: q }); },
selectCustomerMerchant(m) { this.selectedMerchantId=m.id; this.cart={}; this.customCart=[]; this.menuQuery=''; this.customerView='catalog'; },
// ===== Aprobación de publicaciones (vendedora envía · administrador aprueba) =====
prodSig(p) { return JSON.stringify([String(p.name||'').trim(), Number(p.price)||0, p.desc||'', p.category||'', (p.images&&p.images[0])||p.image||'', (p.images||[]).length, (p.comps||[]).map(c=>[c.name,Number(c.price)||0]), (p.levels||[]).map(l=>[l.name,Number(l.qty)||0,Number(l.price)||0,Number(l.min)||1]), Object.entries(p.attrs||{}).filter(e=>e[1]).sort()]); },
dishProdId(d, mid) { return 'dish-' + mid + '-' + d.id; },
dishStatus(d) { const p = (this.merchantProducts||[]).find(x => x.id === this.dishProdId(d, this.selectedMerchantId)); if (!p) return '📝 Sin enviar'; return this.approvalLabel(p); },
approvalLabel(p) { const a = p.approval || 'approved'; return a === 'pending' ? '⏳ En revisión del administrador' : (a === 'rejected' ? '❌ No aprobado' : '✅ Aprobado · visible para clientes'); },
compsText(p) { return (p.comps||[]).map(c => c.name + ' +' + (Number(c.price)||0)).join(', '); },
async submitMenuForApproval() {
const m = this.merchants.find(x => x.id === this.selectedMerchantId) || this.merchants[0];
if (!m) { this.showNotification('Tu cuenta todavía no está vinculada a un comercio'); return; }
let addr = '';
try { addr = localStorage.getItem('sabor_address') || m.address || ''; } catch (e) { addr = m.address || ''; }
const a = window.prompt('Dirección del negocio (se muestra a los clientes):', addr);
if (a === null) return;
try { localStorage.setItem('sabor_address', a); } catch (e) {}
try {
let sent = 0;
for (const d of this.dishes) {
const id = this.dishProdId(d, m.id);
const old = (this.merchantProducts||[]).find(x => x.id === id);
const img = d.image || '';
const data = { id, merchantId: m.id, merchantName: m.name, name: d.name, price: Number(d.price)||0, desc: d.desc||'', category: 'Platos', images: img ? [img] : [], image: img, comps: (d.comps||[]).map(c => ({ name: c.name, price: Number(c.price)||0 })), available: old ? old.available !== false : true, source: 'menu', priceBy: 'seller', sellerPrice: null, updatedAt: Date.now() };
if (old && old.priceBy === 'admin' && Number(old.sellerPrice) === data.price) { data.price = Number(old.price)||0; data.priceBy = 'admin'; data.sellerPrice = old.sellerPrice; }
const same = old && this.prodSig(old) === this.prodSig(data);
data.approval = same ? (old.approval || 'approved') : 'pending';
if (!same) { data.submittedAt = Date.now(); data.rejectNote = ''; sent++; }
await window.FB.saveMerchantProduct(id, data);
}
const nb = { price: Number(this.build.price)||0, options: this.build.options||[] };
const cur = { price: Number(this.menuBuild && this.menuBuild.price)||0, options: (this.menuBuild && this.menuBuild.options)||[] };
const mp = { address: a || m.address || '' };
if (JSON.stringify(nb) !== JSON.stringify(cur)) { mp.pendingBuild = nb; mp.buildApproval = 'pending'; }
await window.FB.saveMerchant(m.id, mp);
this.showNotification(sent || mp.buildApproval ? 'Menú enviado al administrador para aprobación' : 'No hay cambios nuevos por aprobar');
} catch (e) { this.showNotification(this.fbErr(e, 'No se pudo enviar. Revisa Internet')); }
},
get pendingPublications() { const p = (this.merchantProducts||[]).filter(x => x.approval === 'pending').length; const b = (this.merchants||[]).filter(m => m.buildApproval === 'pending').length; return p + b; },
get publicationGroups() { const only = this.pubFilter === 'pending'; return (this.merchants||[]).map(m => { let items = (this.merchantProducts||[]).filter(p => p.merchantId === m.id); const pending = items.filter(p => p.approval === 'pending').length + (m.buildApproval === 'pending' ? 1 : 0); if (only) items = items.filter(p => p.approval === 'pending'); items = items.slice().sort((a,b) => (b.submittedAt||b.updatedAt||0) - (a.submittedAt||a.updatedAt||0)); return { merchant: m, items, pending, showBuild: m.buildApproval === 'pending' }; }).filter(g => g.items.length || g.showBuild); },
async approveProduct(p) { if (this.role !== 'admin') return; try { await window.FB.saveMerchantProduct(p.id, { approval: 'approved', approvedAt: Date.now(), rejectNote: '' }); this.showNotification('Aprobado: ' + p.name); } catch (e) { this.showNotification(this.fbErr(e)); } },
async rejectProduct(p) { if (this.role !== 'admin') return; const note = window.prompt('Motivo para el comercio (opcional):', ''); if (note === null) return; try { await window.FB.saveMerchantProduct(p.id, { approval: 'rejected', rejectNote: note, rejectedAt: Date.now() }); this.showNotification('No aprobado: ' + p.name); } catch (e) { this.showNotification(this.fbErr(e)); } },
async editProductPrice(p) { if (this.role !== 'admin') return; const v = window.prompt('Nuevo precio en Lps para "' + p.name + '":', p.price); if (v === null) return; const n = Number(String(v).replace(',', '.')); if (!isFinite(n) || n < 0 || String(v).trim() === '') { this.showNotification('Precio no válido'); return; } try { await window.FB.saveMerchantProduct(p.id, { price: n, priceBy: 'admin', sellerPrice: (p.priceBy === 'admin' && p.sellerPrice != null) ? p.sellerPrice : (Number(p.price)||0) }); this.showNotification('Precio actualizado a ' + this.formatMoney(n)); } catch (e) { this.showNotification(this.fbErr(e)); } },
async approveAllMerchant(m) { if (this.role !== 'admin') return; const list = (this.merchantProducts||[]).filter(x => x.merchantId === m.id && x.approval === 'pending'); if (!confirm('¿Aprobar todo lo pendiente de ' + m.name + '?')) return; try { for (const x of list) await window.FB.saveMerchantProduct(x.id, { approval: 'approved', approvedAt: Date.now(), rejectNote: '' }); if (m.buildApproval === 'pending' && m.pendingBuild) await this.approveBuild(m, true); this.showNotification('Todo aprobado para ' + m.name); } catch (e) { this.showNotification(this.fbErr(e)); } },
async approveBuild(m, quiet) { if (this.role !== 'admin' || !m.pendingBuild) return; try { await window.FB.publishBuild(m.pendingBuild); await window.FB.saveMerchant(m.id, { buildApproval: 'approved' }); if (!quiet) this.showNotification('Menú de complementos aprobado'); } catch (e) { this.showNotification(this.fbErr(e)); } },
async editBuildPrice(m) { if (this.role !== 'admin' || !m.pendingBuild) return; const v = window.prompt('Precio base de "Arma tu desayuno" (Lps):', m.pendingBuild.price); if (v === null) return; const n = Number(String(v).replace(',', '.')); if (!isFinite(n) || n < 0 || String(v).trim() === '') { this.showNotification('Precio no válido'); return; } try { await window.FB.saveMerchant(m.id, { pendingBuild: { ...m.pendingBuild, price: n } }); this.showNotification('Precio base actualizado'); } catch (e) { this.showNotification(this.fbErr(e)); } },
async rejectBuild(m) { if (this.role !== 'admin') return; try { await window.FB.saveMerchant(m.id, { buildApproval: 'rejected' }); this.showNotification('Menú de complementos no aprobado'); } catch (e) { this.showNotification(this.fbErr(e)); } },
get sellerProducts() { return (this.merchantProducts || []).filter(p => p.merchantId === this.selectedMerchantId).sort((a,b)=>(a.name||'').localeCompare(b.name||'')); },
resetProductForm() { this.productForm=Object.assign({id:'',name:'',price:0,desc:'',category:this.biz.cats[0],attrs:{},images:[],comps:[],available:true},this.wsDefaults()); this.productEditing=false; },
editMerchantProduct(p) { this.productForm={attrs:Object.assign({},p.attrs),id:p.id,name:p.name||'',price:Number(p.price)||0,desc:p.desc||'',category:p.category||'Platos',images:(p.images||[]).slice(0,6),comps:JSON.parse(JSON.stringify(p.comps||[])),available:p.available!==false,unit:p.unit||'libra',levels:JSON.parse(JSON.stringify((p.levels&&p.levels.length)?p.levels:[{name:'Unidad',qty:1,price:Number(p.price)||0,min:1}])),avail:p.avail||'now',leadDays:(p.leadDays==null?1:p.leadDays),delivery:p.delivery||'both',origin:p.origin||'',season:p.season||'',cold:!!p.cold}; this.productEditing=true; this.activeTab='catalog'; },
async readProductImages(ev) { const files=Array.from(ev.target.files||[]); const room=Math.max(0,6-(this.productForm.images||[]).length); if(files.length>room){this.showNotification('Máximo 6 fotografías por producto');} for(const f of files.slice(0,room)){if(!f.type.startsWith('image/'))continue;try{const url=await window.gxPhoto.upload(f);this.productForm.images.push(url);}catch(e){this.showNotification('No se pudo procesar una de las fotos');}}ev.target.value=''; },
async saveMerchantProduct() { const m=this.merchants.find(x=>x.id===this.selectedMerchantId)||this.merchants[0]; if(!m){this.showNotification('Tu cuenta todavía no está vinculada a un comercio');return;} const f=this.productForm;if(!f.name.trim()||Number(f.price)<0){this.showNotification('Revisa el nombre y precio');return;}if(m.kind==='wholesale'){const lv=this.wsCleanLevels(f.levels);if(!lv.length){this.showNotification('Pon al menos un precio (por unidad, caja, camión…)');return;}f.price=lv[0].price;}const id=f.id||('prod-'+Date.now());const data={...(m.kind==='wholesale'?this.wsProductExtras(f):{}),id,merchantId:m.id,merchantName:m.name,wholesale:m.kind==='wholesale',audience:(m.kind==='wholesale'?(m.audience||'merchants'):'public'),name:f.name.trim(),price:Number(f.price)||0,desc:f.desc||'',category:(m.kind==='wholesale'||this.biz.cats.includes(f.category))?f.category:this.biz.cats[0],attrs:Object.assign({},f.attrs),images:(f.images||[]).slice(0,6),image:(f.images||[])[0]||'',available:f.available!==false,comps:(f.comps||[]).filter(c=>c.name&&c.name.trim()).map(c=>({name:c.name.trim(),price:Number(c.price)||0})),priceBy:'seller',sellerPrice:null,updatedAt:Date.now()};const old=(this.merchantProducts||[]).find(x=>x.id===id);const same=old&&this.prodSig(old)===this.prodSig(data);data.approval=same?(old.approval||'approved'):'pending';if(!same){data.submittedAt=Date.now();data.rejectNote='';}try{await window.FB.saveMerchantProduct(id,data);this.resetProductForm();this.showNotification(data.approval==='pending'?'Enviado al administrador para aprobación':'Producto guardado en el catálogo');}catch(e){this.showNotification(this.fbErr(e,'No se pudo guardar el producto'));}},
async toggleMerchantProduct(p) { try{await window.FB.saveMerchantProduct(p.id,{available:p.available===false});}catch(e){this.showNotification(this.fbErr(e));} },
async deleteMerchantProduct(p) { if(!confirm('¿Eliminar '+p.name+' del catálogo?'))return;try{await window.FB.deleteMerchantProduct(p.id);this.showNotification('Producto eliminado');}catch(e){this.showNotification(this.fbErr(e));} },
menuQuery: '',
get visibleMenu() { const m=this.merchants.find(x=>x.id===this.selectedMerchantId); const own=(this.merchantProducts||[]).filter(p=>p.merchantId===this.selectedMerchantId && p.available!==false && (p.approval||'approved')==='approved').map(p=>({...p,image:(p.images&&p.images[0])||p.image||'',comps:p.comps||[]})); if(own.length || (this.merchantProducts||[]).some(p=>p.merchantId===this.selectedMerchantId))return own; if(m && m.legacyMenu)return (this.menuItems&&this.menuItems.length?this.menuItems:this.dishes); return m ? [] : ((this.menuItems&&this.menuItems.length)?this.menuItems:this.dishes); },
get filteredMenu() {
  const q = String(this.menuQuery || '').trim().toLowerCase();
  const list = this.visibleMenu || [];
  if (!q) return list;
  return list.filter(i => (i.name || '').toLowerCase().includes(q) || (i.desc || '').toLowerCase().includes(q));
},
get cartItems() { return this.visibleMenu.filter(i => (this.cart[i.name] || 0) > 0).map(i => ({ name: i.name, price: i.price, qty: this.cart[i.name], note: String(this.itemNotes[i.name] || '').trim() })).concat(this.customCart.map(c => ({ name: c.name, price: c.price, qty: c.qty, note: String(this.itemNotes[c.name] || '').trim() }))); },
get cartTotal() { return this.cartItems.reduce((a, i) => a + i.price * i.qty, 0); },
openCheckout() {
this.orderMsg = '';
if (this.cartItems.length === 0) { this.orderMsg = 'Agrega al menos un plato o arma tu desayuno'; return; }
this.payMethod = ''; this.paidWith = ''; this.proofData = ''; this.proofName = ''; this.checkoutMsg = ''; this.showCheckout = true;
this.custGps = null; this.custGetGps();
},
get changeDue() { return (Number(this.paidWith) || 0) - this.grandTotal; },
get checkoutValid() {
if (this.payMethod === 'cash') return String(this.paidWith) !== '' && Number(this.paidWith) >= this.grandTotal && this.cartTotal > 0;
if (this.payMethod === 'transfer') return !!this.proofData;
return false;
},
pickProof(ev) {
const f = ev.target.files && ev.target.files[0];
this.checkoutMsg = ''; this.proofData = ''; this.proofName = '';
if (!f) return;
if (!f.type.startsWith('image/')) { this.checkoutMsg = 'Sube una imagen del comprobante'; return; }
window.gxPhoto.upload(f, 'proofs').then(url => { this.proofData = url; this.proofName = f.name; }).catch(e => { this.checkoutMsg = e.message; });
},
async sendOrder() {
if (!this.checkoutValid || this.busy) return;
if (!navigator.onLine) { this.checkoutMsg = 'Sin conexión a Internet. Tu pedido NO se envió. Tu carrito sigue aquí.'; return; }
this.busy = true; this.checkoutMsg = '';
const now = Date.now();
const activeMerchant = this.merchants.find(m => m.id === this.selectedMerchantId) || this.merchants[0] || null;
const order = { merchantId: activeMerchant ? activeMerchant.id : 'golosa-default', merchantName: activeMerchant ? activeMerchant.name : 'Golosa Restaurante', merchantZone: activeMerchant ? activeMerchant.zone : 'Comayagüela', merchantCommissionPct: activeMerchant ? Number(activeMerchant.commissionPct)||0 : 0, customerName: this.cust.name, phone: this.cust.phone, address: (this.cust && this.cust.address) || '', refs: (this.cust && this.cust.refs) || '', lat: (this.cust && this.cust.lat) || null, lng: (this.cust && this.cust.lng) || null, deliveryPhone: (this.cust && (this.cust.deliveryPhone || this.cust.phone)) || '', items: this.cartItems, note: this.orderNote.trim(), total: this.cartTotal, status: 'pending', createdAt: now, payMethod: this.payMethod, paid: false, prepMinutes: 15, etaAt: now + 900000 };
if (this.payMethod === 'cash') { order.paidWith = Number(this.paidWith); order.change = Number(this.paidWith) - this.grandTotal; }
order.shipFee = this.shipFee; order.tip = Number(this.tip) || 0; order.grandTotal = this.cartTotal + this.shipFee + order.tip; order.custPhoto = (this.cust && this.cust.photo) || '';
try { await window.FB.ensureAnon(); order.custUid = window.FB.uid(); } catch (e) {}
try { const _dc = String(Math.floor(1000 + Math.random() * 9000)); order.delCodeH = await this.sha('dc:' + order.createdAt + ':' + _dc); localStorage.setItem('golosa_dc_' + order.createdAt, _dc); } catch (e) {}
if (this.custGps && this.custOutOfZone) order.outOfZone = true;
if (this.custGps) { order.custLat = this.custGps.lat; order.custLng = this.custGps.lng; order.custAcc = this.custGps.acc || null; order.custGpsAt = Date.now(); }
const slow = setTimeout(() => { this.checkoutMsg = 'La conexión está lenta. Seguimos enviando: no cierres la app ni repitas el pedido.'; }, 10000);
try {
if (this.payMethod === 'transfer') { order.proofId = await window.FB.addProof(this.proofData, this.proofName, order.merchantId); }
const _ref = await window.FB.addOrder(order); if (_ref && _ref.id) order.id = _ref.id;
this.orderSent = order; this.rememberOrder(order); this.watchLiveOrder(order.id); this.cart = {}; this.tip = 0; this.customCart = []; this.orderNote = ''; this.itemNotes = {}; this.showCheckout = false; this.custTab = 'status'; this.checkoutMsg = ''; this.startThanks();
} catch (e) { console.error('sendOrder', e); this.checkoutMsg = this.fbErr(e, 'No se pudo enviar. Revisa Internet e intenta de nuevo.'); }
clearTimeout(slow);
this.busy = false;
},
waLink(o) {
const lines = ['Hola, quiero hacer un pedido:'].concat((o.items || []).map(i => '- ' + i.qty + ' x ' + i.name));
if (o.note) lines.push('Desayuno: ' + o.note);
lines.push('Total: Lps. ' + Number(o.total).toFixed(2), 'Nombre: ' + o.customerName, 'Celular: ' + o.phone);
return 'https://wa.me/' + this.WA + '?text=' + encodeURIComponent(lines.join('\n'));
},
get pendingOrders() { return this.orders.filter(o => o.status === 'pending' && (this.role !== 'seller' || this.v2Own(o))).sort((a, b) => a.createdAt - b.createdAt); },
get confirmedToday() { const t = new Date().toDateString(); return this.orders.filter(o => (o.status === 'confirmed' || o.status === 'on_the_way' || o.status === 'delivered') && (this.role !== 'seller' || this.v2Own(o)) && new Date(o.confirmedAt || o.createdAt).toDateString() === t); },
get liquidation() {
const t = new Date().toDateString();
const counter = this.myHistory.filter(h => h.type === 'sale' && !String(h.description).startsWith('Pedido en línea') && new Date(h.date).toDateString() === t).reduce((a, h) => a + h.amount, 0);
const online = this.confirmedToday.reduce((a, o) => a + o.total, 0);
return { counter, online, total: counter + online };
},
async confirmOrder(o) {
if (o.status !== 'pending') return;
try { await window.FB.setOrderStatus(o.id, 'confirmed', this.sellerName); } catch (e) { this.showNotification('No se pudo confirmar. Revisa Internet'); return; }
try { const pm = parseInt(this.prepChoice[o.id] ?? this.etaInputs[o.id] ?? o.prepMinutes ?? 15); if (pm >= 1 && pm <= 180) await window.FB.updateOrder(o.id, { prepMinutes: pm, etaAt: Date.now() + pm * 60000 }); } catch (e) {}
try { window.FB.markFirstOrder(o.phone, o.total).catch(() => {}); } catch (e) {}
let cost = 0;
(o.items || []).forEach(i => { const d = this.dishes.find(x => x.name === i.name); if (d) cost += this.calculateDishCost(d) * i.qty; });
const units = (o.items || []).reduce((a, i) => a + i.qty, 0) || 1;
this.history.unshift({ id: Date.now().toString(), merchantId: o.merchantId, type: 'sale', description: 'Pedido en línea: ' + this.itemsText(o) + ' (' + o.customerName + ')', amount: o.total, qty: units, cost: cost, date: new Date().toISOString() });
this.saveHistory();
this.showNotification('Pedido confirmado y cobrado');
},
async rejectOrder(o) {
if (o.status !== 'pending') return;
try { await window.FB.setOrderStatus(o.id, 'rejected', this.sellerName); this.showNotification('Pedido rechazado'); } catch (e) { this.showNotification('No se pudo rechazar. Revisa Internet'); }
},
async publishMenu() {
if (this.role === 'seller') return this.submitMenuForApproval();
let addr = '';
try { addr = localStorage.getItem('sabor_address') || ''; } catch (e) {}
const a = window.prompt('Dirección del negocio (se muestra a los clientes):', addr);
if (a === null) return;
try { localStorage.setItem('sabor_address', a); } catch (e) {}
try {
await window.FB.publishMenu({ items: this.dishes.map(d => ({ name: d.name, price: Number(d.price), image: d.image || '', desc: d.desc || '', comps: (d.comps || []).map(c => ({ name: c.name, price: Number(c.price) || 0 })) })), info: { address: a }, build: { price: Number(this.build.price) || 0, options: this.build.options } });
this.showNotification('Menú publicado para los clientes');
} catch (e) { this.showNotification('No se pudo publicar. Revisa Internet'); }
},


// ===== Comercios / Super-Admin / despacho híbrido · Fase 1 =====
// La migración del menú antiguo solo puede iniciarla el Super-Admin.
async ensureLegacyMerchant() { if(this.role!=='admin'||this.merchants.length||!this.menuItems.length||this._merchantMigrationStarted)return; this._merchantMigrationStarted=true; const first=this.menuItems.find(x=>x.image); try{await window.FB.saveMerchant('golosa-default',{name:'Golosa Restaurante',description:'Comidas y desayunos',address:this.menuInfo.address||'',zone:'Comayagüela',shipFee:Number(this.cfg&&this.cfg.shipFee)||0,commissionPct:0,tempCover:first?first.image:'',cover:'',status:'published',visibility:'all',legacyMenu:true,audience:'public',kind:'retail',createdAt:Date.now()});}catch(e){this._merchantMigrationStarted=false;this.showNotification(this.fbErr(e,'No se pudo migrar el menú anterior'));} },
customerNormalize(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); },
customerGroupOfMerchant(m) {
  const c = this.customerNormalize(m && m.category);
  if (!c) {
    if (m && (m.legacyMenu || m.id === 'golosa-default')) return 'comida';
    const catalog = (this.merchantProducts || []).filter(p => p.merchantId === (m && m.id));
    if (catalog.some(p => /platos?|bebidas?|comidas?|desayunos?|menus?/.test(this.customerNormalize(p.category)))) return 'comida';
    const about = this.customerNormalize((m && m.name || '') + ' ' + (m && m.description || ''));
    if (/restaurante|comida|cocina|hot.?dog|crazy.?dog|baleada|pupuser|pizza|pollo frito|cafeteria/.test(about)) return 'comida';
    return (m && m.kind === 'wholesale') ? 'campo' : 'tiendas';
  }
  const tree = window.GOLOSA_TREE || [];
  for (const g of tree) {
    const hit = (g.items || []).find(i => this.customerNormalize(i.id) === c || this.customerNormalize(i.label) === c);
    if (hit) return g.id;
  }
  const aliases = {
    restaurante:'comida', cocina:'comida', food:'comida', comida:'comida', alimentos:'comida',
    tienda:'tiendas', comercio:'tiendas', shop:'tiendas', pulperia:'tiendas',
    transporte:'reparto', transport:'reparto', transportista:'reparto', taxi:'reparto', flete:'reparto', rider:'reparto',
    finca:'campo', farm:'campo', mayorista:'campo', wholesale:'campo', exportador:'campo',
    tech:'tecnologia', tecnologia:'tecnologia', trade:'oficios', servicios:'oficios', pro:'profesionales',
    property:'inmuebles', vehicle:'inmuebles', event:'eventos', rental:'eventos'
  };
  return aliases[c] || (m && m.kind === 'wholesale' ? 'campo' : 'tiendas');
},
get customerDirectoryGroups() {
  const labels = {
    comida:['Restaurantes','VIP, tradicionales, rurales, cocinas y comida preparada.'],
    tiendas:['Comercios y tiendas','Pulperías, supermercados, ropa, tecnología y artículos.'],
    reparto:['Fletes y transporte','Taxis, mototaxis, viajes, mudanzas y encomiendas.'],
    tecnologia:['Tecnología','Celulares, computadoras, electrónica y reparaciones.'],
    campo:['Campo y mayoreo','Productores, fincas, proveedores y ventas al por mayor.'],
    inmuebles:['Inmuebles y vehículos','Casas, terrenos, apartamentos, carros y motos.'],
    oficios:['Servicios y oficios','Electricistas, plomeros, técnicos y otros especialistas.'],
    profesionales:['Profesionales','Salud, asesoría, educación y servicios profesionales.'],
    eventos:['Eventos y alquileres','Sonido, fotografía, salones, decoración y renta.'],
    otros:['Otros negocios y servicios','Ofertas que no encajan en las categorías anteriores.']
  };
  const photos = {
    comida:'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=85',
    reparto:'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=900&q=82',
    tiendas:'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=82',
    tecnologia:'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=82',
    campo:'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=82',
    inmuebles:'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=82',
    oficios:'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=82',
    profesionales:'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=82',
    eventos:'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=82',
    otros:'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=82'
  };
  const priority = ['comida','reparto','tiendas','campo','tecnologia','oficios','profesionales','inmuebles','eventos','otros'];
  const all = window.GOLOSA_TREE || [];
  return all.map(g => {
    const info = labels[g.id] || [g.label, 'Negocios y servicios disponibles.'];
    const count = this.publishedMerchants.filter(m => this.customerGroupOfMerchant(m) === g.id).length;
    return {...g, customerLabel:info[0], customerDesc:info[1], count, customerPhoto:photos[g.id] || photos.otros};
  }).sort((a,b) => {
    const ai=priority.indexOf(a.id), bi=priority.indexOf(b.id);
    return (ai<0?99:ai)-(bi<0?99:bi);
  });
},
get filteredCustomerDirectoryGroups() {
  const q = this.customerNormalize(this.menuQuery);
  return this.customerDirectoryGroups.filter(g => !q || this.customerNormalize(g.customerLabel + ' ' + g.customerDesc + ' ' + g.label).includes(q) ||
    this.publishedMerchants.some(m => this.customerGroupOfMerchant(m) === g.id && this.customerNormalize(m.name + ' ' + (m.description || '')).includes(q)));
},
get customerCategoryRecord() { return this.customerDirectoryGroups.find(g => g.id === this.customerCategory) || null; },
get customerCategoryLabel() { return this.customerCategoryRecord ? this.customerCategoryRecord.customerLabel : 'Negocios disponibles'; },
get customerCategoryIcon() { return this.customerCategoryRecord ? this.customerCategoryRecord.icon : '🏪'; },
get customerCategoryMerchants() {
  const q = this.customerNormalize(this.menuQuery);
  return this.publishedMerchants.filter(m => this.customerGroupOfMerchant(m) === this.customerCategory && (!q || this.customerNormalize(m.name + ' ' + (m.description || '') + ' ' + (m.address || '')).includes(q)));
},
get customerSelectedMerchant() { return (this.merchants || []).find(m => m.id === this.selectedMerchantId) || null; },
customerCategoryPhoto(id) { const g=this.customerDirectoryGroups.find(x=>x.id===id); return g ? g.customerPhoto : 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=82'; },
openCustomerCategory(g) { this.customerCategory = g.id; this.customerView = 'stores'; this.menuQuery = ''; },
customerBackToCategories() { this.customerView = 'categories'; this.customerCategory = ''; this.menuQuery = ''; },
customerBackToStores() { this.customerView = 'stores'; this.menuQuery = ''; this.cart = {}; this.customCart = []; },
get cityZones() { return window.GOLOSA_CITIES[this.custCity].zones; },
get merchantCity() { return window.golosaCityOf(this.merchantForm); },
get merchantZones() { return (window.GOLOSA_CITIES[this.merchantCity] || window.GOLOSA_CITIES.tgu).zones; },
setMerchantCity(k) { const c = window.GOLOSA_CITIES[k]; if (!c) return; this.merchantForm = Object.assign({}, this.merchantForm, { department: c.department, municipality: c.municipality, zone: c.zones[0] }); },
setCustCity(k) { if (!window.GOLOSA_CITIES[k]) return; this.custCity = k; this.setCustZone(''); },
setCustZone(z) {
  this.custZone = z;
  try { localStorage.setItem('golosa_city', this.custCity); localStorage.setItem('golosa_zone', z); } catch (e) {}
  this.menuQuery = '';
  if (this.selectedMerchantId && !this.publishedMerchants.some(m => m.id === this.selectedMerchantId)) { this.selectedMerchantId = ''; this.cart = {}; this.customCart = []; if (this.customerView === 'catalog') this.customerView = 'categories'; }
},
get publishedMerchants() { return (this.merchants || []).filter(m => this.treeAllows(m) && m.status === 'published' && (m.visibility === 'all' || m.visibility === 'zone') && window.golosaCityOf(m) === this.custCity && (!this.custZone || m.zone === this.custZone)); },
get merchantAccounting() { const week = Date.now() - 7*86400000; return (this.merchants || []).map(m => { const done = this.orders.filter(o => o.merchantId === m.id && o.status === 'delivered' && (o.deliveredAt || o.createdAt) >= week); return { merchantId:m.id, name:m.name, orders:done.length, commission:done.reduce((a,o)=>a+(Number(o.platformCommission) || Number(o.total || 0)*Number(m.commissionPct || 0)/100),0) }; }); },
resetMerchantForm() { this.merchantForm = { id:'', name:'', description:'', address:'', sellerName:'', zone:'Comayagüela', shipFee:0, commissionPct:0, cover:'', status:'published', visibility:'all', kind: this.merchantKind === 'wholesale' ? 'wholesale' : 'retail', category: '', audience: 'merchants' }; },
editMerchant(m) { this.merchantForm = Object.assign({},m); this.activeTab='merchants'; },
async readMerchantCover(e) { const f = e.target.files && e.target.files[0]; if (!f) return; const d = await this.imgData(f, 900, 120000); if (d) this.merchantForm.cover = d; else e.target.value = ''; },
async saveMerchant() { if(this.role!=='admin') return; const f=this.merchantForm; if(!f.name.trim()){this.showNotification('Escribe el nombre del comercio');return;} const id=f.id || ('merchant-'+Date.now()); const old=this.merchants.find(x=>x.id===id)||{}; const data={...old,...f,id,name:f.name.trim(),zone:f.zone||'Comayagüela',shipFee:Math.max(0,Number(f.shipFee)||0),commissionPct:Math.min(100,Math.max(0,Number(f.commissionPct)||0)),updatedAt:Date.now(),coverProtected:true,kind:(f.kind==='wholesale'?'wholesale':'retail'),audience:(f.kind==='wholesale'?(['merchants','premium','public'].includes(f.audience)?f.audience:'merchants'):'public')}; try{await window.FB.saveMerchant(id,data);const oa=old.audience||(old.kind==='wholesale'?'merchants':'public');if(old.id&&oa!==data.audience){try{await window.FB.setProductsAudience(id,data.audience);}catch(e2){console.warn('audiencia productos',e2);}}this.resetMerchantForm();this.showNotification('Comercio guardado');}catch(e){this.showNotification(this.fbErr(e,'No se pudo guardar el comercio'));} },
async toggleMerchantPublish(m) { try{await window.FB.saveMerchant(m.id,{...m,status:m.status==='published'?'paused':'published',updatedAt:Date.now()});}catch(e){this.showNotification(this.fbErr(e));} },
async merchantVisibility(m,v) { try{await window.FB.saveMerchant(m.id,{...m,visibility:v,updatedAt:Date.now()});this.showNotification(v==='zone'?'Visible solo en su zona':'Visible para todos');}catch(e){this.showNotification(this.fbErr(e));} },
async saveSellerMerchant() { const m=this.merchants.find(x=>x.id===this.selectedMerchantId)||this.merchants[0]; if(!m)return; try{await window.FB.saveMerchant(m.id,{name:this.merchantSellerEdit.name,description:this.merchantSellerEdit.description,address:this.merchantSellerEdit.address,hours:this.merchantSellerEdit.hours,sellerUpdatedAt:Date.now()});this.showNotification('Información del restaurante guardada');}catch(e){this.showNotification(this.fbErr(e));} },
async requestMerchantPhotos() { const m=this.merchants.find(x=>x.id===this.selectedMerchantId)||this.merchants[0]; if(!m)return; const note=window.prompt('¿Qué fotos necesita el restaurante?','Fotos de portada y productos'); if(note===null)return; try{await window.FB.addPhotoRequest({merchantId:m.id,merchantName:m.name,note,status:'pending',createdAt:Date.now()});this.showNotification('Solicitud enviada al Super-Admin');}catch(e){this.showNotification(this.fbErr(e));} },
async resolvePhotoRequest(q) { try{await window.FB.updatePhotoRequest(q.id,{status:'done',resolvedAt:Date.now()});}catch(e){this.showNotification(this.fbErr(e));} },
merchantZoneForOrder(o) { const m=this.merchants.find(x=>x.id===(o.merchantId||this.selectedMerchantId)); return (o.merchantZone || (m&&m.zone) || 'Comayagüela'); },
async assignRiderManual(o, riderId) { if(this.role!=='admin' && this.role!=='seller')return; const r=this.riders.find(x=>x.id===riderId); if(!r)return; try{await window.FB.updateOrder(o.id,{riderId:r.id,riderName:r.name,riderPhone:r.phone||'',assignedAt:Date.now(),dispatchMode:'manual',merchantZone:this.merchantZoneForOrder(o)});this.showNotification('Repartidor asignado: '+r.name);}catch(e){this.showNotification(this.fbErr(e,'No se pudo asignar'));} },
async autoDispatchOrder(o) { const zone=this.merchantZoneForOrder(o); const candidates=(this.riders||[]).filter(r=>r.active!==false && r.online===true && (!r.zone || r.zone===zone) && Number.isFinite(r.riderLat) && Number.isFinite(r.riderLng)); if(!candidates.length){this.showNotification('No hay repartidores En línea con GPS en '+zone);return;} const lat=Number(o.merchantLat),lng=Number(o.merchantLng); const dist=(r)=>lat&&lng?this.distM(lat,lng,r.riderLat,r.riderLng):(Date.now()-Number(r.riderUpdatedAt||0))/1000; candidates.sort((a,b)=>dist(a)-dist(b)); const chosen=candidates[0]; await this.assignRiderManual(o,chosen.id); try{await window.FB.updateOrder(o.id,{dispatchMode:'auto',dispatchAttempt:1,dispatchNextAt:Date.now()+45000});}catch(e){} this.scheduleDispatchRetry(o.id,chosen.id,1); },
scheduleDispatchRetry(orderId, previousId, attempt) { setTimeout(async()=>{const o=this.orders.find(x=>x.id===orderId); if(!o||o.status!=='confirmed'||o.riderId!==previousId||o.dispatchMode!=='auto')return; const zone=this.merchantZoneForOrder(o); const candidates=(this.riders||[]).filter(r=>r.active!==false&&r.online===true&&(!r.zone||r.zone===zone)&&r.id!==previousId&&Number.isFinite(r.riderLat)&&Number.isFinite(r.riderLng)); if(!candidates.length){this.showNotification('Sin respuesta: no hay otro repartidor disponible en '+zone);return;} const lat=Number(o.merchantLat),lng=Number(o.merchantLng); candidates.sort((a,b)=>{const da=lat&&lng?this.distM(lat,lng,a.riderLat,a.riderLng):0;const db=lat&&lng?this.distM(lat,lng,b.riderLat,b.riderLng):0;return da-db;}); const next=candidates[0]; try{await window.FB.updateOrder(orderId,{riderId:next.id,riderName:next.name,riderPhone:next.phone||'',assignedAt:Date.now(),dispatchAttempt:attempt+1,dispatchNextAt:Date.now()+45000});this.showNotification('Pedido ofrecido al siguiente repartidor: '+next.name);this.scheduleDispatchRetry(orderId,next.id,attempt+1);}catch(e){console.warn(e);} },45000); },
async markReadyToDispatch(o) { if(this.role!=='seller'&&this.role!=='admin')return; try{await window.FB.updateOrder(o.id,{status:'confirmed',readyToDispatch:true,readyAt:Date.now(),merchantId:o.merchantId||this.selectedMerchantId,merchantZone:this.merchantZoneForOrder(o)}); this.showNotification('Pedido listo para despachar'); if(this.dispatchChoice==='manual'){this.activeTab='orders';} else await this.autoDispatchOrder({...o,status:'confirmed'});}catch(e){this.showNotification(this.fbErr(e,'No se pudo iniciar el despacho'));} },

showNotification(msg) {
this.toast.message = msg;
this.toast.show = true;
clearTimeout(this._toastT);
this._toastT = setTimeout(() => { this.toast.show = false; }, Math.min(7000, Math.max(2500, String(msg).length * 70)));
},

loadStoredData() {
let sI = null, sD = null, sH = null;
try {
sI = localStorage.getItem('sabor_ingredients');
sD = localStorage.getItem('sabor_dishes');
sH = localStorage.getItem('sabor_history');
} catch (e) { console.error('Almacenamiento no disponible', e); }
try {
if (sI) { this.ingredients = JSON.parse(sI); }
else {
const now = new Date().toISOString();
this.ingredients = [
{ id: '1', name: 'Cartón de Huevos', totalCost: 155, units: 30, unitType: 'unidades', durabilityDays: 14, purchaseDate: now },
{ id: '2', name: 'Medida de Frijoles', totalCost: 130, units: 5, unitType: 'libras', durabilityDays: 7, purchaseDate: now },
{ id: '3', name: 'Queso Duro Blando', totalCost: 80, units: 2, unitType: 'libras', durabilityDays: 5, purchaseDate: now },
{ id: '4', name: 'Plátanos Maduros', totalCost: 40, units: 10, unitType: 'unidades', durabilityDays: 4, purchaseDate: now }
];
this.saveIngredients();
}
if (sD) { this.dishes = JSON.parse(sD); }
else {
this.dishes = [
{ id: '101', name: 'Desayuno Completo', price: 45, recipe: [
{ ingredientId: '1', portion: '1' }, { ingredientId: '2', portion: '0.25' },
{ ingredientId: '3', portion: '0.1' }, { ingredientId: '4', portion: '1' } ] },
{ id: '102', name: 'Baleada Sencilla', price: 25, recipe: [
{ ingredientId: '2', portion: '0.2' }, { ingredientId: '3', portion: '0.05' } ] }
];
this.saveDishes();
}
if (sH) { this.history = JSON.parse(sH); }
else {
const today = new Date().toISOString();
this.history = [
{ id: 'h1', type: 'sale', description: 'Venta: Desayuno Completo', amount: 45, date: today },
{ id: 'h2', type: 'sale', description: 'Venta: Baleada Sencilla', amount: 25, date: today },
{ id: 'h3', type: 'expense', description: 'Compra: Cartón de Huevos', amount: 155, date: today }
];
this.saveHistory();
}
} catch (e) { console.error('Error al cargar datos locales', e); }
},

saveIngredients() { try { localStorage.setItem('sabor_ingredients', JSON.stringify(this.ingredients)); } catch (e) { console.error(e); } },
saveDishes() { try { localStorage.setItem('sabor_dishes', JSON.stringify(this.dishes)); } catch (e) { console.error(e); } },
saveHistory() { try { localStorage.setItem('sabor_history', JSON.stringify(this.history)); } catch (e) { console.error(e); } },

openIngredientModal() {
this.editingIngredientId = null;
this.ingredientForm = { name: '', totalCost: 0, units: 1, unitType: 'unidades', durabilityDays: 7 };
this.showIngredientModal = true;
},
editIngredient(item) {
this.editingIngredientId = item.id;
this.ingredientForm = { ...item };
this.showIngredientModal = true;
},
saveIngredient() {
if (!this.ingredientForm.name.trim()) return;
if (this.editingIngredientId) {
const index = this.ingredients.findIndex(i => i.id === this.editingIngredientId);
if (index !== -1) this.ingredients[index] = { ...this.ingredientForm, id: this.editingIngredientId };
} else {
const newIng = { ...this.ingredientForm, id: Date.now().toString(), purchaseDate: new Date().toISOString() };
this.ingredients.push(newIng);
this.history.unshift({ id: Date.now().toString() + '_h', merchantId: this.role === 'seller' ? this.selectedMerchantId : '', type: 'expense', description: 'Compra: ' + newIng.name, amount: parseFloat(newIng.totalCost) || 0, date: newIng.purchaseDate });
this.saveHistory();
}
this.saveIngredients();
this.showIngredientModal = false;
this.showNotification('Insumo guardado correctamente');
},
deleteIngredient(id) {
this.ingredients = this.ingredients.filter(i => i.id !== id);
this.saveIngredients();
this.showNotification('Insumo eliminado');
},
getIngredientName(id) {
const found = this.ingredients.find(i => i.id === id);
return found ? found.name : 'Desconocido';
},
getDaysRemaining(item) {
const expiry = new Date(item.purchaseDate);
expiry.setDate(expiry.getDate() + parseInt(item.durabilityDays));
return Math.ceil((expiry - new Date()) / (1000 * 60 * 60 * 24));
},

pickDishPhoto(ev) {
  const f = ev.target.files && ev.target.files[0];
  if (!f) return;
  window.gxPhoto.upload(f).then(url => { this.dishForm.image = url; this.showNotification('Foto cargada con éxito'); }).catch(e => this.showNotification(e.message));
},
openDishModal() {
this.editingDishId = null;
this.dishForm = { name: '', price: 0, image: '', desc: '', recipe: [], comps: [] };
this.addRecipeRow();
this.showDishModal = true;
},
editDish(dish) {
this.editingDishId = dish.id;
this.dishForm = JSON.parse(JSON.stringify(dish)); if (!this.dishForm.comps) this.dishForm.comps = [];
this.showDishModal = true;
},
addRecipeRow() { this.dishForm.recipe.push({ ingredientId: '', portion: '1' }); },
removeRecipeRow(index) { this.dishForm.recipe.splice(index, 1); },
saveDish() {
if (!this.dishForm.name.trim()) return;
this.dishForm.recipe = this.dishForm.recipe.filter(r => r.ingredientId); this.dishForm.comps = (this.dishForm.comps || []).filter(c => c.name && c.name.trim()).map(c => ({ name: c.name.trim(), price: Number(c.price) || 0 }));
if (this.editingDishId) {
const index = this.dishes.findIndex(d => d.id === this.editingDishId);
if (index !== -1) this.dishes[index] = { ...this.dishForm, id: this.editingDishId };
} else {
this.dishes.push({ ...this.dishForm, id: Date.now().toString() });
}
this.saveDishes();
this.showDishModal = false;
this.showNotification('Plato guardado con éxito');
},
deleteDish(id) {
this.dishes = this.dishes.filter(d => d.id !== id);
if (this.role === 'seller') { const pid = 'dish-' + this.selectedMerchantId + '-' + id; if ((this.merchantProducts || []).some(x => x.id === pid) && window.FB.deleteMerchantProduct) window.FB.deleteMerchantProduct(pid).catch(() => {}); }
this.saveDishes();
this.showNotification('Plato eliminado');
},
calculateDishCost(dish) {
if (!dish || !dish.recipe) return 0;
let total = 0;
dish.recipe.forEach(item => {
const ing = this.ingredients.find(i => i.id === item.ingredientId);
if (ing && ing.units > 0) total += (ing.totalCost / ing.units) * (parseFloat(item.portion) || 1);
});
return total;
},
calculateFormDishCost() { return this.calculateDishCost(this.dishForm); },
calculateDishMargin(dish) {
if (!dish || dish.price <= 0) return 0;
return Math.round(((dish.price - this.calculateDishCost(dish)) / dish.price) * 100);
},

openQuickSaleModal() { this.showQuickSaleModal = true; },
quickSell(dish) {
this.history.unshift({ id: Date.now().toString(), merchantId: this.role === 'seller' ? this.selectedMerchantId : '', type: 'sale', description: 'Venta: ' + dish.name, amount: parseFloat(dish.price), qty: 1, cost: this.calculateDishCost(dish), date: new Date().toISOString() });
this.saveHistory();
this.showNotification('Venta de ' + dish.name + ' registrada (+ ' + this.formatMoney(dish.price) + ')');
},

deleteHistoryItem(id) {
this.history = this.history.filter(h => h.id !== id);
this.saveHistory();
this.showNotification('Registro eliminado');
},
get filteredHistory() {
const now = new Date();
return this.myHistory.filter(item => {
const d = new Date(item.date);
if (this.historyFilter === 'today') return d.toDateString() === now.toDateString();
if (this.historyFilter === 'week') return d >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
if (this.historyFilter === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
return true;
});
},
get todayStats() {
const todayStr = new Date().toDateString();
let sales = 0, expenses = 0;
this.myHistory.forEach(item => {
if (new Date(item.date).toDateString() === todayStr) {
if (item.type === 'sale') sales += item.amount;
if (item.type === 'expense') expenses += item.amount;
}
});
return { sales, expenses, netProfit: sales - expenses };
},
get avgMargin() {
if (this.dishes.length === 0) return 0;
return Math.round(this.dishes.reduce((a, d) => a + this.calculateDishMargin(d), 0) / this.dishes.length);
},
get mostProfitableDish() {
if (this.dishes.length === 0) return null;
return [...this.dishes].sort((a, b) => this.calculateDishMargin(b) - this.calculateDishMargin(a))[0];
},
get leastProfitableDish() {
if (this.dishes.length === 0) return null;
return [...this.dishes].sort((a, b) => this.calculateDishMargin(a) - this.calculateDishMargin(b))[0];
},
get topUsedIngredients() {
const map = {};
this.dishes.forEach(d => d.recipe.forEach(r => { if (r.ingredientId) map[r.ingredientId] = (map[r.ingredientId] || 0) + 1; }));
return Object.keys(map).map(id => ({ id, name: this.getIngredientName(id), count: map[id] })).sort((a, b) => b.count - a.count).slice(0, 3);
},
get leastUsedIngredients() {
const map = {};
this.ingredients.forEach(i => map[i.id] = 0);
this.dishes.forEach(d => d.recipe.forEach(r => { if (r.ingredientId) map[r.ingredientId] = (map[r.ingredientId] || 0) + 1; }));
return Object.keys(map).map(id => ({ id, name: this.getIngredientName(id), count: map[id] })).sort((a, b) => a.count - b.count).slice(0, 3);
},
get inventoryAlerts() {
return this.ingredients.map(item => {
const left = this.getDaysRemaining(item);
if (left <= 1) return { id: item.id, name: item.name, status: 'Próximo a vencer / agotar' };
if (left <= 3) return { id: item.id, name: item.name, status: 'Consumo pronto' };
return null;
}).filter(Boolean);
},
diagnosticProfitText() {
const m = this.avgMargin;
if (m >= 50) return '¡Excelente rentabilidad! Tienes un buen margen sobre el costo de tus insumos.';
if (m >= 30) return 'Rentabilidad saludable. Monitorea los precios de tus insumos principales para mantener el margen.';
return 'Atención: Tus costos de insumos están absorbiendo la mayoría de tus ingresos. Considera ajustar precios de venta.';
},

exportToCSV() {
let csv = "ID,Tipo,Descripcion,Monto (Lps),Fecha\n";
this.history.forEach(r => { csv += `${r.id},${r.type},"${r.description}",${r.amount},${r.date}\n`; });
this.showNotification('La descarga no funciona dentro de la página publicada');
try {
const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = `Reporte_Golosa_${new Date().toISOString().slice(0,10)}.csv`;
document.body.appendChild(a); a.click(); document.body.removeChild(a);
} catch (e) { console.error(e); }
},

formatMoney(amount) { return 'Lps. ' + (parseFloat(amount) || 0).toFixed(2); },
formatDate(s) { if (!s) return ''; return new Date(s).toLocaleDateString('es-HN', { day: '2-digit', month: '2-digit', year: 'numeric' }); },
formatDateTime(s) { if (!s) return ''; const d = new Date(s); return d.toLocaleDateString('es-HN', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }); },
todayDateFormatted() { return new Date().toLocaleDateString('es-HN', { weekday: 'short', day: 'numeric', month: 'short' }); },
// =====================================================================
// GOLOSA V2 — flujo comercio → repartidor → cliente, alarmas y soporte
// (Estas definiciones van al final: si una función ya existía arriba, esta la reemplaza.)
// =====================================================================
v2Alerts: [], v2CodeTick: 0, v2MerchPhoneEdit: null,
supAll: [], supText: '', supThread: '', supAdminTab: 'rider', supTick: 0,
codeIn: {},
v2Init() {
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => document.addEventListener(ev, v2Unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { v2Ctx(); try { if (V2.audio && V2.audio.paused && V2.wantKeep) V2.audio.play().catch(() => {}); } catch (e) {} this.v2Tick(); } });
  setInterval(() => this.v2Tick(), 1500);
  this.v2ThemeInit();
},
v2KeepAlive(on) {
  V2.wantKeep = on;
  try {
    if (on) { if (!V2.audio) { V2.audio = new Audio(v2SilentUrl()); V2.audio.loop = true; V2.audio.volume = 0.02; } if (V2.unlocked && V2.audio.paused) V2.audio.play().catch(() => {}); }
    else if (V2.audio && !V2.audio.paused) V2.audio.pause();
  } catch (e) {}
},
v2NotifyOnce(key, title, body) {
  if (V2.notifTag[key]) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (v2Notify(title, body, key)) V2.notifTag[key] = 1;
},
v2Tick() {
  try {
    if (!this.role) {
      ['pending', 'rider', 'handoff', 'atm'].forEach(v2Stop); Object.keys(V2.timers).forEach(k => { if (k.indexOf('pit') === 0) v2Stop(k); });
      if (this.v2Alerts.length) this.v2Alerts = [];
      V2.alertSig = ''; V2.prevCust = null; V2.notifTag = {}; this.v2KeepAlive(false);
      if (V2.supUnsub) { try { V2.supUnsub(); } catch (e) {} V2.supUnsub = null; } V2.supKey = ''; V2.supGot = false; V2.supReady = false; this.supAll = [];
      return;
    }
    this.v2KeepAlive(true);
    const alerts = [];
    if (this.role === 'seller' || this.role === 'admin') this.v2TickStaff(alerts);
    else if (this.role === 'rider') this.v2TickRider(alerts);
    else if (this.role === 'customer') this.v2TickCust(alerts);
    this.v2TickSupport(alerts);
    this.v2Isolate(); this.v2IsoCust(); this.v2WarnTick();
    const dec = this.v2Decorate(alerts), sig = JSON.stringify(dec);
    if (sig !== V2.alertSig) { V2.alertSig = sig; this.v2Alerts = dec; }
  } catch (e) { console.error('v2Tick', e); }
},
v2TickStaff(alerts) {
  if (this.role !== 'seller') return;
  const pend = this.pendingOrders || [];
  if (pend.length) {
    v2Loop('pending', 'siren');
    alerts.push({ key: 'pending', icon: '🚨', text: '¡PEDIDO NUEVO! (' + pend.length + ')', sub: (pend[0].wholesale ? '🏭 Compra de un comercio · ' : '') + pend[0].customerName + ' · ' + this.formatMoney(pend[0].total) + ' — acéptalo o recházalo para silenciar', detail: this.itemsText(pend[0]), note: String(pend[0].note || ''), addr: String(pend[0].address || ''), pay: pend[0].payMethod === 'transfer' ? ('🏦 Transferencia' + (pend[0].paid ? ' (pago recibido)' : ' (falta confirmar el pago)')) : (pend[0].payMethod === 'cash' ? ('💵 Efectivo · paga con ' + this.formatMoney(pend[0].paidWith || 0)) : ''), mutable: false, color: 'bg-rose-600', go: 'orders' });
    this.v2NotifyOnce('pend:' + pend[0].id, '🚨 Nuevo pedido', pend[0].customerName + ': ' + this.itemsText(pend[0]));
  } else v2Stop('pending');
  const wait = (this.orders || []).filter(o => o.status === 'on_the_way' && o.v2 && o.merchantId === this.selectedMerchantId && o.atMerchantAt && !o.handedAt && !V2.muted['atm' + o.id]);
  if (wait.length) {
    v2Loop('atm', 'arrive');
    alerts.push({ key: 'atm', icon: '🛵', text: (wait[0].riderName || 'El repartidor') + ' llegó por el pedido de ' + wait[0].customerName, sub: 'Entrégale el pedido y toca «Entregado al repartidor»', mutable: true, ids: wait.map(o => 'atm' + o.id), color: 'bg-violet-700', go: 'orders' });
    this.v2NotifyOnce('atm:' + wait[0].id, '🛵 Llegó el repartidor', 'Pedido de ' + wait[0].customerName);
  } else v2Stop('atm');
},
v2TickRider(alerts) {
  const assigned = this.riderAssigned || [], avail = this.riderOnline ? (this.riderAvailable || []) : [];
  const q = assigned.concat(avail);
  if (q.length) {
    v2Loop('rider', 'rider');
    alerts.push({ key: 'rider', icon: '🛵', text: '¡NUEVO PEDIDO! (' + q.length + ')', sub: assigned.length ? 'Te lo asignaron: acéptalo para silenciar' : 'Acéptalo para silenciar la alarma', mutable: false, color: 'bg-orange-600', go: 'avail' });
    this.v2NotifyOnce('rq:' + q[0].id + (q[0].riderId || ''), '🛵 Nuevo pedido', (this.v2MerchName(q[0])) + ' → ' + q[0].customerName);
  } else v2Stop('rider');
  const h = (this.riderMine || []).filter(o => o.v2 && o.handedAt && !o.pickedAt);
  if (h.length) {
    v2Loop('handoff', 'handoff');
    alerts.push({ key: 'handoff', icon: '📦', text: 'El comercio te entregó el pedido de ' + h[0].customerName, sub: 'Toca «Recibí el pedido» para confirmar', mutable: false, color: 'bg-emerald-600', go: 'mine' });
    this.v2NotifyOnce('hd:' + h[0].id, '📦 Pedido listo', 'Confírmalo en la app: ' + h[0].customerName);
  } else v2Stop('handoff');
},
v2Mute(a) { if (!a) return; (a.ids || []).forEach(k => { V2.muted[k] = true; }); v2Stop(a.key); this.v2Alerts = this.v2Alerts.filter(x => x.key !== a.key); V2.alertSig = JSON.stringify(this.v2Alerts); },

// ---------- Datos del comercio / flujo ----------
v2MerchName(o) { const m = this.merchantOf(o); return (m && m.name) || (o && o.merchantName) || 'Comercio'; },
v2MerchAddr(o) { const m = this.merchantOf(o); return (m && m.address) || 'Sin dirección escrita'; },
v2MerchPhone(o) { const m = this.merchantOf(o); return String((m && (m.phone || m.whatsapp)) || (o && o.merchantPhone) || '').trim(); },
v2Picked(o) { return !o || !o.v2 || !!o.pickedAt; },
v2RestPay(o) { const pct = Number(o && o.merchantCommissionPct) || 0; return Math.max(0, Number((o && o.total) || 0) * (1 - pct / 100)); },
waUrl(phone, msg) { return 'https://wa.me/' + this.riderPhoneDigits(phone) + (msg ? '?text=' + encodeURIComponent(msg) : ''); },
v2CustStage(o) {
  if (!o) return { t: '', s: '', n: 0 };
  if (o.status === 'confirmed') return { t: '📌 Ya tienes repartidor asignado', s: 'En cuanto acepte, saldrá hacia el comercio por tu pedido.', n: 1 };
  if (!o.atMerchantAt) return { t: '🛵 Tu repartidor va hacia el comercio', s: 'Aún no ha recogido tu pedido.', n: 2 };
  if (!o.handedAt) return { t: '🏪 Tu repartidor ya llegó al comercio', s: 'Está esperando que le entreguen tu pedido.', n: 3 };
  return { t: '📦 El comercio ya entregó tu pedido', s: 'El repartidor lo está recibiendo. En un momento podrás verlo en el mapa.', n: 4 };
},
async riderAtMerchant(o) {
  try { await window.FB.updateOrder(o.id, { atMerchantAt: Date.now(), v2: true }); this.showNotification('🏪 Avisaste al comercio y al cliente que llegaste'); }
  catch (e) { this.showNotification('No se pudo marcar. Revisa Internet'); }
},
async merchantHand(o) {
  try { await window.FB.updateOrder(o.id, { handedAt: Date.now(), handedBy: this.sellerName || '' }); this.showNotification('📦 Marcado: entregado al repartidor'); }
  catch (e) { this.showNotification('No se pudo marcar. Revisa Internet'); }
},
async riderPickup(o) {
  try { await window.FB.updateOrder(o.id, { pickedAt: Date.now() }); this.showNotification('✅ Pedido recibido. ¡Ahora ve con el cliente!'); }
  catch (e) { this.showNotification('No se pudo confirmar. Revisa Internet'); }
},
riderOpenActiveRoute() {
  if (this.riderMine.length > 0) { const o = this.riderMine[0]; this.openRiderMap(o, !this.v2Picked(o)); }
  else { this.showNotification('No tienes entregas activas. Elige un pedido primero'); this.riderTab = 'avail'; }
},

// ---------- Código de seguridad de entrega ----------
v2CodeOf(o) { this.v2CodeTick; try { return (o && localStorage.getItem('golosa_dc_' + o.createdAt)) || ''; } catch (e) { return ''; } },
async v2NewCode(o, silent) {
  if (!o) return; V2.codeBusy[o.id] = 1;
  try {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const h = await this.sha('dc:' + o.createdAt + ':' + code);
    await window.FB.setDeliveryCode(o.id, code);
    await window.FB.updateOrder(o.id, { delCodeH: h, delCodeAt: Date.now(), codeDoc: true });
    try { localStorage.setItem('golosa_dc_' + o.createdAt, code); } catch (e) {}
    this.v2CodeTick++;
    if (!silent) this.showNotification('🔐 Nuevo código generado');
  } catch (e) { setTimeout(() => { delete V2.codeBusy[o.id]; }, 15000); }
},
async riderDeliver(o) {
  if (o.v2 && !o.pickedAt) { this.showNotification('Primero confirma que recibiste el pedido en el comercio'); return; }
  if (o.delCodeH) {
    const code = String((this.codeIn && this.codeIn[o.id]) || '').trim();
    if (!/^\d{4}$/.test(code)) { this.showNotification('🔐 Pídele al cliente su código de 4 dígitos y escríbelo en «Mi ruta»'); this.riderTab = 'mine'; return; }
  }
  try { const deliveredAt = Date.now(); await window.FB.updateOrder(o.id, { status: 'delivered', deliveredAt, deliveredBy: this.riderName, codeOk: !!o.delCodeH, codeTry: String((this.codeIn && this.codeIn[o.id]) || '').trim(), platformCommission: Number(o.total || 0) * (Number(o.merchantCommissionPct) || 0) / 100, weeklyFeeStatus: 'accrued' }); this.showNotification('Pedido entregado ✅'); if (this.codeIn) this.codeIn[o.id] = ''; }
  catch (e) { this.showNotification(e && e.code === 'permission-denied' && o.delCodeH ? '❌ Código incorrecto. Pídeselo de nuevo al cliente' : 'No se pudo marcar. Revisa Internet'); }
},
async riderAccept(o) {
  if (this.riderBusy) return;
  this.riderBusy = true;
  try {
    let pos = null;
    try { pos = await this.riderGetPos(); }
    catch (e) {
      if (e && e.code === 0) { this.showNotification('Este dispositivo no tiene GPS disponible'); return; }
      if (e && e.code === 1) { this.showNotification('Activa el permiso de ubicación (GPS) para aceptar entregas'); return; }
    }
    const now = Date.now();
    const f = { status: 'on_the_way', v2: true, riderId: this.riderId, riderName: this.riderName, riderPhone: this.riderPhone, vehicle: this.riderVehicle, acceptedAt: now, riderPay: this.riderPayOf(o), riderPhoto: (this.riderDoc && this.riderDoc.photo) || '' };
    if (pos) { f.riderLat = pos.coords.latitude; f.riderLng = pos.coords.longitude; f.riderAcc = pos.coords.accuracy || null; f.riderHeading = Number.isFinite(pos.coords.heading) ? pos.coords.heading : null; f.riderUpdatedAt = now; this.riderPos = { lat: f.riderLat, lng: f.riderLng, acc: f.riderAcc, ts: now }; }
    try { await window.FB.acceptOrder(o.id, f); }
    catch (e) {
      if (e && e.message === 'tomado') this.showNotification('Este pedido ya fue tomado o asignado a otro repartidor');
      else this.showNotification('No se pudo aceptar. Revisa Internet');
      return;
    }
    this.showNotification('Entrega aceptada. Ve primero al comercio ' + this.vehicleByKey(this.riderVehicle).icon);
    this.riderTab = 'mine';
    this.riderStartGps();
  } finally { this.riderBusy = false; }
},

// ---------- GPS del repartidor estable (sin saltos) ----------
riderOnPos(p) {
  const c = p.coords, now = Date.now();
  this.riderGpsErr = '';
  if (!RIDER.last) RIDER.smooth = null;
  const prev = RIDER.smooth;
  let lat = c.latitude, lng = c.longitude;
  if (prev) {
    if (c.accuracy > 120 && now - prev.ts < 20000) return;
    const d = this.distM(prev.lat, prev.lng, lat, lng), dt = Math.max(1, (now - prev.ts) / 1000);
    if (d / dt > 45 && c.accuracy > 40) return;
    if (d < Math.max(5, c.accuracy * 0.25)) { lat = prev.lat; lng = prev.lng; }
    else { const k = c.accuracy <= 15 ? 0.85 : (c.accuracy <= 40 ? 0.6 : 0.4); lat = prev.lat + (lat - prev.lat) * k; lng = prev.lng + (lng - prev.lng) * k; }
  }
  RIDER.smooth = { lat: lat, lng: lng, ts: now };
  this.riderPos = { lat: lat, lng: lng, acc: c.accuracy, ts: now };
  if (this.showTrack && this.trackMode === 'rider') this.riderMapPush();
  const last = RIDER.last;
  if (last) { const dt = now - last.ts, moved = this.distM(last.lat, last.lng, lat, lng); if (dt < 3000) return; if (dt < 12000 && moved < 10) return; }
  RIDER.last = { lat: lat, lng: lng, ts: now };
  try { if (this.riderId && window.FB.updateRider) window.FB.updateRider(this.riderId, { online: true, riderLat: lat, riderLng: lng, riderAcc: c.accuracy || null, riderUpdatedAt: now, zone: (this.riderDoc && this.riderDoc.zone) || 'Comayagüela' }).catch(() => {}); } catch (e) {}
  const f = { riderLat: lat, riderLng: lng, riderAcc: c.accuracy || null, online: true, riderUpdatedAt: now, riderHeading: Number.isFinite(c.heading) ? c.heading : null, riderSpeed: Number.isFinite(c.speed) ? c.speed : null };
  this.riderMine.forEach(o => { window.FB.updateOrder(o.id, f).catch(() => {}); });
},

// ---------- Visor del cliente: sin parpadeo y solo después de recoger el pedido ----------
get inlineTrackKey() { const o = this.trackableOrder; return (this.role === 'customer' && this.custTab === 'status' && !(this.showTrack && !this.trackInline) && o && this.v2Picked(o)) ? o.id : ''; },
trackMove(to) {
  const m = TRK.marker; if (!m || !TRK.map) return;
  const from = m.getLatLng(), t0 = performance.now(), now = Date.now();
  const dur = Math.min(3000, Math.max(900, TRK.lastMoveAt ? now - TRK.lastMoveAt : 1500)); TRK.lastMoveAt = now;
  if (TRK.anim) cancelAnimationFrame(TRK.anim);
  const step = t => {
    if (!TRK.marker || !TRK.map) return;
    const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    TRK.marker.setLatLng([from.lat + (to[0] - from.lat) * e, from.lng + (to[1] - from.lng) * e]);
    if (k < 1) TRK.anim = requestAnimationFrame(step);
  };
  TRK.anim = requestAnimationFrame(step);
  if (TRK.follow) {
    try {
      const sz = TRK.map.getSize(), pt = TRK.map.latLngToContainerPoint(to);
      if (pt.x < sz.x * .25 || pt.x > sz.x * .75 || pt.y < sz.y * .25 || pt.y > sz.y * .75) TRK.map.panTo(to, { animate: true, duration: 1.2, easeLinearity: .25, noMoveStart: true });
    } catch (e) {}
  }
},
trackApply(o) {
  if (!o) return;
  const prevStatus = this.trackOrder ? this.trackOrder.status : null;
  this.trackOrder = o;
  if (this.trackMode === 'customer' && o.status === 'delivered' && prevStatus && prevStatus !== 'delivered') { this.showNotification('🎉 ¡Tu pedido fue entregado!'); }
  if (!TRK.map) return;
  this.trackSyncDest(o);
  const hidden = this.trackMode === 'customer' && !this.v2Picked(o);
  if (hidden || !Number.isFinite(o.riderLat) || !Number.isFinite(o.riderLng)) { this.trackFitOnce(null); return; }
  if (TRK.lastTs && o.riderUpdatedAt && o.riderUpdatedAt < TRK.lastTs) return;
  if (o.riderUpdatedAt) TRK.lastTs = o.riderUpdatedAt;
  const ll = [o.riderLat, o.riderLng], v = this.vehicleByKey(o.vehicle);
  if (!TRK.marker) {
    TRK.marker = L.marker(ll, { icon: this.riderIcon(o.vehicle), zIndexOffset: 1000, keyboard: false }).addTo(TRK.map);
    TRK.vehicle = o.vehicle; TRK.pts = [ll]; TRK.trail.setLatLngs(TRK.pts); TRK.trail.setStyle({ color: v.color });
    if (!this.trackFitOnce(ll)) TRK.map.setView(ll, 16);
  } else {
    if (TRK.vehicle !== o.vehicle && o.vehicle) { TRK.marker.setIcon(this.riderIcon(o.vehicle)); TRK.vehicle = o.vehicle; TRK.trail.setStyle({ color: v.color }); }
    const last = TRK.pts[TRK.pts.length - 1];
    const dm = last ? this.distM(last[0], last[1], ll[0], ll[1]) : 999;
    if (dm >= 4) { TRK.pts.push(ll); if (TRK.pts.length > 300) TRK.pts.shift(); TRK.trail.setLatLngs(TRK.pts); this.trackMove(ll); }
  }
  this.trackFetchRoute(o);
},
closeTrack() {
  try { if (TRK.unsub) TRK.unsub(); } catch (e) {} TRK.unsub = null;
  if (TRK.timer) { clearInterval(TRK.timer); TRK.timer = null; }
  if (TRK.anim) { cancelAnimationFrame(TRK.anim); TRK.anim = null; }
  try { if (TRK.map) TRK.map.remove(); } catch (e) {}
  TRK.map = null; TRK.marker = null; TRK.trail = null; TRK.dest = null; TRK.routeLine = null; TRK.routeCase = null; TRK.routeBusy = false; TRK.pts = []; TRK.vehicle = null; TRK.fitted = false; TRK.follow = true; TRK.lastTs = 0; TRK.lastMoveAt = 0;
  this.showTrack = false; this.trackInline = false; this.trackDestMode = 'customer'; this.trackOrder = null; this.trackMe = null; this.trackFollow = true; this.trackRoute = null; this.trackMode = 'customer';
},

// ---------- Ubicación del comercio (vendedor y administrador) ----------
async saveMerchantPhone() {
  const m = this.sellerMerchantRec; if (!m) { this.showNotification('No se encontró tu negocio'); return; }
  const v = String(this.v2MerchPhoneEdit === null ? (m.phone || '') : this.v2MerchPhoneEdit).trim();
  try { await window.FB.saveMerchant(m.id, { phone: v, sellerUpdatedAt: Date.now() }); this.showNotification('📞 Teléfono del comercio guardado'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar')); }
},
v2ParseLoc(s) {
  s = String(s || '');
  const r = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/[?&](?:q|ll|query|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/) || s.match(/(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)/);
  if (!r) return null; const lat = Number(r[1]), lng = Number(r[2]);
  return (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) ? { lat, lng } : null;
},
adminMerchantUseMyGps() {
  if (!navigator.geolocation) { this.showNotification('Este dispositivo no tiene GPS'); return; }
  navigator.geolocation.getCurrentPosition(p => { this.merchantForm.lat = p.coords.latitude; this.merchantForm.lng = p.coords.longitude; this.merchantForm.locAcc = Math.round(p.coords.accuracy || 0); this.showNotification('📍 Ubicación cargada. Toca «Guardar comercio»'); }, () => this.showNotification('No se pudo leer el GPS. Pega las coordenadas.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
},
adminMerchantParseLoc() {
  const r = this.v2ParseLoc(this.merchantLocText); if (!r) { this.showNotification('No encontré coordenadas. Ej: 14.0723, -87.1921 (los enlaces cortos no sirven)'); return; }
  this.merchantForm.lat = r.lat; this.merchantForm.lng = r.lng; this.merchantLocText = ''; this.showNotification('📍 Coordenadas cargadas. Toca «Guardar comercio»');
},
async adminSetMerchantLoc(m) {
  if (this.role !== 'admin') return;
  const s = window.prompt('Ubicación de «' + m.name + '»\nPega las coordenadas (ej: 14.0723, -87.1921) o un enlace largo de Google Maps.\nDeja vacío y acepta para usar TU ubicación actual (si estás en el comercio):', '');
  if (s === null) return;
  let r = null;
  if (String(s).trim() === '') {
    r = await new Promise(res => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }), () => res(null), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }); });
  } else r = this.v2ParseLoc(s);
  if (!r) { this.showNotification('No se pudo obtener la ubicación'); return; }
  try { await window.FB.saveMerchant(m.id, { lat: r.lat, lng: r.lng, locAcc: r.acc || null, locAt: Date.now(), locBy: 'Admin' }); this.showNotification('📍 Ubicación de ' + m.name + ' guardada'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar la ubicación')); }
},

// ---------- Soporte (repartidores / comercios ↔ administrador) ----------
supSeenMap() { try { return JSON.parse(localStorage.getItem('golosa_sup_seen') || '{}') || {}; } catch (e) { return {}; } },
supMsgsOf(thread) { return (this.supAll || []).filter(m => m.thread === thread).sort((a, b) => (a.at || 0) - (b.at || 0)); },
supUnread(thread) { this.supTick; const seen = this.supSeenMap()[thread] || 0, me = this.role === 'admin' ? 'admin' : 'user'; return this.supMsgsOf(thread).filter(m => m.from !== me && (m.at || 0) > seen).length; },
supMarkSeen(thread) { if (!thread) return; const mp = this.supSeenMap(), last = this.supMsgsOf(thread).reduce((a, x) => Math.max(a, x.at || 0), 0); if ((mp[thread] || 0) < last) { mp[thread] = last; try { localStorage.setItem('golosa_sup_seen', JSON.stringify(mp)); } catch (e) {} this.supTick++; } },
supMyThread() { return this.role === 'rider' ? 'rider_' + this.riderId : (this.role === 'seller' ? 'store_' + (this.selectedMerchantId || '') : ''); },
supUnreadTotal(kind) { this.supTick; if (this.role === 'rider' || this.role === 'seller') return this.supUnread(this.supMyThread()); const ths = {}; (this.supAll || []).forEach(m => { const thread = String(m && m.thread || ''); if (thread && (!kind || thread.indexOf(String(kind) + '_') === 0)) ths[thread] = 1; }); return Object.keys(ths).reduce((a, t) => a + this.supUnread(t), 0); },
supAdminList() {
  this.supTick; const kind = this.supAdminTab;
  const src = kind === 'rider' ? (this.riders || []).map(r => ({ thread: 'rider_' + r.id, name: r.name || ('Repartidor ' + r.id), sub: '#' + r.id })) : (this.merchants || []).map(m => ({ thread: 'store_' + m.id, name: m.name, sub: m.zone || '' }));
  // Conversaciones de cuentas que ya no están en la lista: también se muestran, para poder abrirlas y marcarlas como leídas
  const known = new Set(src.map(t => t.thread));
  (this.supAll || []).forEach(m => { const th = String(m.thread || ''); if (th.indexOf(kind + '_') !== 0 || known.has(th)) return; known.add(th); const u = this.supMsgsOf(th).filter(x => x.from !== 'admin').pop(); src.push({ thread: th, name: (u && u.name) || th, sub: 'cuenta anterior' }); });
  return src.map(t => { const ms = this.supMsgsOf(t.thread), last = ms[ms.length - 1]; return Object.assign({}, t, { last: last ? last.text : '', lastAt: last ? last.at : 0, unread: this.supUnread(t.thread) }); }).sort((a, b) => (b.unread - a.unread) || (b.lastAt - a.lastAt));
},
supOpenThread(t) { this.supThread = t; this.supMarkSeen(t); },
supThreadName() { const t = this.supThread || ''; if (t.indexOf('rider_') === 0) { const r = (this.riders || []).find(x => 'rider_' + x.id === t); return '🛵 ' + (r ? r.name : t); } const m = (this.merchants || []).find(x => 'store_' + x.id === t); return '🏪 ' + (m ? m.name : t); },
supTime(at) { return at ? new Date(at).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }) : ''; },
async supSend(thread) {
  const t = String(this.supText || '').trim(); if (!t || !thread) return;
  const adm = this.role === 'admin';
  const name = adm ? 'Soporte Golosa' : (this.role === 'rider' ? (this.riderName || 'Repartidor') : (this.heroName || this.sellerName || 'Comercio'));
  this.supText = '';
  try { await window.FB.addSupportMsg({ thread: thread, kind: thread.split('_')[0], from: adm ? 'admin' : 'user', name: name, text: t.slice(0, 800), at: Date.now() }); }
  catch (e) { this.supText = t; this.showNotification('No se pudo enviar. Revisa Internet'); }
},
v2TickSupport(alerts) {
  const key = this.role === 'rider' ? 'rider_' + this.riderId : (this.role === 'seller' ? 'store_' + (this.selectedMerchantId || '') : (this.role === 'admin' ? '*' : ''));
  if (!key || key === 'store_') return;
  if (V2.supKey !== key) {
    if (V2.supUnsub) { try { V2.supUnsub(); } catch (e) {} V2.supUnsub = null; }
    V2.supKey = key; V2.supGot = false; V2.supReady = false; this.supAll = [];
    if (window.FB && window.FB.watchSupport) V2.supUnsub = window.FB.watchSupport(key === '*' ? null : key, l => { this.supAll = l; V2.supGot = true; });
  }
  let open = '';
  if (this.role === 'rider' && this.riderTab === 'support') open = key;
  else if (this.role === 'seller' && this.activeTab === 'support') open = key;
  else if (this.role === 'admin' && this.activeTab === 'support' && this.supThread) open = this.supThread;
  if (open) this.supMarkSeen(open);
  if (!V2.supGot) return;
  const me = this.role === 'admin' ? 'admin' : 'user';
  const inc = (this.supAll || []).filter(m => m.from !== me), latest = inc.reduce((a, m) => Math.max(a, m.at || 0), 0);
  if (!V2.supReady) { V2.supReady = true; V2.supLatest = latest; }
  else if (latest > V2.supLatest) {
    V2.supLatest = latest; const m = inc.find(x => x.at === latest);
    if (m) { v2Play('msg'); this.showNotification('💬 ' + (m.name || 'Soporte') + ': ' + String(m.text).slice(0, 80)); v2Notify('💬 ' + (m.name || 'Soporte Golosa'), String(m.text).slice(0, 140), 'sup' + latest); }
  }
}
,
// ================= V2.1: aislamiento por comercio, tarifas, ganancias, plan premium =================
v2Min: {}, v2FeeOpen: false,
v2Own(o) { const id = this.selectedMerchantId; return !!o && (o.merchantId === id || (!o.merchantId && id === 'golosa-default')); },
v2OrdersFor(list) { V2.rawOrders = list; return this.role === 'seller' ? list.filter(o => this.v2Own(o)) : list; },
v2MerchantsFor(l) { V2.rawMerchants = l; if (this.role !== 'seller') return l; const sn = String(this.sellerName || '').trim().toLowerCase(); return l.filter(m => m.id === this.selectedMerchantId || (sn && String(m.sellerName || '').trim().toLowerCase() === sn)); },
v2NoWholesale(l) { l = l || []; return (this.role === 'admin' || this.role === 'seller') ? l : l.filter(m => m.kind !== 'wholesale' || m.audience === 'public'); },
v2ProductsFor(l) { V2.rawProducts = l; return this.role === 'seller' ? l.filter(p => p.merchantId === this.selectedMerchantId) : (this.role === 'admin' ? l : l.filter(p => !p.wholesale || p.audience === 'public')); },
v2Overlay(c) {
  if (this.role !== 'seller' && this.role !== 'customer') return c;
  const m = this.role === 'seller' ? this.sellerMerchantRec : (this.merchants || []).find(x => x.id === this.selectedMerchantId);
  return Object.assign({}, c, { sellerPhoto: (m && m.photo) || '', sellerDisplay: (m && m.name) || '', sellerAccounts: (m && m.accounts) || [] });
},
async v2SaveSellerProfile(f) {
  const m = this.sellerMerchantRec; if (!m) throw new Error('sin comercio');
  await window.FB.saveMerchant(m.id, { photo: f.photo || '', sellerUpdatedAt: Date.now() });
  if (f.name && f.name.trim() && f.name.trim() !== m.name) await window.FB.saveMerchant(m.id, { name: f.name.trim() });
},
async v2SaveAccts(l) { const m = this.sellerMerchantRec; if (!m) throw new Error('sin comercio'); await window.FB.saveMerchant(m.id, { accounts: l }); },
v2Isolate() {
  if (this.role !== 'seller') { V2.lastSel = null; return; }
  const sel = this.selectedMerchantId, sig = sel + '|' + (this.sellerMerchantRec ? (this.sellerMerchantRec.photo || '').length + (this.sellerMerchantRec.name || '') + JSON.stringify(this.sellerMerchantRec.accounts || []) : '');
  if (V2.lastSel !== sel) {
    V2.lastSel = sel;
    if (V2.rawOrders) this.orders = this.v2OrdersFor(V2.rawOrders);
    if (V2.rawProducts) this.merchantProducts = this.v2ProductsFor(V2.rawProducts);
    if (V2.rawMerchants) this.merchants = this.v2MerchantsFor(V2.rawMerchants);
  }
  if (V2.ovSig !== sig) { V2.ovSig = sig; this.cfg = this.v2Overlay(this.cfg); }
},
v2IsoCust() { if (this.role !== 'customer') return; const m = (this.merchants || []).find(x => x.id === this.selectedMerchantId), sig = m ? m.id + (m.photo || '').length + (m.name || '') + JSON.stringify(m.accounts || []) : ''; if (V2.ovSigC !== sig) { V2.ovSigC = sig; this.cfg = this.v2Overlay(this.cfg); } },

// ---------- Alertas grandes con acción ----------
v2AlertStyle(a) { return { pending: ['#e11d48', 'confirm', '✅ Aceptar pedido'], rider: ['#ea580c', 'accept', '✅ Aceptar pedido'], handoff: ['#059669', 'pickup', '📦 Recibí el pedido'], atm: ['#6d28d9', 'hand', '📦 Entregado al repartidor'], pit: ['#059669', 'mute', '👍 Entendido'] }[a.key] || ['#e11d48', '', '']; },
v2Decorate(list) { return list.map(a => { const s = this.v2AlertStyle(a); return Object.assign({}, a, { bg: s[0], act: s[1], actLabel: s[2], sig: a.key + '|' + a.text }); }); },
v2Go(a) {
  if (!a) return;
  this.v2Min[a.key] = a.sig;
  if (a.go === 'orders') this.activeTab = 'orders';
  else if (a.go === 'avail' || a.go === 'mine') { this.riderTab = a.go; }
  else if (a.go === 'status') this.custTab = 'status';
  setTimeout(() => { try { window.scrollTo({ top: 0, behavior: 'smooth' }); const r = document.querySelector('.rider-content, main'); if (r) r.scrollTo && r.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }, 60);
},
get isSupplier() { const m = this.sellerMerchantRec; return !!m && m.kind === 'wholesale'; },
get merchantsByKind() { return (this.merchants || []).filter(m => (this.merchantKind === 'wholesale') === (m.kind === 'wholesale')); },
get wholesalersList() { return (this.wholesalers || []).filter(m => this.gvSeesSupplier(m) && m.status === 'published' && m.id !== this.selectedMerchantId).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))); },
wholesaleItems(m) { return (this.wholesaleProducts || []).filter(p => p.merchantId === m.id && p.available !== false && (p.approval || 'approved') === 'approved'); },
wsOpen(m) { this.wsSel = this.wsSel === m.id ? '' : m.id; },
wsDefaults() { return { unit: 'libra', levels: [{ name: 'Unidad', qty: 1, price: 0, min: 1 }], avail: 'now', leadDays: 1, delivery: 'both', origin: '', season: '', cold: false }; },
wsCleanLevels(ls) { return (ls || []).map(l => ({ name: String(l.name || '').trim() || 'Unidad', qty: Math.max(1, Number(l.qty) || 1), price: Number(l.price) || 0, min: Math.max(1, Number(l.min) || 1) })).filter(l => l.price > 0); },
wsProductExtras(f) { return { unit: f.unit || 'libra', levels: this.wsCleanLevels(f.levels), avail: f.avail || 'now', leadDays: Math.max(0, Number(f.leadDays) || 0), delivery: f.delivery || 'both', origin: String(f.origin || '').trim(), season: String(f.season || '').trim(), cold: !!f.cold }; },
wsLevels(p) { return (p.levels && p.levels.length) ? p.levels : [{ name: 'Unidad', qty: 1, price: Number(p.price) || 0, min: 1 }]; },
wsKey(p, i) { return i ? p.id + '|' + i : p.id; },
wsGet(p, i) { return (this.wsCartSup === p.merchantId && this.wsCart[this.wsKey(p, i)]) || 0; },
wsQtyL(p, i, d) { if (this.wsCartSup && this.wsCartSup !== p.merchantId) this.wsCart = {}; this.wsCartSup = p.merchantId; const l = this.wsLevels(p)[i], min = Math.max(1, Number(l.min) || 1), cur = this.wsCart[this.wsKey(p, i)] || 0; let q = cur + d; if (d > 0 && cur === 0) q = min; if (q < min) q = 0; q = Math.min(999, q); this.wsCart = Object.assign({}, this.wsCart, { [this.wsKey(p, i)]: q }); },
wsAvailText(p) { return { now: '✅ Disponible ahora', season: '🌱 Por temporada', order: '📅 Bajo pedido' }[p.avail || 'now'] || ''; },
wsDeliveryText(p) { return { seller: '🚚 Entrega a domicilio', pickup: '🏬 Retiras en bodega', both: '🚚 Entrega o retiro' }[p.delivery || 'both'] || ''; },
get wsCartItems() { const sup = this.wsSel; if (!sup || this.wsCartSup !== sup) return []; const out = []; (this.wholesaleProducts || []).filter(p => p.merchantId === sup).forEach(p => { const multi = !!(p.levels && p.levels.length); this.wsLevels(p).forEach((l, i) => { const q = this.wsCart[this.wsKey(p, i)] || 0; if (q > 0) out.push({ name: multi ? p.name + ' · ' + l.name + (Number(l.qty) > 1 ? ' (' + l.qty + ' ' + (p.unit || 'u') + ')' : '') : p.name, price: Number(l.price) || 0, qty: q, note: '' }); }); }); return out; },
get wsTotal() { return this.wsCartItems.reduce((a, i) => a + i.price * i.qty, 0); },
get wsActiveCount() { return (this.myWholesale || []).filter(o => o.status === 'pending' || o.status === 'confirmed' || o.status === 'on_the_way').length; },
wsStatusText(o) { return { pending: '⏳ Esperando al proveedor', confirmed: '✅ Aceptado · preparando', on_the_way: '🛵 En camino', delivered: '📦 Entregado', rejected: '❌ Rechazado' }[o.status] || o.status; },
notifyWholesale(l) {
const prev = V2.wsPrev, cur = {};
(l || []).forEach(o => { cur[o.id] = o.status; if (prev && prev[o.id] && prev[o.id] !== o.status) { const t = { confirmed: '✅ aceptó', rejected: '❌ rechazó', on_the_way: '🛵 envió', delivered: '📦 entregó' }[o.status]; if (t) { this.showNotification('🏭 ' + (o.merchantName || 'El proveedor') + ' ' + t + ' tu pedido'); v2Play('msg'); } } });
V2.wsPrev = cur;
},
async wsSend() {
if (this.wsBusy) return;
const sup = (this.wholesalers || []).find(m => m.id === this.wsSel), items = this.wsCartItems, me = this.sellerMerchantRec;
if (!sup || !items.length) { this.showNotification('Agrega productos al pedido'); return; }
if (!me) { this.showNotification('Tu cuenta todavía no está vinculada a un comercio'); return; }
this.wsBusy = true;
const now = Date.now(), total = this.wsTotal;
const order = { merchantId: sup.id, merchantName: sup.name || '', merchantZone: sup.zone || '', merchantCommissionPct: Number(sup.commissionPct) || 0, customerName: me.name || this.sellerName, phone: String(me.phone || me.whatsapp || '').trim(), address: me.address || '', items, note: (this.wsNote || '').trim(), total, status: 'pending', createdAt: now, payMethod: 'cash', paid: false, paidWith: total, change: 0, prepMinutes: 15, etaAt: now + 900000, shipFee: 0, grandTotal: total, custPhoto: me.photo || '', wholesale: true, buyerMerchantId: me.id, buyerMerchantName: me.name || '' };
if (this.merchantHasGps(me)) { order.custLat = Number(me.lat); order.custLng = Number(me.lng); order.custGpsAt = now; }
try { await window.FB.ensureAnon(); order.custUid = window.FB.uid(); } catch (e) {}
try { const dc = String(Math.floor(1000 + Math.random() * 9000)); order.delCodeH = await this.sha('dc:' + now + ':' + dc); localStorage.setItem('golosa_dc_' + now, dc); } catch (e) {}
try { await window.FB.addOrder(order); this.wsCart = {}; this.wsCartSup = ''; this.wsNote = ''; this.wsSel = ''; this.wsView = 'orders'; this.showNotification('🏭 Pedido enviado a ' + (sup.name || 'el proveedor')); }
catch (e) { console.error('wsSend', e); this.showNotification(this.fbErr(e, 'No se pudo enviar el pedido. Revisa Internet')); }
this.wsBusy = false;
},
async setMerchantAudience(m, a) {
if (this.role !== 'admin' || !m) return;
if (!['merchants', 'premium', 'public'].includes(a)) return;
try { await window.FB.saveMerchant(m.id, { audience: a }); const n = await window.FB.setProductsAudience(m.id, a); this.showNotification('Visibilidad actualizada (' + n + ' productos)'); }
catch (e) { this.showNotification(this.fbErr(e, 'No se pudo cambiar la visibilidad')); }
},
async v2Reject(a) { const o = (this.pendingOrders || [])[0]; if (!o) return; if (!window.confirm('¿Rechazar el pedido de ' + o.customerName + '?')) return; await this.rejectOrder(o); this.v2Tick(); },
async v2Act(a) {
  if (!a) return; const k = a.key; let o = null;
  try {
    if (k === 'pending') { o = (this.pendingOrders || [])[0]; if (o) { if (o.payMethod === 'transfer' && !o.paid) { this.showNotification('Primero confirma el pago por transferencia'); this.v2Go(a); return; } await this.confirmOrder(o); } }
    else if (k === 'rider') { o = (this.riderAssigned || [])[0] || (this.riderAvailable || [])[0]; if (o) await this.riderAccept(o); }
    else if (k === 'handoff') { o = (this.riderMine || []).find(x => x.v2 && x.handedAt && !x.pickedAt); if (o) await this.riderPickup(o); }
    else if (k === 'atm') { o = (this.orders || []).find(x => x.status === 'on_the_way' && x.v2 && x.atMerchantAt && !x.handedAt && x.merchantId === this.selectedMerchantId); if (o) await this.merchantHand(o); }
    else if (k === 'pit') { this.v2Mute(a); }
  } catch (e) { console.error('v2Act', e); }
  this.v2Tick();
},

// ---------- Tarifas y ganancias de la plataforma ----------
v2OrdersOf(kind, e) { return (this.orders || []).filter(o => o.status === 'delivered' && (kind === 'rider' ? o.riderId === e.id : (o.merchantId === e.id || (!o.merchantId && e.id === 'golosa-default')))); },
get v2FeeMerchants() { return (this.merchants || []).map(m => this.v2FeeRow('merchant', m)); },
get v2FeeRiders() { return (this.riders || []).map(r => this.v2FeeRow('rider', r)); },
get v2FeeTotals() { const a = this.v2FeeMerchants.concat(this.v2FeeRiders); return { today: a.reduce((s, r) => s + r.today, 0), owed: a.reduce((s, r) => s + r.owed, 0) }; },
get v2Counts() { const r = this.riders || [], m = this.merchants || []; return { rAct: r.filter(x => x.active !== false).length, rOn: r.filter(x => x.active !== false && x.online === true).length, rAll: r.length, mAll: m.length, mPub: m.filter(x => x.status === 'published').length }; },
get v2MyFee() { if (this.role === 'rider' && this.riderDoc) return this.v2FeeRow('rider', Object.assign({ id: this.riderId, name: this.riderName }, this.riderDoc, { id: this.riderId })); if (this.role === 'seller' && this.sellerMerchantRec) return this.v2FeeRow('merchant', this.sellerMerchantRec); return null; },
v2AdminForm: { bank: '', holder: '', number: '', price: '', text: '', loaded: false },
v2LoadAdminForm() { const a = this.cfg.adminAcct || {}, p = this.cfg.premium || {}; this.v2AdminForm = { bank: a.bank || '', holder: a.holder || '', number: a.number || '', price: p.price || '', text: p.text || '', payHolder: (this.cfg.payInfo || {}).holder || '', payId: (this.cfg.payInfo || {}).idn || '', payLines: ((this.cfg.payInfo || {}).accounts || []).join('\n'), loaded: true }; },
async v2SaveAdminCfg() {
  const f = this.v2AdminForm;
  try { await window.FB.setConfig({ payInfo: { holder: (f.payHolder || '').trim(), idn: (f.payId || '').trim(), accounts: (f.payLines || '').split('\n').map(x => x.trim()).filter(Boolean) }, adminAcct: { bank: f.bank.trim(), holder: f.holder.trim(), number: f.number.trim() }, premium: { price: Number(f.price) || 0, text: f.text.trim() } }); this.showNotification('✅ Cuenta y plan Premium guardados'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar')); }
},
async v2AskPremium() {
  const t = this.supMyThread(); if (!t) return; const name = this.role === 'rider' ? (this.riderName || 'Repartidor') : (this.heroName || this.sellerName || 'Comercio');
  try { await window.FB.addSupportMsg({ thread: t, kind: t.split('_')[0], from: 'user', name: name, text: '⭐ Quiero activar el Plan Premium mensual.', at: Date.now() }); this.showNotification('⭐ Solicitud enviada. El administrador te responderá por Soporte'); }
  catch (e) { this.showNotification('No se pudo enviar. Revisa Internet'); }
},
v2CopyAcct() { const a = this.cfg.adminAcct || {}; const t = (a.bank || '') + ' · ' + (a.holder || '') + ' · ' + (a.number || ''); try { navigator.clipboard.writeText(a.number || t); this.showNotification('Número de cuenta copiado'); } catch (e) { this.showNotification(t); } }
,
// =====================================================================
// SEGURIDAD: acceso con Firebase Authentication (administrador, comercios, repartidores)
// =====================================================================
merchantPriv: {}, userRoles: [], v2Auth: '', v2Cred: null, v2Busy: false,
v2AuthMsg(e) {
  const c = e && e.code || '';
  if (c === 'auth/network-request-failed') return 'No se pudo conectar. Revisa Internet';
  if (c === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos minutos';
  if (c === 'auth/operation-not-allowed') return 'El acceso por correo/contraseña no está activado en Firebase';
  if (c === 'permission-denied') return 'Tu cuenta no tiene permiso. Habla con el administrador';
  return 'Usuario o contraseña incorrectos';
},
v2CanFallback(e) { const c = e && e.code || ''; return ['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password', 'auth/invalid-email', 'auth/operation-not-allowed', 'auth/invalid-login-credentials'].indexOf(c) >= 0; },
async adminEnter() {
  const email = String(this.authName || '').trim().toLowerCase(), pass = this.authPass;
  if (email) {
    try {
      await window.FB.loginStaff(email, pass);
      const r = await window.FB.myRole();
      if (!r || r.role !== 'admin') { await window.FB.signOutUser(); this.authError = 'Esa cuenta no es de administrador'; return; }
      window.FB.setScope({ role: 'admin' }); this.v2Auth = 'fb';
    } catch (e) { this.authError = this.v2AuthMsg(e); return; }
  } else {
    if (!LEGACY_LOGIN) { this.authError = 'Escribe el correo de tu cuenta de administrador'; return; }
    if (window.FB.SECURE) { let r = {}; try { r = await window.FB.api('login', { kind: 'admin', pass: pass }); } catch (e) {} if (!r.ok) { this.authError = r.msg || 'Clave incorrecta'; return; } }
    else if (await this.sha(pass) !== this.ADMIN_HASH) { this.authError = 'Clave incorrecta'; return; }
    window.FB.setScope({ role: 'legacy' }); this.v2Auth = 'legacy';
  }
  this.sellerName = 'Admin'; this.role = 'admin'; this.activeTab = 'home'; this.authError = ''; this.authPass = ''; this.startStaff(); setTimeout(() => this.ensureLegacyMerchant(), 900);
},
async sellerEnter() {
  const user = String(this.authName || '').trim();
  if (!user) { this.authError = 'Escribe tu usuario'; return; }
  let fbOk = false, mid = '';
  try {
    await window.FB.loginStaff(user, this.authPass);
    const r = await window.FB.myRole();
    if (!r || r.role !== 'merchant' || !r.merchantId) { await window.FB.signOutUser(); this.authError = 'Esta cuenta no está vinculada a un comercio'; return; }
    fbOk = true; mid = r.merchantId;
  } catch (e) {
    if (!(LEGACY_LOGIN && this.v2CanFallback(e))) { this.authError = this.v2AuthMsg(e); return; }
  }
  if (fbOk) {
    this.selectedMerchantId = mid; window.FB.setScope({ role: 'seller', merchantId: mid }); this.v2Auth = 'fb';
    this.sellerName = user; this.role = 'seller'; this.activeTab = 'orders'; this.authError = ''; this.authPass = ''; this.startStaff();
    return;
  }
  // --- acceso antiguo (solo mientras LEGACY_LOGIN = true) ---
  if (window.FB.SECURE) { let r = {}; try { r = await window.FB.api('login', { kind: 'seller', pass: this.authPass }); } catch (e) {} if (!r.ok) { this.authError = r.msg || 'Clave incorrecta'; return; } }
  else if (await this.sha(this.authPass) !== await this.sellerHashNow()) { this.authError = 'Usuario o contraseña incorrectos'; return; }
  window.FB.setScope({ role: 'legacy' }); this.v2Auth = 'legacy';
  this.sellerName = user; this.role = 'seller'; this.activeTab = 'orders'; this.authError = ''; this.startStaff();
  const sm = this.merchants.find(x => String(x.sellerName || '').trim().toLowerCase() === this.sellerName.toLowerCase()) || null;
  if (!sm) { this.showNotification('Tu usuario no está vinculado a ningún comercio. Pídele al administrador que lo asigne.'); this.logout(); return; }
  this.selectedMerchantId = sm.id; this.merchantSellerEdit = { name: sm.name || '', description: sm.description || '', address: sm.address || '', hours: sm.hours || '' };
},
async riderEnter() {
  const raw = this.riderNorm(this.riderUser), pass = this.authPass;
  if (!raw || !pass) { this.authError = 'Escribe tu número de usuario y tu contraseña'; return; }
  this.authError = '';
  const uname = raw.indexOf('rider.') === 0 ? raw : 'rider.' + raw;
  let prof = null, au = null, fb = false, id = raw;
  try {
    await window.FB.loginStaff(uname, pass);
    const r = await window.FB.myRole();
    if (!r || r.role !== 'rider' || !r.riderId) { await window.FB.signOutUser(); this.authError = 'Esta cuenta no es de repartidor'; return; }
    id = r.riderId; prof = await window.FB.getRider(id); au = { mustChange: !!r.mustChange }; fb = true;
  } catch (e) {
    if (!(LEGACY_LOGIN && this.v2CanFallback(e))) { this.authError = this.v2AuthMsg(e); return; }
  }
  if (!fb) {
    try { [prof, au] = await Promise.all([window.FB.getRider(raw), window.FB.getRiderAuth(raw)]); } catch (e) { this.authError = 'Usuario o contraseña incorrectos'; return; }
    if (!prof || !au || au.hash !== await this.riderHash(raw, pass)) { this.authError = 'Usuario o contraseña incorrectos'; return; }
    id = raw;
  }
  if (!prof) { this.authError = 'No se encontró tu perfil. Habla con el administrador'; return; }
  if (prof.active === false) { await window.FB.signOutUser(); this.authError = 'Tu usuario está desactivado. Habla con el administrador'; return; }
  this.v2Auth = fb ? 'fb' : 'legacy';
  if (au && au.mustChange) { this.riderPending = { id: id, prof: prof }; this.riderNew1 = ''; this.riderNew2 = ''; this.authView = 'riderChange'; this.authError = ''; return; }
  this.riderStartSession(prof);
},
async riderChangeFirst() {
  const p = this.riderPending; if (!p) { this.goAuth('riderLogin'); return; }
  if (this.riderNew1.length < 6) { this.authError = 'La contraseña debe tener al menos 6 caracteres'; return; }
  if (this.riderNew1 !== this.riderNew2) { this.authError = 'Las contraseñas no coinciden'; return; }
  try {
    if (this.v2Auth === 'fb') await window.FB.setFirstPassword(this.riderNew1);
    else await window.FB.updateRiderAuth(p.id, { hash: await this.riderHash(p.id, this.riderNew1), mustChange: false, changedAt: Date.now() });
  } catch (e) { this.authError = 'No se pudo guardar. Vuelve a entrar e inténtalo otra vez'; return; }
  this.riderPending = null; this.riderNew1 = ''; this.riderNew2 = '';
  this.riderStartSession(p.prof);
},
async riderResume(id) {
  let fb = false;
  try { const r = await window.FB.myRole(); fb = !!(r && r.role === 'rider' && r.riderId === id); } catch (e) {}
  if (!fb && !LEGACY_LOGIN) { this.authError = 'Tu sesión venció. Entra con tu contraseña'; return; }
  let prof; try { prof = await window.FB.getRider(id); } catch (e) { this.authError = fb ? 'No se pudo conectar. Revisa Internet' : 'Tu sesión venció. Entra con tu contraseña'; return; }
  if (!prof || prof.active === false) { this.authError = 'Tu usuario ya no está activo. Habla con el administrador'; return; }
  this.v2Auth = fb ? 'fb' : 'legacy';
  this.riderStartSession(prof);
},
async riderChangePass() {
  if (this.riderNew1.length < 6) { this.riderSecMsg = 'La nueva contraseña debe tener al menos 6 caracteres'; return; }
  if (this.riderNew1 !== this.riderNew2) { this.riderSecMsg = 'Las contraseñas nuevas no coinciden'; return; }
  try {
    if (this.v2Auth === 'fb') await window.FB.changeMyPassword(this.riderOld, this.riderNew1);
    else {
      const au = await window.FB.getRiderAuth(this.riderId);
      if (!au || au.hash !== await this.riderHash(this.riderId, this.riderOld)) { this.riderSecMsg = 'La contraseña actual es incorrecta'; return; }
      await window.FB.updateRiderAuth(this.riderId, { hash: await this.riderHash(this.riderId, this.riderNew1), mustChange: false, changedAt: Date.now() });
    }
  } catch (e) { this.riderSecMsg = (e && (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password')) ? 'La contraseña actual es incorrecta' : 'No se pudo guardar. Revisa Internet'; return; }
  this.riderOld = ''; this.riderNew1 = ''; this.riderNew2 = ''; this.riderSecMsg = '✅ Contraseña cambiada';
},

// ---------- Administrador: crear accesos ----------
v2RoleOf(kind, id) { return (this.userRoles || []).find(r => kind === 'merchant' ? (r.role === 'merchant' && r.merchantId === id) : (r.role === 'rider' && r.riderId === id)) || null; },
v2SlugUser(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 24); },
v2AccessErr(e) {
  if (e && e.code === 'golosa/timeout') return 'El servidor no respondió. Revisa tu internet, recarga la app y verifica si el acceso ya se creó antes de repetir.'; const c = e && e.code || ''; if (c === 'auth/email-already-in-use') return 'Ese usuario ya existe. Elige otro nombre de usuario'; if (c === 'auth/weak-password') return 'La contraseña es muy débil (mínimo 6 caracteres)'; if (c === 'auth/operation-not-allowed') return 'Activa «Correo electrónico/contraseña» en Firebase → Authentication'; if (c === 'permission-denied') return 'Sin permiso. Entra con tu cuenta de administrador de Firebase'; return 'No se pudo crear el acceso: ' + (c || (e && e.message) || 'error'); },
async adminCreateMerchantAccess(m) {
  if (this.role !== 'admin' || this.v2Auth !== 'fb') { this.showNotification('Entra con tu cuenta de administrador de Firebase para crear accesos'); return; }
  const user = String(window.prompt('Usuario para «' + m.name + '» (letras, números y puntos, sin espacios):', this.v2SlugUser(m.name)) || '').trim().toLowerCase();
  if (!user) return; if (!/^[a-z0-9._-]{3,30}$/.test(user)) { this.showNotification('Usuario no válido. Usa 3 a 30 letras o números'); return; }
  const pass = String(window.prompt('Contraseña para ese usuario (mínimo 6). Déjala vacía para generar una:', '') || '').trim() || this.genPass();
  if (pass.length < 6) { this.showNotification('La contraseña debe tener al menos 6 caracteres'); return; }
  this.v2Busy = true;
  try {
    const uid = await window.FB.createAccess(user, pass);
    for (const r of (this.userRoles || []).filter(x => x.role === 'merchant' && x.merchantId === m.id)) { try { await window.FB.deleteRole(r.id); } catch (e) {} }
    await window.FB.bindRole(uid, { role: 'merchant', merchantId: m.id, username: user });
    this.v2Cred = { kind: 'Comercio', name: m.name, user: user, pass: pass };
    this.showNotification('✅ Acceso creado para ' + m.name);
  } catch (e) { this.showNotification(this.v2AccessErr(e)); }
  this.v2Busy = false;
},
async v2RiderAccess(id, name, pass) {
  const mine = (this.userRoles || []).filter(x => x.role === 'rider' && x.riderId === id), n = mine.length;
  const uname = n === 0 ? 'rider.' + id : 'rider.' + id + '.' + (n + 1);
  const uid = await window.FB.createAccess(uname, pass);
  for (const r of mine) { try { await window.FB.deleteRole(r.id); } catch (e) {} }
  await window.FB.bindRole(uid, { role: 'rider', riderId: id, username: uname, mustChange: true });
  return n === 0 ? id : uname;
},
async createRider() {
  if (this.role !== 'admin') { this.riderMsg = 'Solo el administrador puede crear repartidores'; return; }
  const f = this.riderForm, name = f.name.trim(), id = this.riderNorm(f.id) || this.nextRiderId(), pass = String(f.pass || '').trim() || this.genPass();
  if (!window.FB) { this.riderMsg = 'Firebase no está listo. Recarga la página.'; return; }
  if (!name) { this.riderMsg = 'Escribe el nombre del repartidor'; return; }
  if (!/^[a-z0-9_-]{3,20}$/.test(id)) { this.riderMsg = 'El usuario debe tener 3 a 20 letras o números, sin espacios'; return; }
  if (pass.length < 6) { this.riderMsg = 'La clave temporal debe tener al menos 6 caracteres'; return; }
  try {
    const now = Date.now();
    await window.FB.addRider({ id: id, name: name, phone: f.phone.trim(), zone: f.zone || 'Comayagüela', online: false, active: true, createdAt: now, createdBy: this.sellerName }, { hash: await this.riderHash(id, pass), mustChange: true, createdAt: now });
    let shownId = id;
    if (this.v2Auth === 'fb') { try { shownId = await this.v2RiderAccess(id, name, pass); } catch (e) { this.showNotification(this.v2AccessErr(e)); } }
    this.riderCreated = { id: shownId, name: name, pass: pass }; this.riderForm = { name: '', phone: '', id: '', pass: '', zone: 'Comayagüela' }; this.riderMsg = '';
    this.showNotification('Repartidor creado');
  } catch (e) { console.error('createRider', e); this.riderMsg = this.fbErr(e, 'No se pudo guardar. Revisa Internet'); }
},
async resetRiderPass(r) {
  if (this.role !== 'admin') return;
  const pass = this.genPass();
  try {
    let shownId = r.id;
    if (this.v2Auth === 'fb') shownId = await this.v2RiderAccess(r.id, r.name, pass);
    try { await window.FB.updateRiderAuth(r.id, { hash: await this.riderHash(r.id, pass), mustChange: true, resetAt: Date.now() }); } catch (e) {}
    this.riderCreated = { id: shownId, name: r.name, pass: pass }; this.showNotification('Clave temporal generada');
  } catch (e) { this.showNotification(this.v2AccessErr(e)); }
},
async adminPrepareData() {
  if (this.role !== 'admin' || this.v2Auth !== 'fb') { this.showNotification('Entra con tu cuenta de administrador de Firebase'); return; }
  if (!window.confirm('Esto copia datos a las colecciones nuevas (no borra nada):\n• lista pública de repartidores\n• tarifas privadas de comercios\n• pedidos antiguos sin comercio → Golosa\n¿Continuar?')) return;
  this.v2Busy = true;
  try { const r = await window.FB.migrate(); this.showNotification('✅ Listo: ' + r.riders + ' repartidores, ' + r.fees + ' tarifas, ' + r.orders + ' pedidos antiguos'); }
  catch (e) { this.showNotification('No se pudo completar: ' + ((e && e.code) || (e && e.message) || 'error')); }
  this.v2Busy = false;
},
v2CredText() { const c = this.v2Cred; return c ? ('Golosa — acceso de ' + c.kind.toLowerCase() + ' ' + c.name + '\nUsuario: ' + c.user + '\nContraseña: ' + c.pass + '\nCámbiala en Ajustes después de entrar.') : ''; },

// ---------- Tarifas privadas de comercios (merchantPrivate) ----------
v2FeeRow(kind, e) {
  if (kind === 'merchant') e = Object.assign({}, e, (this.merchantPriv || {})[e.id] || {});
  const fee = Number(e.feePerOrder) || 0, reset = Number(e.feeResetAt) || 0, td = new Date().toDateString();
  const since = this.v2OrdersOf(kind, e).filter(o => (o.deliveredAt || o.createdAt) > reset);
  const today = since.filter(o => new Date(o.deliveredAt || o.createdAt).toDateString() === td);
  const by = {}; since.forEach(o => { const d = new Date(o.deliveredAt || o.createdAt); const k = d.toDateString(); (by[k] = by[k] || { t: d.getTime(), n: 0 }).n++; });
  const days = Object.keys(by).map(k => ({ label: new Date(by[k].t).toLocaleDateString('es-HN', { weekday: 'short', day: 'numeric', month: 'short' }), n: by[k].n, amt: by[k].n * fee, t: by[k].t })).sort((a, b) => b.t - a.t).slice(0, 14);
  const last = (e.feeHistory || []).slice(-1)[0] || null;
  return { id: e.id, name: e.name || e.id, kind: kind, fee: fee, nToday: today.length, today: today.length * fee, nOwed: since.length, owed: since.length * fee, days: days, last: last, premium: (Number(e.premiumUntil) || 0) > Date.now(), premiumUntil: Number(e.premiumUntil) || 0, ent: e };
},
async v2SaveFee(kind, e, v) {
  if (this.role !== 'admin') return; const n = Math.max(0, Number(String(v).replace(',', '.')) || 0);
  try { if (kind === 'rider') await window.FB.updateRider(e.id, { feePerOrder: n }); else await window.FB.saveMerchantPrivate(e.id, { feePerOrder: n }); this.showNotification('Tarifa de ' + (e.name || e.id) + ': ' + this.formatMoney(n) + ' por pedido'); }
  catch (er) { this.showNotification(this.fbErr(er, 'No se pudo guardar la tarifa')); }
},
async v2ResetFee(row) {
  if (this.role !== 'admin') return;
  if (!window.confirm('¿Ya cobraste ' + this.formatMoney(row.owed) + ' a ' + row.name + '?\nSe reiniciará su cuenta a L. 0.00.')) return;
  const now = Date.now(), h = (row.ent.feeHistory || []).slice(-19).concat([{ at: now, amount: row.owed, orders: row.nOwed }]);
  try { const f = { feeResetAt: now, feeHistory: h }; if (row.kind === 'rider') await window.FB.updateRider(row.id, f); else await window.FB.saveMerchantPrivate(row.id, f); this.showNotification('✅ Cuenta de ' + row.name + ' reiniciada'); }
  catch (er) { this.showNotification(this.fbErr(er, 'No se pudo reiniciar')); }
},
async v2TogglePremium(row) {
  if (this.role !== 'admin') return; const f = { premiumUntil: row.premium ? 0 : Date.now() + 30 * 86400000 };
  try { if (row.kind === 'rider') await window.FB.updateRider(row.id, f); else await window.FB.saveMerchantPrivate(row.id, f); this.showNotification(row.premium ? 'Premium quitado' : '⭐ Premium activado por 30 días'); }
  catch (er) { this.showNotification(this.fbErr(er, 'No se pudo cambiar')); }
}
,
// =====================================================================
// V4: diagnóstico de permisos, alarmas del cliente y claves temporales de comercios
// =====================================================================
v2Warn: '',
V2warnClose() { V2.denied = 0; this.v2Warn = ''; },
v2WarnTick() {
  let w = '';
  if (V2.roleFor !== this.role) { V2.roleFor = this.role; V2.roleStamp = Date.now(); }
  if (V2.denied && V2.denied > V2.roleStamp + 500 && Date.now() - V2.denied < 60000 && this.role) {
    if (this.role === 'seller' || this.role === 'rider') w = this.v2Auth === 'fb' ? '⚠️ Tu cuenta no tiene permiso para ver los pedidos. Avisa al administrador: tu acceso puede estar mal vinculado.' : '⚠️ Tu acceso antiguo ya no tiene permiso. Pídele a tu administrador tu usuario y clave nuevos para recibir pedidos.';
    else if (this.role === 'admin') w = this.v2Auth !== 'fb' ? '⚠️ Entraste con la clave antigua. Cierra sesión y entra con tu correo y contraseña de Firebase.' : '⚠️ Firebase rechazó una consulta' + (V2.deniedPath ? ' (' + V2.deniedPath + ')' : '') + '. Si se repite, revisa las reglas de Firestore.';
  }
  if (w !== this.v2Warn) this.v2Warn = w;
},
get v2OrderDiag() {
  return (this.orders || []).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 5).map(o => {
    const m = (this.merchants || []).find(x => x.id === o.merchantId), r = o.merchantId ? this.v2RoleOf('merchant', o.merchantId) : null;
    return { id: o.id, who: o.customerName, t: new Date(o.createdAt).toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' }), status: o.status, shop: m ? m.name : (o.merchantName || '(sin comercio)'), mid: o.merchantId || '', access: r ? r.username : '' };
  });
},
async adminMerchantTemp(m) {
  if (this.role !== 'admin') return;
  if (this.v2Auth !== 'fb') { this.showNotification('Entra con tu correo y contraseña de Firebase para crear accesos'); return; }
  const cur = this.v2RoleOf('merchant', m.id);
  if (cur && !window.confirm('«' + m.name + '» ya tiene el usuario «' + cur.username + '».\nSe creará un usuario y una clave temporal NUEVOS y el anterior dejará de funcionar.\n¿Continuar?')) return;
  const base = (cur ? String(cur.username).replace(/\.\d{2,3}$/, '') : this.v2SlugUser(m.name)) || ('comercio.' + String(m.id).slice(-4));
  const pass = this.genPass();
  this.v2Busy = true;
  try {
    let uid = '', user = '';
    for (let i = 0; i < 6 && !uid; i++) {
      user = (cur || i > 0) ? base + '.' + (10 + Math.floor(Math.random() * 90)) : base;
      try { uid = await window.FB.createAccess(user, pass); }
      catch (e) { if (!(e && e.code === 'auth/email-already-in-use')) throw e; }
    }
    if (!uid) throw new Error('No se pudo generar un usuario libre');
    for (const r of (this.userRoles || []).filter(x => x.role === 'merchant' && x.merchantId === m.id)) { try { await window.FB.deleteRole(r.id); } catch (e) {} }
    await window.FB.bindRole(uid, { role: 'merchant', merchantId: m.id, username: user });
    this.v2Cred = { kind: 'Comercio', name: m.name, user: user, pass: pass };
    this.showNotification('✅ Usuario y clave temporal listos para ' + m.name);
  } catch (e) { this.showNotification(this.v2AccessErr(e)); }
  this.v2Busy = false;
},
v2TickCust(alerts) {
  const list = this.myOrders || [], prev = V2.prevCust, cur = {};
  list.forEach(o => {
    cur[o.id] = { s: o.status, rid: !!o.riderId, a: !!o.atMerchantAt, h: !!o.handedAt, p: !!o.pickedAt, r: !!o.arrivedAt };
    const b = prev && prev[o.id];
    if (b) {
      if (o.status === 'confirmed' && b.s === 'pending') { v2Play('msg'); this.showNotification('✅ ¡El comercio aceptó tu pedido!'); v2Notify('✅ Pedido aceptado', 'El comercio ya está preparando tu pedido', 'c' + o.id); }
      if (o.status === 'rejected' && b.s !== 'rejected') { v2Play('arrive'); this.showNotification('❌ El comercio no pudo aceptar tu pedido'); v2Notify('❌ Pedido rechazado', 'El comercio no pudo aceptar tu pedido', 'x' + o.id); }
      if (o.riderId && !b.rid) { v2Play('msg'); this.showNotification('🛵 Tu pedido ya tiene repartidor'); v2Notify('🛵 Ya tienes repartidor', 'Pronto saldrá por tu pedido', 'rd' + o.id); }
      if (o.atMerchantAt && !b.a) { v2Play('msg'); this.showNotification('🏪 Tu repartidor llegó al comercio'); v2Notify('🏪 Tu repartidor llegó al comercio', 'Ya está por recoger tu pedido', 'a' + o.id); }
      if (o.pickedAt && !b.p) { v2Play('msg'); this.showNotification('🛵 ¡Tu pedido va en camino! Ya puedes ver al repartidor'); v2Notify('🛵 Tu pedido va en camino', 'Ya puedes ver al repartidor en el mapa', 'p' + o.id); }
      if (o.status === 'delivered' && b.s !== 'delivered') { v2Play('msg'); v2Notify('🎉 Pedido entregado', '¡Buen provecho!', 'd' + o.id); }
    }
    if ((o.status === 'confirmed' || o.status === 'on_the_way') && (!o.delCodeH || !o.codeDoc) && !V2.codeBusy[o.id]) this.v2NewCode(o, true);
    if (o.status === 'on_the_way') {
      const me = Number.isFinite(o.custLat) ? [o.custLat, o.custLng] : (this.custGps ? [this.custGps.lat, this.custGps.lng] : null);
      if (me && Number.isFinite(o.riderLat) && this.v2Picked(o) && !o.arrivedAt && !V2.seen['near' + o.id] && this.distM(o.riderLat, o.riderLng, me[0], me[1]) < 300) {
        V2.seen['near' + o.id] = 1; v2Play('pit'); this.showNotification('🛵 ¡Tu repartidor está cerca!'); v2Notify('🛵 Tu repartidor está cerca', 'Ten listo tu código de seguridad', 'n' + o.id);
      }
    }
  });
  V2.prevCust = cur;
  const arr = list.filter(o => o.status === 'on_the_way' && o.arrivedAt && !V2.muted['pit' + o.id]);
  if (arr.length) {
    v2Loop('pit', 'pit');
    const code = this.v2CodeOf(arr[0]);
    alerts.push({ key: 'pit', icon: '🛵', text: '¡Tu repartidor llegó!', sub: code ? 'Dale tu código de seguridad: ' + code : 'Sal a recibir tu pedido', mutable: true, ids: arr.map(o => 'pit' + o.id), color: 'bg-emerald-600', go: 'status' });
    this.v2NotifyOnce('arr:' + arr[0].id, '🛵 ¡Tu repartidor llegó!', code ? 'Tu código: ' + code : 'Sal a recibir tu pedido');
  } else v2Stop('pit');
}
,
// ---------- Temas de la app ----------
showThemes: false, themeCfg: { sections: {} }, themePhotos: {}, themeBusy: false,
get themeSections() { return [{ id: 'login', label: '🔐 Inicio de sesión' }, { id: 'customer', label: '🛍️ Cliente' }, { id: 'seller', label: '🏪 Comercio' }, { id: 'rider', label: '🛵 Repartidor' }, { id: 'admin', label: '👑 Administrador' }]; },
get themeList() { return Object.keys(G_THEMES).map(k => Object.assign({ id: k }, G_THEMES[k])); },
v2ThemeOf(sec) { return ((this.themeCfg && this.themeCfg.sections) || {})[sec] || 'classic'; },
v2ThemeBanner(id) { const t = G_THEMES[id]; if (!t || !t.svg) return ''; return (this.themePhotos || {})[id] || ('data:image/svg+xml;utf8,' + encodeURIComponent(t.svg)); },
v2ThemeInit() {
  try { const c = JSON.parse(localStorage.getItem('golosa_theme_cfg') || 'null'); if (c && c.sections) this.themeCfg = c; const p = JSON.parse(localStorage.getItem('golosa_theme_photos') || 'null'); if (p) this.themePhotos = p; } catch (e) {}
  const go = () => {
    window.FB.watchThemes(d => { window.dispatchEvent(new Event('golosa-data-ready')); this.themeCfg = { sections: (d && d.sections) || {} }; try { localStorage.setItem('golosa_theme_cfg', JSON.stringify(this.themeCfg)); } catch (e) {} this.v2ThemeApply(); });
    window.FB.watchThemePhotos(d => { this.themePhotos = d || {}; try { localStorage.setItem('golosa_theme_photos', JSON.stringify(this.themePhotos)); } catch (e) {} this.v2ThemeApply(); });
  };
  if (window.FB) go(); else window.addEventListener('fb-ready', go, { once: true });
  setInterval(() => this.v2ThemeApply(), 800);
  this.v2ThemeApply();
},
v2ThemeApply() {
  const sec = this.role || 'login';
  const id = (V2.themePrev && Date.now() < V2.themePrev.until) ? V2.themePrev.id : this.v2ThemeOf(sec);
  const photo = (this.themePhotos || {})[id] || '';
  const key = id + '|' + photo.length;
  if (V2.themeKey === key) return; V2.themeKey = key;
  let el = document.getElementById('gTheme');
  if (!el) { el = document.createElement('style'); el.id = 'gTheme'; document.head.appendChild(el); }
  el.textContent = gThemeCss(id, photo); document.documentElement.setAttribute('data-gtheme', id);
},
async v2ThemeSet(sec, id) {
  if (this.role !== 'admin') return;
  this.themeCfg = { sections: Object.assign({}, this.themeCfg.sections || {}, { [sec]: id }) }; this.v2ThemeApply();
  try { await window.FB.saveThemes({ sections: { [sec]: id }, updatedAt: Date.now() }); this.showNotification('🎨 Tema guardado: ' + G_THEMES[id].name); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar el tema')); }
},
v2ThemePreview(id) { V2.themePrev = { id: id, until: Date.now() + 10000 }; V2.themeKey = ''; this.v2ThemeApply(); this.showNotification('👁 Vista previa por 10 segundos'); setTimeout(() => { V2.themeKey = ''; this.v2ThemeApply(); }, 10200); },
introOld: false,
async v2ThemePhoto(id, ev) {
  const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f || this.role !== 'admin') return;
  const sp = id === 'splash', W = sp ? 720 : 900, H = sp ? 1560 : 340, lim = sp ? 230000 : 130000, nm = sp ? 'la pantalla de carga' : '«' + G_THEMES[id].name + '»';
  this.themeBusy = true;
  try {
    const url = await window.gxPhoto.upload(f);
    const others = Object.keys(this.themePhotos || {}).filter(k2 => k2 !== id && typeof this.themePhotos[k2] === 'string' && this.themePhotos[k2].indexOf('data:') === 0).reduce((s, k2) => s + this.themePhotos[k2].length, 0);
    if (url.length + others > 900000) { this.showNotification('Demasiadas fotos guardadas. Quita alguna primero'); this.themeBusy = false; return; }
    await window.FB.saveThemePhotos({ [id]: url, updatedAt: Date.now() });
    this.themePhotos = Object.assign({}, this.themePhotos, { [id]: url }); try { localStorage.setItem('golosa_theme_photos', JSON.stringify(this.themePhotos)); } catch (e) {}
    this.v2ThemeApply(); this.showNotification('📷 Foto guardada para ' + nm);
  } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo guardar la foto')); }
  this.themeBusy = false;
},
async v2ThemePhotoRemove(id) {
  if (this.role !== 'admin') return;
  try { await window.FB.saveThemePhotos({ [id]: '', updatedAt: Date.now() }); this.themePhotos = Object.assign({}, this.themePhotos, { [id]: '' }); try { localStorage.setItem('golosa_theme_photos', JSON.stringify(this.themePhotos)); } catch (e) {} this.v2ThemeApply(); this.showNotification('Foto quitada'); }
  catch (e) { this.showNotification(this.fbErr(e, 'No se pudo quitar la foto')); }
},
// ---------------- GOLOSA LOGÍSTICA: flujo de carga ----------------
freightSetDefaults() {
  const m = this.sellerMerchantRec || {};
  this.freightForm.department = this.freightForm.department || m.department || '';
  this.freightForm.municipality = this.freightForm.municipality || m.municipality || '';
  this.freightForm.zone = this.freightForm.zone || m.zone || '';
},
async freightPublish() {
  if (this.freightBusy) return;
  const f = this.freightForm, m = this.sellerMerchantRec || {};
  const audience = String(f.audience || 'local');
  const recipientUid = String(f.recipientUid || '').trim();
  if (!String(f.title || '').trim() || !String(f.origin || '').trim() || !String(f.destination || '').trim()) {
    this.showNotification('Completá el título, origen y destino'); return;
  }
  if (!String(f.department || '').trim() || !String(f.municipality || '').trim() || !String(f.zone || '').trim()) {
    this.showNotification('Completá departamento, municipio y zona'); return;
  }
  if (recipientUid && recipientUid === this.freightUid) {
    this.showNotification('El destinatario no puede ser la misma cuenta remitente'); return;
  }
  this.freightBusy = true;
  try {
    await window.FB.ensureAnon();
    const data = {
      title:String(f.title).trim(), origin:String(f.origin).trim(), destination:String(f.destination).trim(),
      cargo:String(f.cargo || '').trim(), weight:Number(f.weight) || 0, date:String(f.date || ''),
      vehicle:String(f.vehicle || ''), notes:String(f.notes || '').trim(), audience,
      department:String(f.department).trim(), municipality:String(f.municipality).trim(), zone:String(f.zone).trim(),
      ownerUid:window.FB.uid(), ownerMerchantId:m.id || '', ownerMerchantName:m.name || this.sellerName || '',
      recipientUid, status:'open', createdAt:Date.now(), updatedAt:Date.now()
    };
    await window.FB.freightPublish(data);
    this.freightForm = { title:'', origin:'', destination:'', cargo:'', weight:'', date:'', vehicle:'', notes:'', audience:'local', department:data.department, municipality:data.municipality, zone:data.zone, recipientUid:'' };
    this.freightView = 'requests';
    await this.freightLoad();
    this.showNotification('Solicitud de carga publicada');
  } catch (e) {
    console.error('freightPublish', e);
    this.showNotification(this.fbErr(e, 'No se pudo publicar. Verificá los permisos y el alcance permitido'));
  } finally { this.freightBusy = false; }
},
async freightLoad() {
  try {
    await window.FB.ensureAnon();
    const d = await window.FB.freightLoad();
    this.freightRequests = d.requests || [];
    this.freightOffers = d.offers || [];
    this.freightContracts = d.contracts || [];
    this.freightSetDefaults();
  } catch (e) {
    console.error('freightLoad', e);
    this.showNotification(this.fbErr(e, 'No se pudo cargar logística'));
  }
},
freightOfferFor(r) {
  this.freightDialog = { request:r, counter:false };
  this.freightOfferPrice = '';
  this.freightOfferNotes = '';
},
freightCounterOffer(o) {
  this.freightDialog = { offer:o, counter:true };
  this.freightOfferPrice = String(o.price || '');
  this.freightOfferNotes = '';
},
async freightSendOffer() {
  const d = this.freightDialog, price = Number(this.freightOfferPrice);
  if (!d || !Number.isFinite(price) || price <= 0) { this.showNotification('Ingresá una tarifa válida'); return; }
  if (d.counter) {
    this.showNotification('La contraoferta todavía requiere habilitar el permiso correspondiente en Firestore Rules. No se envió.');
    return;
  }
  const r = d.request, m = this.sellerMerchantRec || {};
  try {
    await window.FB.ensureAnon();
    await window.FB.freightOffer({
      requestId:r.id, requestTitle:r.title || 'Servicio de transporte',
      ownerUid:r.ownerUid, ownerMerchantId:r.ownerMerchantId || '',
      carrierUid:window.FB.uid(), carrierMerchantId:m.id || '',
      carrierName:m.name || this.sellerName || '',
      price, notes:String(this.freightOfferNotes || '').trim(),
      status:'pending', createdAt:Date.now()
    });
    this.freightDialog = null;
    await this.freightLoad();
    this.freightView = 'offers';
    this.showNotification('Oferta enviada al remitente');
  } catch (e) {
    console.error('freightSendOffer', e);
    this.showNotification(this.fbErr(e, 'No se pudo enviar la oferta'));
  }
},
async freightAcceptOffer(o) {
  if (!o || (this.role !== 'admin' && o.ownerUid !== this.freightUid)) return;
  if (!window.confirm('¿Aceptar esta tarifa y crear el contrato de transporte?')) return;
  try {
    await window.FB.ensureAnon();
    await window.FB.freightAccept(o);
    await this.freightLoad();
    this.freightView = 'contracts';
    this.showNotification('Contrato creado. El destinatario también tendrá acceso si fue registrado en la solicitud.');
  } catch (e) {
    console.error('freightAcceptOffer', e);
    this.showNotification(this.fbErr(e, 'No se pudo aceptar. Actualizá la lista e intentá de nuevo'));
  }
},
async freightShareGps(c) {
  if (!c || c.status !== 'active' || (this.role !== 'admin' && c.carrierUid !== this.freightUid)) return;
  if (!navigator.geolocation) { this.showNotification('Este dispositivo no tiene GPS'); return; }
  navigator.geolocation.getCurrentPosition(async p => {
    try {
      await window.FB.freightGps(c.id, { lat:p.coords.latitude, lng:p.coords.longitude, at:Date.now() });
      await this.freightLoad();
      this.showNotification('Ubicación compartida con los participantes del contrato');
    } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo compartir la ubicación')); }
  }, e => this.showNotification(e.code === 1 ? 'Permití el acceso a la ubicación' : 'No se pudo obtener la ubicación GPS'),
  { enableHighAccuracy:true, timeout:15000, maximumAge:5000 });
},
async freightFinish(c) {
  if (!c || c.status !== 'active' || (this.role !== 'admin' && c.ownerUid !== this.freightUid && c.carrierUid !== this.freightUid)) return;
  if (!window.confirm('¿Confirmás que la carga fue entregada? Se cerrará el seguimiento GPS.')) return;
  try {
    await window.FB.freightFinish(c.id);
    await this.freightLoad();
    this.showNotification('Entrega completada y seguimiento cerrado');
  } catch (e) { this.showNotification(this.fbErr(e, 'No se pudo cerrar el contrato')); }
}
}
}

function gExport(){
 var K='gExportDraft',d={};try{d=JSON.parse(localStorage.getItem(K))||{}}catch(e){}
 var F=[['num','Número de referencia'],['date','Fecha','date'],['exp','Exportador: nombre, RTN, dirección','area'],['imp','Comprador: nombre, ID fiscal, dirección, país','area'],['inco','Incoterm y lugar (ej. FOB Puerto Cortés)'],['cur','Moneda (USD, HNL)'],['pay','Forma de pago'],['ship','Transporte, puerto de salida y destino'],['items','Un producto por línea: descripción ; código SAC ; cantidad ; unidad ; precio ; kg netos ; kg brutos ; bultos','area'],['refs','Certificados obtenidos: nombre, número, fecha','area']];
 var o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#fff;color:#0f172a;overflow:auto;padding:16px';
 o.innerHTML='<h2 style="font-weight:800;font-size:18px">Documentos de exportación</h2><p style="font-size:12px">Borradores para tu trámite. No sustituyen la factura fiscal con CAI ni los certificados oficiales.</p>'+F.map(function(f){var a='data-k="'+f[0]+'" style="display:block;width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-size:16px"';return '<label style="display:block;font-size:12px;margin-top:10px">'+f[1]+(f[2]=='area'?'<textarea rows="3" '+a+'></textarea>':'<input type="'+(f[2]||'text')+'" '+a+'>')+'</label>'}).join('')+['Factura comercial','Lista de empaque','Lista de trámites','Cerrar'].map(function(t,n){return '<button type="button" data-n="'+n+'" style="width:100%;margin-top:10px;padding:12px;border-radius:12px;font-weight:700;background:'+(n<3?'#0b2a7a;color:#fff':'#e2e8f0')+'">'+t+'</button>'}).join('');
 document.body.appendChild(o);
 o.querySelectorAll('[data-k]').forEach(function(e){e.value=d[e.dataset.k]||'';e.oninput=function(){d[e.dataset.k]=e.value;try{localStorage.setItem(K,JSON.stringify(d))}catch(x){}}});
 o.querySelectorAll('[data-n]').forEach(function(b){b.onclick=function(){var n=+b.dataset.n;if(n==3)return o.remove();gExportDoc(n,d)}});
}
function gExportDoc(n,d){
 var h=function(v){return String(v||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}).replace(/\n/g,'<br>')};
 var num=function(v){return parseFloat(String(v||'').replace(/,/g,''))||0},T=[0,0,0,0];
 var rows=String(d.items||'').split('\n').filter(function(l){return l.trim()}).map(function(l){var c=l.split(';').map(function(x){return x.trim()}),q=num(c[2]),t=q*num(c[4]);T[0]+=t;T[1]+=num(c[5]);T[2]+=num(c[6]);T[3]+=num(c[7]);
  var v=n==0?[c[0],c[1],c[2],c[3],num(c[4]).toFixed(2),t.toFixed(2)]:[c[0],c[2],c[3],c[5],c[6],c[7]];return '<tr>'+v.map(function(x){return '<td>'+h(x)+'</td>'}).join('')+'</tr>'}).join('');
 if(n<2&&(!rows||!d.exp||!d.imp))return alert('Completa exportador, comprador y al menos un producto');
 var title=['Factura comercial de exportación (borrador)','Lista de empaque','Trámites de exportación desde Honduras'][n],body;
 if(n==2){body='<ul><li>☐ RTN del exportador</li><li>☐ Factura fiscal con CAI (SAR)</li><li>☐ Factura comercial y lista de empaque</li><li>☐ Declaración aduanera: DUCA-F (Centroamérica) o DUCA-D (otros países)</li><li>☐ Certificado de origen, según destino y tratado</li><li>☐ Certificado fitosanitario (vegetales) o zoosanitario (animales) de SENASA</li><li>☐ Otros permisos según producto y país de destino</li></ul><p>Confirma cada requisito con SENASA, CENTREX y tu agente aduanero.</p>'}
 else{var H=n==0?['Descripción','SAC','Cant.','Unidad','Precio','Total']:['Descripción','Cant.','Unidad','Kg netos','Kg brutos','Bultos'];
  body='<p><b>Exportador</b><br>'+h(d.exp)+'</p><p><b>Comprador</b><br>'+h(d.imp)+'</p><p>Incoterm: '+h(d.inco)+'<br>Transporte: '+h(d.ship)+'<br>Pago: '+h(d.pay)+'<br>País de origen: Honduras</p><table><tr>'+H.map(function(x){return '<th>'+x+'</th>'}).join('')+'</tr>'+rows+'</table><p><b>'+(n==0?'Total '+h(d.cur||'USD')+' '+T[0].toFixed(2):'Kg netos '+T[1]+' · Kg brutos '+T[2]+' · Bultos '+T[3])+'</b></p><p>'+h(d.refs)+'</p><br><p>______________________<br>Firma del exportador</p>'}
 var html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{font:13px sans-serif;margin:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:4px}</style><h2>'+title+'</h2><p>N.º '+h(d.num)+' · '+h(d.date)+'</p>'+body;
 var name=['factura','empaque','tramites'][n]+'.html',file=new File([html],name,{type:'text/html'});
 var save=function(){var a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.remove()};
 if(navigator.canShare&&navigator.canShare({files:[file]}))navigator.share({files:[file],title:title}).catch(function(e){if(e.name!='AbortError')save()});else save();
}

(function () {
  var el = document.getElementById('net-banner'), timer;
  function show(text, color, ms) {
    clearTimeout(timer); el.textContent = text; el.style.background = color; el.hidden = false;
    if (ms) timer = setTimeout(function () { el.hidden = true; }, ms);
  }
  function offline() { show('📡 Sin conexión. Los datos pueden estar desactualizados.', '#b91c1c'); }
  window.addEventListener('offline', offline);
  window.addEventListener('online', function () { show('✅ Conexión restaurada', '#15803d', 3000); });
  window.addEventListener('unhandledrejection', function (e) {
    if (e.reason && e.reason.code === 'golosa/offline') { e.preventDefault(); show('📡 Sin conexión. No se guardó el cambio.', '#b91c1c', 5000); }
  });
  if (!navigator.onLine) offline();
  setTimeout(function () { if (!window.FB && navigator.onLine) show('No pudimos conectar. Revisa tu señal y recarga la página.', '#b45309'); }, 15000);
  window.addEventListener('fb-ready', function () { if (navigator.onLine) el.hidden = true; });
})();

/* El botón "atrás" del celular cierra ventanas o retrocede una pantalla */
(function () {
  var saliendo = 0;
  function armar() {
    if (Date.now() < saliendo) return;
    if (!history.state || !history.state.golosa) history.pushState({ golosa: 1 }, '');
  }
  function retroceder(a) {
    // 1) Ventanas abiertas (la de más arriba primero)
    if (a.payView) { a.payView = null; return true; }
    var ventanas = ['showThemes', 'showSettings', 'showTrack', 'showSearchModal', 'showSellModal',
      'showQuickSaleModal', 'showDishModal', 'showIngredientModal', 'showProof', 'showBuild',
      'showItem', 'showCheckout', 'showMyOrders', 'showAddressModal', 'showOffers', 'showShare', 'showThanks'];
    for (var i = 0; i < ventanas.length; i++) {
      var v = ventanas[i];
      if (!a[v] || (v === 'showTrack' && a.trackInline)) continue;
      if (v === 'showTrack') a.closeTrack(); else a[v] = false;
      return true;
    }
    var forms = ['chatBox', 'escrowForm', 'quoteForm'];
    for (var j = 0; j < forms.length; j++) {
      if (a[forms[j]] && a[forms[j]].open) { a[forms[j]].open = false; return true; }
    }
    if (a.freightDialog) { a.freightDialog = null; return true; }
    // 2) Pantallas
    if (!a.role) {
      if (a.authView !== 'home') { a.authView = 'home'; return true; }
    } else if (a.role === 'customer') {
      if (a.custTab !== 'menu') { a.custTab = 'menu'; return true; }
      if (a.customerView === 'catalog') { a.customerBackToStores(); return true; }
      if (a.customerView === 'stores') { a.customerBackToCategories(); return true; }
    } else if (a.role === 'seller') {
      if (a.activeTab !== 'orders') { a.activeTab = 'orders'; return true; }
    } else if (a.role === 'admin') {
      if (a.activeTab !== 'home') { a.activeTab = 'home'; return true; }
    } else if (a.role === 'rider') {
      if (a.riderTab !== 'home') { a.riderTab = 'home'; return true; }
    }
    return false;
  }
  window.addEventListener('popstate', function () {
    if (!window.Alpine) return;
    var a = window.Alpine.$data(document.getElementById('main') || document.body);
    if (retroceder(a)) { armar(); return; }
    // Pantalla principal: avisar y salir solo si se presiona otra vez
    saliendo = Date.now() + 2000;
    a.showNotification('Presiona atrás otra vez para salir');
    setTimeout(armar, 2100);
  });
  document.addEventListener('click', armar, true);
  window.addEventListener('load', armar);
})();

function gxApp() { return appData(); }
window.gxLog = function (level, message, details) {
  var levels = { error: console.error, warn: console.warn, info: console.info, debug: console.debug };
  if (level === 'debug' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  (levels[level] || console.info).call(console, '[Golosa]', message, details || '');
};
window.addEventListener('load', function () {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(function (e) { gxLog('warn', 'No se pudo registrar el service worker', e); });
});
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault(); window.deferredPrompt = event;
  var button = document.getElementById('gx-install'); if (button) button.hidden = false;
});
window.gxInstallPWA = async function () {
  var promptEvent = window.deferredPrompt; if (!promptEvent) return false;
  promptEvent.prompt(); var result = await promptEvent.userChoice; window.deferredPrompt = null;
  var button = document.getElementById('gx-install'); if (button) button.hidden = true;
  return result && result.outcome === 'accepted';
};
window.gxIsPWA = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
window.gxAskNotifications = function () {
  if (!('Notification' in window)) return Promise.reject(new Error('Notificaciones no disponibles'));
  return Notification.requestPermission();
};
window.gxSubscribePush = async function () {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Notificaciones push no disponibles');
  var permission = await window.gxAskNotifications(); if (permission !== 'granted') throw new Error('Permiso de notificaciones denegado');
  var registration = await navigator.serviceWorker.ready;
  var key = window.GOLOSA_CONFIG.vapidPublicKey; if (!key) throw new Error('Falta configurar la clave VAPID');
  var bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); });
  var subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await window.FB.savePushSubscription(subscription.toJSON()); return subscription;
};
function labelEmojiIcons(root) {
  var selector = "button, a, i, span, [role='img']";
  var icons = Array.from(root.querySelectorAll(selector));
  if (root.matches && root.matches(selector)) icons.unshift(root);
  icons.forEach(function (icon) {
    if (icon.hasAttribute("aria-label") || icon.hasAttribute("aria-labelledby")) return;
    var text = (icon.textContent || "").trim();
    if (text && /^[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]+$/u.test(text)) icon.setAttribute("aria-label", text);
  });
}
labelEmojiIcons(document);
new MutationObserver(function (records) {
  records.forEach(function (record) {
    record.addedNodes.forEach(function (node) {
      if (node.nodeType === 1) labelEmojiIcons(node);
      else if (node.nodeType === 3 && node.parentElement) labelEmojiIcons(node.parentElement);
    });
  });
}).observe(document.getElementById("main"), { childList: true, characterData: true, subtree: true });

