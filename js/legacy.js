/* Ciudades y zonas (editable) */
window.GOLOSA_CITIES = {
  tgu: { name: 'Tegucigalpa', department: 'Francisco Morazán', municipality: 'Distrito Central', zones: ['Comayagüela','Centro','Miraflores','Kennedy','Bulevar Morazán'] },
  sps: { name: 'San Pedro Sula', department: 'Cortés', municipality: 'San Pedro Sula', zones: ['Centro','Guamilito','Río de Piedras','Colonia Trejo','Jardines del Valle','Los Andes','Satélite','Chamelecón','Rivera Hernández'] }
};
/* Comercios antiguos sin municipio cuentan como Tegucigalpa. Otros municipios: cadena vacía. */
window.golosaCityOf = function (m) {
  var v = String((m && m.municipality) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (!v || v === 'distrito central' || v === 'tegucigalpa' || v === 'comayaguela') return 'tgu';
  return v === 'san pedro sula' ? 'sps' : '';
};

(function(){
var S=function(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');};
var D={food:'Vendo comida y bebida',shop:'Vendo productos en mi tienda',tech:'Vendo o reparo tecnología',trade:'Ofrezco mi oficio y mis servicios',pro:'Atiendo como profesional',property:'Alquilo o vendo propiedades',vehicle:'Vendo vehículos o repuestos',event:'Ofrezco servicios para eventos',rental:'Renta de equipos y espacios',farm:'Vendo lo que cultivo o produzco',wholesale:'Vendo en cantidad a comercios',transport:'Ofrezco transporte y fletes',rider:'Quiero entregar pedidos',export:'Muevo producto dentro y fuera del país'};
var R=[
['reparto','🛵','Reparto y transporte',[['🛵','Repartidor','rider','rider'],['🚛','Transportista de carga','transport','transportista','Ofrezco camiones, fletes y transporte nacional'],['📦','Mudanzas y fletes','transport'],['🏍️','Mototaxi y taxi','transport'],['✉️','Mensajería y encomiendas','rider']]],
['comida','🍽️','Comida y bebida',[['🍽️','Comercio o restaurante','food','restaurante','Vendo comida o productos a clientes'],['👩‍🍳','Cocina casera','food','cocina','Cocino desde mi casa'],['🍗','Comida rápida y pollo frito','food'],['🫓','Pupusería y baleadas','food'],['🥖','Panadería','food'],['🌽','Tortillería','food'],['🎂','Pastelería y repostería','food'],['☕','Cafetería','food'],['🥤','Jugos y licuados','food'],['🍦','Heladería y paletas','food'],['🥩','Carnicería','food'],['🐟','Pescadería y mariscos','food'],['🍎','Verdulería y frutas','food'],['🍱','Catering y banquetes','food'],['🚚','Food truck y comida en la calle','food']]],
['campo','🌾','Campo y mayoreo',[['🌾','Finca o productor','farm','finca','Vendo lo que cultivo o produzco'],['🏭','Mayorista o proveedor','wholesale','mayorista','Vendo en cantidad a comercios'],['🚢','Importador o exportador','export','exportador','Muevo producto dentro y fuera del país'],['🐄','Ganadería y lácteos','farm'],['🥚','Avícola y huevos','farm'],['🍯','Apicultura y miel','farm'],['🫘','Café y cacao','farm'],['🌱','Vivero y plantas','shop'],['🧪','Insumos agrícolas','wholesale']]],
['tecnologia','📱','Tecnología',[['📱','Venta de celulares','tech'],['🔧','Reparación de celulares','trade'],['💻','Computadoras y laptops','tech'],['🎧','Accesorios y electrónica','tech'],['📷','Cámaras de seguridad e internet','tech'],['🎮','Videojuegos y consolas','tech'],['🖨️','Diseño gráfico e impresiones','tech']]],
['tiendas','🏪','Tiendas y hogar',[['🏪','Pulpería y abarrotería','shop'],['👕','Ropa y calzado','shop'],['👜','Boutique y accesorios','shop'],['🔩','Ferretería','shop'],['💊','Farmacia','shop'],['🛋️','Muebles y colchones','shop'],['🔌','Electrodomésticos','shop'],['📚','Papelería y librería','shop'],['🧸','Juguetería','shop'],['🐶','Mascotas y veterinaria','shop'],['💐','Floristería','shop'],['💄','Belleza y cosméticos','shop'],['🧴','Artículos de limpieza','shop'],['🏺','Artesanías','shop'],['♻️','Bazar y segunda mano','shop']]],
['inmuebles','🏠','Inmuebles y vehículos',[['🏠','Alquiler de casas','property'],['🏢','Alquiler de apartamentos y cuartos','property'],['🏡','Venta de casas y terrenos','property'],['🤝','Bienes raíces y corredor','property'],['🚗','Venta de carros','vehicle'],['🏍️','Venta de motos','vehicle'],['🛞','Repuestos y llantas','vehicle'],['🔧','Taller mecánico','trade'],['🧽','Lavado de vehículos','trade']]],
['oficios','🔧','Oficios y servicios',[['🚰','Plomero','trade'],['💡','Electricista','trade'],['🧱','Albañil y construcción','trade'],['🪚','Carpintero','trade'],['🎨','Pintor','trade'],['🔥','Soldador','trade'],['🔑','Cerrajero','trade'],['🌳','Jardinero','trade'],['❄️','Técnico de aire acondicionado','trade'],['🧰','Técnico de electrodomésticos','trade'],['🧹','Limpieza del hogar','trade'],['👔','Lavandería y planchado','trade'],['🧵','Costurera y sastre','trade'],['💈','Barbero','trade'],['💇','Estilista y salón de belleza','trade'],['💅','Uñas y maquillaje','trade'],['👶','Niñera y cuidado infantil','trade'],['👵','Cuidado de adultos mayores','trade'],['🐜','Fumigación','trade'],['💻','Técnico en computadoras y soporte','trade'],['📡','Instalación de antenas y cámaras','trade'],['☀️','Técnico en paneles solares','trade']]],
['profesionales','💼','Profesionales',[['⚖️','Abogado','pro'],['🧮','Contador','pro'],['🩺','Doctor y clínica','pro'],['💉','Enfermera a domicilio','pro'],['🧠','Psicólogo','pro'],['🦷','Dentista','pro'],['🎓','Profesor particular','pro'],['📐','Arquitecto e ingeniero','pro'],['🛡️','Agente de seguros','pro'],['🌐','Traductor','pro']]],
['eventos','🎉','Eventos y entretenimiento',[['🎧','DJ y sonido','event'],['📸','Fotografía y video','event'],['🏛️','Salón de eventos','event'],['🪑','Renta de sillas, mesas y toldos','rental'],['🎈','Decoración y piñatas','event'],['🤡','Animación infantil','event'],['🎺','Música en vivo y mariachi','event'],['🛠️','Renta de equipos y herramientas','rental'],['⚽','Renta de canchas','rental']]],
['otros','✨','Otros',[['✨','Otro (escribe cuál)','trade','otro','No está en la lista, lo escribo yo']]]
];
window.GOLOSA_TREE=R.map(function(g){return {id:g[0],icon:g[1],label:g[2],items:g[3].map(function(i){return {id:i[3]||S(i[1]),icon:i[0],label:i[1],kind:i[2],grp:g[0],desc:i[4]||D[i[2]]};})};});
var P=function(l){return {k:'fotos',l:l,t:'photos'};};
/* Secciones del vendedor según su giro (editable): ic, nom, item, cats, ej, desc, comps, attrs */
var B=function(ic,nom,item,cats,ej,desc,attrs,comps){return {ic:ic,nom:nom,item:item,cats:cats.split('|'),ej:ej,desc:desc,comps:!!comps,attrs:(attrs||[]).map(function(a){return {k:a[0],l:a[1]};})};};
window.GOLOSA_BIZ={
food:B('🍽️','restaurante','plato',"Platos|Bebidas|Extras|Postres",'Baleada especial','Ingredientes y porción',[],true),
shop:B('🏪','tienda','producto',"Productos|Ofertas|Novedades",'Camisa de algodón','Detalles del producto',[['marca','Marca'],['medida','Talla, medida o presentación']]),
tech:B('📱','negocio de tecnología','equipo o servicio',"Celulares|Accesorios|Computadoras|Reparaciones|Repuestos",'Samsung A15 128 GB','Estado, color y qué incluye',[['modelo','Marca y modelo'],['estado','Nuevo o usado'],['garantia','Garantía']]),
transport:B('🚚','servicio de transporte','tarifa',"Carrera en colonia|Viaje a otra ciudad|Flete o carga|Mi vehículo",'Centro → Kennedy','Horario y condiciones del viaje',[['colonias','Colonias o rutas que cubres'],['vehiculo','Vehículo y capacidad']]),
trade:B('🔧','servicio','servicio',"Servicios|Visita o diagnóstico|Trabajos hechos",'Instalación de lavamanos','Qué incluye el trabajo',[['zonas','Colonias que cubres'],['cobro','Cobro por hora, visita o trabajo']]),
pro:B('💼','consultorio u oficina','servicio',"Consultas|Trámites|Paquetes",'Consulta general','Qué incluye la atención',[['modalidad','Presencial, a domicilio o virtual'],['horario','Horario']]),
property:B('🏠','inmobiliaria','propiedad',"Alquiler|Venta",'Apartamento 2 cuartos','Servicios y condiciones',[['colonia','Colonia'],['cuartos','Cuartos y baños']]),
vehicle:B('🚗','venta de vehículos','vehículo o repuesto',"Carros|Motos|Repuestos|Llantas",'Toyota Hilux','Estado y detalles',[['modelo','Marca, modelo y año'],['estado','Nuevo o usado'],['km','Kilometraje']]),
event:B('🎉','servicio de eventos','paquete',"Paquetes|Servicios extra",'Paquete cumpleaños','Qué incluye',[['zonas','Zonas donde trabajas'],['duracion','Duración o capacidad']],true),
rental:B('🪑','negocio de renta','artículo de renta',"Por hora|Por día|Por evento",'50 sillas plásticas','Condiciones de la renta',[['deposito','Depósito de garantía'],['entrega','¿Entregas y recoges?']],true),
farm:B('🌾','finca','producto',"Productos",'Saco de maíz','Calidad y presentación'),
wholesale:B('🏭','empresa mayorista','producto',"Productos",'Caja de aceite','Presentación y marca'),
export:B('🚢','empresa exportadora','producto',"Productos",'Café oro','Calidad y destino')
};
/* Secciones propias de cada oficio: icono, nombre, qué agrega, secciones, ejemplo, detalle, campos, complementos */
(function(){var X=window.GOLOSA_BIZ,P=[['presentacion','Peso o presentación']];
function a(id,ic,nom,item,cats,ej,desc,attrs,comps){X[id]=B(ic,nom,item,cats,ej,desc,attrs,comps);}
a('carniceria','🥩','carnicería','corte o producto','Res|Cerdo|Pollo|Embutidos|Otros cortes','Costilla de res (libra)','Tipo de corte y calidad',P);
a('pescaderia-y-mariscos','🐟','pescadería','producto','Pescados|Mariscos|Preparados','Tilapia (libra)','Fresco o congelado',P);
a('verduleria-y-frutas','🍎','verdulería','producto','Verduras|Frutas|Canastas','Tomate (libra)','Calidad y origen',P);
a('panaderia','🥖','panadería','producto','Pan dulce|Pan salado|Por encargo','Semita','Ingredientes y unidades',P);
a('pasteleria-y-reposteria','🎂','pastelería','producto','Pasteles|Postres|Por encargo','Pastel de chocolate','Sabor, tamaño y días de anticipación',[['porciones','Porciones']],true);
a('cafeteria','☕','cafetería','producto','Cafés|Bebidas frías|Repostería|Desayunos','Capuchino','Tamaño e ingredientes',[],true);
a('jugos-y-licuados','🥤','negocio de jugos','bebida','Jugos|Licuados|Otras bebidas','Licuado de fresa','Tamaño e ingredientes',[],true);
a('heladeria-y-paletas','🍦','heladería','producto','Helados|Paletas|Copas','Cono doble','Sabores y tamaño',[],true);
a('venta-de-celulares','📱','tienda de celulares','celular o accesorio','Celulares nuevos|Celulares usados|Accesorios','Samsung A15 128 GB','Color y qué incluye',[['modelo','Marca y modelo'],['estado','Nuevo o usado'],['garantia','Garantía']]);
a('reparacion-de-celulares','🔧','taller de celulares','reparación','Pantallas|Baterías|Software|Otras reparaciones','Cambio de pantalla Samsung A15','Qué incluye y cuánto tarda',[['modelo','Modelos que atiende'],['garantia','Garantía']]);
X.generic=B('🏷️','negocio','producto o servicio','Productos|Servicios','Nombre de lo que ofreces','Descripción',[]);
})();
window.GOLOSA_KF={
property:[{k:'op',l:'¿Alquilas o vendes?',t:'sel',o:['Alquiler','Venta','Ambas']},{k:'tipo',l:'Tipo de propiedad',t:'sel',o:['Casa','Apartamento','Cuarto','Local comercial','Terreno','Bodega']},{k:'precio',l:'Precio (L.) al mes o total',t:'num'},{k:'cuartos',l:'Cuartos',t:'num'},{k:'banos',l:'Baños',t:'num'},{k:'parqueos',l:'Parqueos',t:'num'},{k:'area',l:'Área en m²',t:'num'},{k:'dir',l:'Colonia y dirección exacta de la propiedad',t:'text'},{k:'serv',l:'Servicios incluidos (agua, luz, internet...)',t:'area'},{k:'amue',l:'¿Amueblada?',t:'sel',o:['Sí','No','Parcial']},P('Fotos de la propiedad (hasta 6)')],
vehicle:[{k:'tipo',l:'Qué ofreces',t:'sel',o:['Carro','Moto','Pickup','Camión','Repuestos','Llantas']},{k:'modelo',l:'Marca y modelo',t:'text'},{k:'anio',l:'Año',t:'num'},{k:'precio',l:'Precio (L.)',t:'num'},{k:'estado',l:'Estado',t:'sel',o:['Nuevo','Usado']},{k:'km',l:'Kilometraje',t:'num'},P('Fotos (hasta 6)')],
tech:[{k:'modo',l:'Qué haces',t:'sel',o:['Vendo nuevo','Vendo usado','Reparo','Todo']},{k:'marcas',l:'Marcas que manejas',t:'text'},{k:'garantia',l:'Garantía',t:'sel',o:['Sin garantía','1 mes','3 meses','6 meses','1 año']},{k:'dom',l:'Entrega a domicilio',t:'sel',o:['Sí','No','Solo en mi zona']},P('Fotos de tu mercadería (hasta 6)')],
food:[{k:'tipo',l:'Tipo de comida',t:'text'},{k:'horario',l:'Horario de atención',t:'text'},{k:'encargo',l:'¿Aceptas pedidos por encargo?',t:'sel',o:['Sí','No']},{k:'prep',l:'Tiempo promedio de preparación (min)',t:'num'},{k:'entrega',l:'Entrega',t:'sel',o:['Repartidores Golosa','Mi propio reparto','Solo retiran']},P('Fotos de tus platos (hasta 6)')],
shop:[{k:'prod',l:'Qué productos vendes',t:'text'},{k:'horario',l:'Horario',t:'text'},{k:'entrega',l:'Entrega',t:'sel',o:['Repartidores Golosa','Mi propio reparto','Solo retiran']},P('Fotos de tus productos (hasta 6)')],
trade:[{k:'esp',l:'Tu oficio y especialidades',t:'text'},{k:'anios',l:'Años de experiencia',t:'num'},{k:'cobro',l:'Cómo cobras',t:'sel',o:['Por hora','Por trabajo','Por visita','Por día']},{k:'tarifa',l:'Tarifa desde (L.)',t:'num'},{k:'zonas',l:'Zonas que cubres',t:'text'},{k:'herr',l:'¿Tienes herramientas propias?',t:'sel',o:['Sí','No']},{k:'horario',l:'Horario o disponibilidad',t:'text'},P('Fotos de trabajos hechos (hasta 6)')],
pro:[{k:'esp',l:'Profesión y especialidad',t:'text'},{k:'lic',l:'Colegiación o número de licencia',t:'text'},{k:'modal',l:'Modalidad',t:'sel',o:['Presencial','A domicilio','Virtual','Todas']},{k:'tarifa',l:'Tarifa por consulta (L.)',t:'num'},{k:'horario',l:'Horario',t:'text'}],
event:[{k:'cap',l:'Capacidad o personas (si aplica)',t:'num'},{k:'precio',l:'Precio desde (L.)',t:'num'},{k:'zonas',l:'Zonas donde trabajas',t:'text'},{k:'incl',l:'Qué incluye tu servicio',t:'area'},P('Fotos de eventos (hasta 6)')],
rental:[{k:'item',l:'Qué rentas',t:'text'},{k:'cobro',l:'Cobras',t:'sel',o:['Por hora','Por día','Por evento']},{k:'precio',l:'Precio desde (L.)',t:'num'},{k:'dep',l:'Depósito de garantía (L.)',t:'num'},{k:'ent',l:'¿Entregas y recoges?',t:'sel',o:['Sí','No']},P('Fotos (hasta 6)')],
transport:[{k:'tipo',l:'Tipo de transporte',t:'sel',o:['Camión','Cabezal','Pickup','Furgón','Moto de carga','Taxi o mototaxi']},{k:'cap',l:'Capacidad (toneladas)',t:'num'},{k:'rutas',l:'Rutas que cubres',t:'text'},{k:'placa',l:'Placa',t:'text'},{k:'seguro',l:'¿Tiene seguro?',t:'sel',o:['Sí','No']},{k:'cobro',l:'Cómo cobras',t:'sel',o:['Por viaje','Por km','Por día']}]
};
})();

/* Visibilidad por rol_base y rubros. La matriz vive en Firestore: config/visibility */
window.GV_MODS={repartidores_disponibles:'Repartidores',mayoristas_alimentos:'Mayoristas de alimentos',mayoristas_verduras:'Mayoristas de verduras',finqueros_locales:'Finqueros locales',mayoristas_carnes:'Carnes y mariscos',insumos_panaderia:'Insumos de panadería',proveedores_maseca_harina:'Maseca y harina',mayoristas_abarrotes:'Mayoristas de abarrotes',insumos_agricolas:'Insumos agrícolas y veterinarios',mayoristas_pantallas_refacciones:'Pantallas y refacciones',mayoristas_tecnologia:'Mayoristas de tecnología',insumos_impresion:'Insumos de impresión',mayoristas_ropa:'Mayoristas de ropa, telas y accesorios',materiales_construccion:'Materiales de construcción',mayoristas_hogar:'Muebles y electrodomésticos',repuestos_electro:'Repuestos de aires y electrodomésticos',repuestos_vehiculos:'Repuestos, llantas y lubricantes',insumos_barberia:'Insumos de barbería',insumos_belleza:'Insumos de belleza',insumos_limpieza:'Insumos de limpieza',insumos_medicos:'Insumos médicos y farmacia',insumos_oficina:'Papelería y juguetes',insumos_mascotas:'Insumos para mascotas',insumos_eventos:'Insumos para eventos',camioneros_disponibles:'Camioneros',pedidos_cargas_disponibles:'Pedidos de carga'};
window.GV_SUPPLY=Object.keys(window.GV_MODS).filter(function(k){return !['repartidores_disponibles','camioneros_disponibles','pedidos_cargas_disponibles'].includes(k);});
/* rubro: [nombre, módulos, oficios de GOLOSA_TREE] */
var GV_R={
restaurante:['Restaurante y cocina',['mayoristas_alimentos'],'restaurante cocina comida-rapida-y-pollo-frito pupuseria-y-baleadas cafeteria jugos-y-licuados heladeria-y-paletas catering-y-banquetes food-truck-y-comida-en-la-calle'],
panaderia:['Panadería y pastelería',['insumos_panaderia','proveedores_maseca_harina'],'panaderia pasteleria-y-reposteria'],
tortilleria:['Tortillería',['proveedores_maseca_harina'],'tortilleria'],
carnes:['Carnes y mariscos',['mayoristas_carnes','finqueros_locales'],'carniceria pescaderia-y-mariscos'],
verdulero:['Verdulero',['mayoristas_verduras','finqueros_locales'],'verduleria-y-frutas'],
abarrotes:['Pulpería',['mayoristas_abarrotes','mayoristas_alimentos'],'pulperia-y-abarroteria'],
agro:['Campo y jardín',['insumos_agricolas'],'finca ganaderia-y-lacteos avicola-y-huevos apicultura-y-miel cafe-y-cacao vivero-y-plantas insumos-agricolas jardinero'],
celulares:['Celulares',['mayoristas_pantallas_refacciones'],'venta-de-celulares reparacion-de-celulares'],
tecnologia:['Tecnología y cámaras',['mayoristas_tecnologia'],'computadoras-y-laptops tecnico-en-computadoras-y-soporte accesorios-y-electronica videojuegos-y-consolas camaras-de-seguridad-e-internet instalacion-de-antenas-y-camaras'],
impresion:['Diseño e impresiones',['insumos_impresion'],'diseno-grafico-e-impresiones'],
ropa:['Ropa y accesorios',['mayoristas_ropa'],'ropa-y-calzado boutique-y-accesorios costurera-y-sastre bazar-y-segunda-mano'],
construccion:['Construcción y ferretería',['materiales_construccion'],'ferreteria plomero electricista tecnico-en-paneles-solares albanil-y-construccion carpintero pintor soldador cerrajero arquitecto-e-ingeniero alquiler-de-casas alquiler-de-apartamentos-y-cuartos venta-de-casas-y-terrenos bienes-raices-y-corredor renta-de-equipos-y-herramientas'],
hogar:['Muebles y electrodomésticos',['mayoristas_hogar'],'muebles-y-colchones electrodomesticos'],
electro:['Técnicos de aire y electrodomésticos',['repuestos_electro'],'tecnico-de-aire-acondicionado tecnico-de-electrodomesticos'],
vehiculos:['Vehículos y taller',['repuestos_vehiculos'],'venta-de-carros venta-de-motos repuestos-y-llantas taller-mecanico'],
barberia:['Barbería',['insumos_barberia'],'barbero'],
belleza:['Belleza',['insumos_belleza'],'belleza-y-cosmeticos estilista-y-salon-de-belleza unas-y-maquillaje'],
limpieza:['Limpieza y lavandería',['insumos_limpieza'],'articulos-de-limpieza limpieza-del-hogar lavanderia-y-planchado fumigacion lavado-de-vehiculos'],
salud:['Salud',['insumos_medicos'],'farmacia doctor-y-clinica enfermera-a-domicilio dentista'],
oficina:['Papelería y oficina',['insumos_oficina'],'papeleria-y-libreria jugueteria abogado contador psicologo profesor-particular agente-de-seguros traductor'],
mascotas:['Mascotas',['insumos_mascotas','insumos_medicos'],'mascotas-y-veterinaria'],
floristeria:['Floristería',['finqueros_locales'],'floristeria'],
eventos:['Eventos',['insumos_eventos'],'dj-y-sonido fotografia-y-video salon-de-eventos renta-de-sillas-mesas-y-toldos decoracion-y-pinatas animacion-infantil musica-en-vivo-y-mariachi renta-de-canchas'],
transporte:['Transporte y reparto',['repuestos_vehiculos'],'transportista mudanzas-y-fletes mototaxi-y-taxi rider mensajeria-y-encomiendas']
};
/* Sin proveedor propio: artesanías, niñera, adultos mayores, mayorista, importador y "otro" */
window.GV_RUBRO={};
Object.keys(GV_R).forEach(function(r){GV_R[r][2].split(' ').forEach(function(c){window.GV_RUBRO[c]=r;});});
/* kind del árbol -> rol_base */
window.GV_KIND_ROL={food:'vendedor',shop:'vendedor',tech:'vendedor',trade:'vendedor',pro:'vendedor',property:'vendedor',vehicle:'vendedor',event:'vendedor',rental:'vendedor',farm:'mayorista',wholesale:'mayorista',export:'mayorista',transport:'camionero',rider:'repartidor'};
window.gvRolBase=function(m){
  var t=window.GOLOSA_TREE.flatMap(function(g){return g.items;}).find(function(i){return i.id===m.category;});
  var rol=(t&&window.GV_KIND_ROL[t.kind])||'vendedor';
  if(rol==='camionero') return rol;
  return m.kind==='wholesale'?'mayorista':rol;
};
var GV_ROLES={vendedor:['Vendedor',['repartidores_disponibles']],mayorista:['Mayorista',['camioneros_disponibles']],camionero:['Camionero',['pedidos_cargas_disponibles']],repartidor:['Repartidor',[]]};
var gvRubrosDe={vendedor:Object.keys(GV_R).filter(function(r){return r!=='transporte';}),mayorista:['agro'],camionero:['transporte'],repartidor:['transporte']};
window.GV_ROWS=Object.keys(GV_ROLES).flatMap(function(rol){return [[rol,'',GV_ROLES[rol][0]+' (todos)']].concat(gvRubrosDe[rol].map(function(r){return [rol,r,GV_ROLES[rol][0]+': '+GV_R[r][0]];}));});
window.gvDefault=function(){
  var m={};
  Object.keys(GV_ROLES).forEach(function(rol){var rubros={};gvRubrosDe[rol].forEach(function(r){rubros[r]=GV_R[r][1].slice();});m[rol]={base:GV_ROLES[rol][1].slice(),rubros:rubros};});
  return {enabled:false,visibilityMatrix:m,adminOverrides:{},supplierModules:{}};
};
/* Lo guardado en config/visibility manda; solo se completan roles y rubros que aún no existen */
window.gvMerge=function(d){
  var out=Object.assign(window.gvDefault(),d),saved=d.visibilityMatrix||{},def=window.gvDefault().visibilityMatrix,added=false;
  out.visibilityMatrix=Object.assign({},saved);
  Object.keys(def).forEach(function(rol){
    var s=saved[rol]||{},rubros=Object.assign({},s.rubros);
    if(!saved[rol]) added=true;
    Object.keys(def[rol].rubros).forEach(function(r){if(!rubros[r]){rubros[r]=def[rol].rubros[r];added=true;}});
    out.visibilityMatrix[rol]={base:s.base||def[rol].base,rubros:rubros};
  });
  return {cfg:out,added:added};
};
window.getAllowedModules=function(user,matrix){
  if(user.rol_base==='admin') return ['ALL'];
  if(user.rol_base==='cliente') return ['catalogo_publico'];
  var c=matrix.visibilityMatrix[user.rol_base]||{base:[],rubros:{}};
  var fr=(user.rubros||[]).flatMap(function(r){return (c.rubros&&c.rubros[r])||[];});
  var o=(matrix.adminOverrides&&matrix.adminOverrides[user.id])||{};
  var set=new Set(['catalogo_publico'].concat(c.base||[],fr,o.allow||[]));
  (o.deny||[]).forEach(function(m){set.delete(m);});
  return Array.from(set);
};

window.GX_HN = {"Atlántida":"La Ceiba,El Porvenir,Esparta,Jutiapa,La Masica,San Francisco,Tela,Arizona","Colón":"Trujillo,Balfate,Iriona,Limón,Sabá,Santa Fe,Santa Rosa de Aguán,Sonaguera,Tocoa,Bonito Oriental","Comayagua":"Comayagua,Ajuterique,El Rosario,Esquías,Humuya,La Libertad,Lamaní,La Trinidad,Lejamaní,Meámbar,Minas de Oro,Ojos de Agua,San Jerónimo,San José de Comayagua,San José del Potrero,San Luis,San Sebastián,Siguatepeque,Villa de San Antonio,Las Lajas,Taulabé","Copán":"Santa Rosa de Copán,Cabañas,Concepción,Copán Ruinas,Corquín,Cucuyagua,Dolores,Dulce Nombre,El Paraíso,Florida,La Jigua,La Unión,Nueva Arcadia,San Agustín,San Antonio,San Jerónimo,San José,San Juan de Opoa,San Nicolás,San Pedro,Santa Rita,Trinidad de Copán,Veracruz","Cortés":"San Pedro Sula,Choloma,Omoa,Pimienta,Potrerillos,Puerto Cortés,San Antonio de Cortés,San Francisco de Yojoa,San Manuel,Santa Cruz de Yojoa,Villanueva,La Lima","Choluteca":"Choluteca,Apacilagua,Concepción de María,Duyure,El Corpus,El Triunfo,Marcovia,Morolica,Namasigüe,Orocuina,Pespire,San Antonio de Flores,San Isidro,San José,San Marcos de Colón,Santa Ana de Yusguare","El Paraíso":"Yuscarán,Alauca,Danlí,El Paraíso,Güinope,Jacaleapa,Liure,Morocelí,Oropolí,Potrerillos,San Antonio de Flores,San Lucas,San Matías,Soledad,Teupasenti,Texiguat,Vado Ancho,Yauyupe,Trojes","Francisco Morazán":"Distrito Central,Alubarén,Cedros,Curarén,El Porvenir,Guaimaca,La Libertad,La Venta,Lepaterique,Maraita,Marale,Nueva Armenia,Ojojona,Orica,Reitoca,Sabanagrande,San Antonio de Oriente,San Buenaventura,San Ignacio,San Juan de Flores,San Miguelito,Santa Ana,Santa Lucía,Talanga,Tatumbla,Valle de Ángeles,Villa de San Francisco,Vallecillo","Gracias a Dios":"Puerto Lempira,Brus Laguna,Ahuas,Juan Francisco Bulnes,Ramón Villeda Morales,Wampusirpi","Intibucá":"La Esperanza,Camasca,Colomoncagua,Concepción,Dolores,Intibucá,Jesús de Otoro,Magdalena,Masaguara,San Antonio,San Isidro,San Juan,San Marcos de la Sierra,San Miguel Guancapla,Santa Lucía,Yamaranguila,San Francisco de Opalaca","Islas de la Bahía":"Roatán,Guanaja,José Santos Guardiola,Utila","La Paz":"La Paz,Aguanqueterique,Cabañas,Cane,Chinacla,Guajiquiro,Lauterique,Marcala,Mercedes de Oriente,Opatoro,San Antonio del Norte,San José,San Juan,San Pedro de Tutule,Santa Ana,Santa Elena,Santa María,Santiago de Puringla,Yarula","Lempira":"Gracias,Belén,Candelaria,Cololaca,Erandique,Gualcince,Guarita,La Campa,La Iguala,Las Flores,La Unión,La Virtud,Lepaera,Mapulaca,Piraera,San Andrés,San Francisco,San Juan Guarita,San Manuel Colohete,San Rafael,San Sebastián,Santa Cruz,Talgua,Tambla,Tomalá,Valladolid,Virginia,San Marcos de Caiquín","Ocotepeque":"Ocotepeque,Belén Gualcho,Concepción,Dolores Merendón,Fraternidad,La Encarnación,La Labor,Lucerna,Mercedes,San Fernando,San Francisco del Valle,San Jorge,San Marcos,Santa Fe,Sensenti,Sinuapa","Olancho":"Juticalpa,Campamento,Catacamas,Concordia,Dulce Nombre de Culmí,El Rosario,Esquipulas del Norte,Gualaco,Guarizama,Guata,Guayape,Jano,La Unión,Mangulile,Manto,Salamá,San Esteban,San Francisco de Becerra,San Francisco de la Paz,Santa María del Real,Silca,Yocón,Patuca","Santa Bárbara":"Santa Bárbara,Arada,Atima,Azacualpa,Ceguaca,Concepción del Norte,Concepción del Sur,Chinda,El Níspero,Gualala,Ilama,Las Vegas,Macuelizo,Naranjito,Nuevo Celilac,Nueva Frontera,Petoa,Protección,Quimistán,San Francisco de Ojuera,San José de Colinas,San Luis,San Marcos,San Nicolás,San Pedro Zacapa,San Vicente Centenario,Santa Rita,Trinidad","Valle":"Nacaome,Alianza,Amapala,Aramecina,Caridad,Goascorán,Langue,San Francisco de Coray,San Lorenzo","Yoro":"Yoro,Arenal,El Negrito,El Progreso,Jocón,Morazán,Olanchito,Santa Rita,Sulaco,Victoria,Yorito"};
window.gxMunis = d => (window.GX_HN[d] || '').split(',').filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));
// Aldeas, barrios, colonias y residenciales: se cargan de lugares-hn.json
window.gxPlaces = () => ({ dep: '', mun: '', tdep: '', tmun: '', cat: {},
  async init() { try { const r = await fetch('lugares-hn.json'); if (r.ok) this.cat = await r.json(); } catch (e) {} },
  list(tipo) { return (this.cat[this.dep + '|' + this.mun] || {})[tipo] || []; },
  has(k, v) { return (this.apply.extra[k] || []).includes(v); },
  flip(k, v) { const l = this.apply.extra[k] || []; this.apply.extra[k] = l.includes(v) ? l.filter(x => x !== v) : l.concat(v); },
  add(k, v) { if (!this.has(k, v)) this.flip(k, v); }
});
window.GX_RECURSOS = { 'reparacion-de-celulares': ['Pantallas', 'Baterías', 'Centros de carga', 'Cámaras', 'Altavoces', 'Micrófonos', 'Flex de conexión', 'Botones', 'Sensores', 'Carcasas', 'Protectores', 'Conectores', 'Componentes electrónicos', 'Accesorios de reparación'] };
window.GX_CAM_S = [["Instalación de cámaras de seguridad","Por proyecto"],["Cámaras interiores","Por proyecto"],["Cámaras exteriores","Por proyecto"],["Cámaras inalámbricas Wi-Fi","Por proyecto"],["Cámaras IP","Por proyecto"],["Cámaras PTZ","Por proyecto"],["Cámaras con visión nocturna","Por proyecto"],["Cámaras con detección de movimiento","Por proyecto"],["Sistemas CCTV","Por proyecto"],["Configuración de grabación","Por proyecto"],["Cámaras en el celular","Por proyecto"],["Acceso remoto","Por proyecto"],["Mantenimiento y limpieza de cámaras","Por proyecto"],["Reparación de cámaras","Por proyecto"],["Reubicación de cámaras","Por proyecto"],["Instalación de DVR","Por proyecto"],["Instalación de NVR","Por proyecto"],["Configuración de discos duros","Por proyecto"],["Grabación continua","Por proyecto"],["Configurar detección de movimiento","Por proyecto"],["Recuperación de configuraciones","Por proyecto"],["Revisión de fallas de grabación","Por proyecto"],["Alarmas contra robo","Por proyecto"],["Sensores de movimiento","Por proyecto"],["Sensores de puertas y ventanas","Por proyecto"],["Instalación de sirenas","Por proyecto"],["Alarmas inalámbricas","Por proyecto"],["Alarma desde el celular","Por proyecto"],["Botones de emergencia","Por proyecto"],["Mantenimiento y reparación de alarmas","Por proyecto"]];
window.GX_CAM_E = [["Equipo: Cámaras de seguridad","Por unidad"],["Equipo: Cámaras IP","Por unidad"],["Equipo: Cámaras Wi-Fi","Por unidad"],["Equipo: Cámaras PTZ","Por unidad"],["Equipo: Cámaras tipo domo","Por unidad"],["Equipo: Cámaras tipo bala","Por unidad"],["Equipo: Cámaras solares","Por unidad"],["Equipo: DVR","Por unidad"],["Equipo: NVR","Por unidad"],["Equipo: Discos duros para vigilancia","Por unidad"],["Equipo: Fuentes de alimentación","Por unidad"],["Equipo: Transformadores","Por unidad"],["Equipo: Adaptadores","Por unidad"],["Equipo: Cables UTP","Por unidad"],["Equipo: Cable coaxial","Por unidad"],["Equipo: Conectores BNC","Por unidad"],["Equipo: Conectores RJ45","Por unidad"],["Equipo: Balunes de video","Por unidad"],["Equipo: Switches de red","Por unidad"],["Equipo: Switches PoE","Por unidad"],["Equipo: Routers","Por unidad"],["Equipo: Antenas","Por unidad"],["Equipo: Monitores","Por unidad"],["Equipo: Soportes para cámaras","Por unidad"],["Equipo: Cajas de protección","Por unidad"],["Equipo: Sensores de movimiento","Por unidad"],["Equipo: Sensores magnéticos","Por unidad"],["Equipo: Sirenas","Por unidad"],["Equipo: Paneles de alarma","Por unidad"],["Equipo: Controles remotos","Por unidad"],["Equipo: Baterías","Por unidad"],["Equipo: Botones de emergencia","Por unidad"],["Equipo: Canaletas","Por unidad"],["Equipo: Tuberías y accesorios de instalación","Por unidad"]];
window.GX_SOL_S = [["Instalación de paneles solares","Por proyecto completo"],["Sistemas solares para viviendas","Por proyecto completo"],["Sistemas solares comerciales","Por proyecto completo"],["Sistemas solares industriales","Por proyecto completo"],["Sistemas conectados a la red","Por proyecto completo"],["Sistemas independientes (off-grid)","Por proyecto completo"],["Sistemas híbridos","Por proyecto completo"],["Ampliación de sistemas existentes","Por proyecto completo"],["Sistemas de respaldo energético","Por proyecto completo"],["Iluminación solar","Por proyecto completo"],["Limpieza de paneles","Por proyecto completo"],["Diagnóstico de sistemas solares","Por proyecto completo"],["Reparación de conexiones","Por proyecto completo"],["Revisión de inversores","Por proyecto completo"],["Revisión de baterías","Por proyecto completo"],["Reparación de instalaciones","Por proyecto completo"],["Revisión de cableado","Por proyecto completo"],["Medición de producción energética","Por proyecto completo"],["Mantenimiento preventivo","Por proyecto completo"],["Sustitución de componentes dañados","Por proyecto completo"],["Evaluación del consumo eléctrico","Por proyecto completo"],["Cálculo de capacidad del sistema","Por proyecto completo"],["Diseño de instalaciones solares","Por proyecto completo"],["Dimensionamiento de baterías","Por proyecto completo"],["Evaluación de espacios para paneles","Por proyecto completo"],["Asesoría para ahorro energético","Por proyecto completo"]];
window.GX_SOL_E = [["Equipo: Paneles monocristalinos","Por unidad"],["Equipo: Paneles policristalinos","Por unidad"],["Equipo: Paneles bifaciales","Por unidad"],["Equipo: Paneles flexibles","Por unidad"],["Equipo: Paneles portátiles","Por unidad"],["Equipo: Paneles de otras potencias","Por unidad"],["Equipo: Inversores solares","Por unidad"],["Equipo: Microinversores","Por unidad"],["Equipo: Inversores híbridos","Por unidad"],["Equipo: Controladores PWM","Por unidad"],["Equipo: Controladores MPPT","Por unidad"],["Equipo: Sistemas de monitoreo","Por unidad"],["Equipo: Medidores de energía","Por unidad"],["Equipo: Baterías de litio","Por unidad"],["Equipo: Baterías LiFePO4","Por unidad"],["Equipo: Baterías AGM","Por unidad"],["Equipo: Baterías de gel","Por unidad"],["Equipo: Bancos de baterías","Por unidad"],["Equipo: Gabinetes para baterías","Por unidad"],["Equipo: Estructuras de montaje","Por unidad"],["Equipo: Rieles y soportes","Por unidad"],["Equipo: Abrazaderas","Por unidad"],["Equipo: Conectores MC4","Por unidad"],["Equipo: Cable solar","Por unidad"],["Equipo: Cableado eléctrico","Por unidad"],["Equipo: Fusibles","Por unidad"],["Equipo: Breakers","Por unidad"],["Equipo: Protectores contra sobretensiones","Por unidad"],["Equipo: Cajas combinadoras","Por unidad"],["Equipo: Puestas a tierra","Por unidad"],["Equipo: Canaletas y tuberías","Por unidad"],["Equipo: Desconectadores","Por unidad"],["Equipo: Tableros eléctricos","Por unidad"],["Equipo: Tornillería y accesorios","Por unidad"]];
window.GX_SERVICIOS = { 'reparacion-de-celulares': [['Cambio de pantalla', 'Por unidad'], ['Cambio de batería', 'Por unidad'], ['Reparación de centro de carga', 'Por trabajo'], ['Reparación de cámara', 'Por trabajo'], ['Reparación de altavoz', 'Por trabajo'], ['Reparación de micrófono', 'Por trabajo'], ['Reparación de placa', 'Por trabajo'], ['Reparación de botones', 'Por trabajo'], ['Reparación de señal', 'Por diagnóstico'], ['Actualización de sistema', 'Por equipo'], ['Instalación de aplicaciones', 'Por aplicación'], ['Recuperación de información', 'Por trabajo'], ['Mantenimiento preventivo', 'Por equipo'], ['Diagnóstico técnico', 'Por visita'], ['Reparación de tablet', 'Por trabajo'], ['Reparación de smartwatch', 'Por trabajo']], 'tecnico-en-computadoras-y-soporte': [['Reparación de computadoras', 'Por trabajo'],['Reparación de laptops', 'Por trabajo'],['Mantenimiento preventivo', 'Por equipo'],['Limpieza interna', 'Por equipo'],['Instalación de Windows', 'Por equipo'],['Instalación de programas', 'Por programa'],['Eliminación de virus', 'Por equipo'],['Recuperación de archivos', 'Por trabajo'],['Formateo', 'Por equipo'],['Instalación de SSD', 'Por unidad'],['Ampliación de RAM', 'Por equipo'],['Reparación de pantallas', 'Por pantalla'],['Reparación de teclados', 'Por equipo'],['Reparación de tarjetas madre', 'Por trabajo'],['Reparación de fuentes de poder', 'Por trabajo'],['Instalación de impresoras', 'Por equipo'],['Configuración de redes', 'Por instalación'],['Instalación de routers', 'Por instalación'],['Soporte técnico remoto', 'Por hora'],['Soporte técnico a domicilio', 'Por visita'],['Ensamblaje de computadoras', 'Por equipo'],['Recuperación de sistemas operativos', 'Por trabajo'],['Trabajos personalizados', 'Precio negociable']], 'tecnico-de-aire-acondicionado': [['Instalación de aire acondicionado', 'Por equipo'],['Mantenimiento preventivo', 'Por equipo'],['Limpieza de aire acondicionado', 'Por equipo'],['Reparación de aire acondicionado', 'Por trabajo'],['Recarga de refrigerante', 'Por equipo'],['Detección de fugas', 'Por visita'],['Reparación de compresores', 'Por trabajo'],['Reparación de tarjetas electrónicas', 'Por trabajo'],['Reparación de ventiladores', 'Por trabajo'],['Instalación de minisplit', 'Por equipo'],['Instalación de aire acondicionado central', 'Por proyecto completo'],['Mantenimiento de sistemas comerciales', 'Por contrato'],['Reparación de refrigeradoras', 'Por trabajo'],['Reparación de congeladores', 'Por trabajo'],['Reparación de vitrinas refrigeradas', 'Por equipo'],['Reparación de enfriadores de agua', 'Por trabajo'],['Reparación de cuartos fríos', 'Por proyecto completo'],['Instalación de sistemas de refrigeración', 'Por proyecto completo'],['Mantenimiento industrial', 'Por contrato'],['Diagnóstico técnico', 'Por visita']], carpintero: [['Fabricación de puertas', 'Por unidad'], ['Fabricación de ventanas', 'Por unidad'], ['Fabricación de roperos', 'Por unidad'], ['Fabricación de camas', 'Por unidad'], ['Fabricación de mesas', 'Por unidad'], ['Fabricación de sillas', 'Por unidad'], ['Fabricación de gabinetes', 'Por unidad'], ['Cocinas integrales', 'Por proyecto'], ['Closets personalizados', 'Por proyecto'], ['Instalación de puertas', 'Por unidad'], ['Reparación de muebles', 'Por trabajo'], ['Restauración de muebles', 'Por proyecto'], ['Fabricación de estantes', 'Por unidad'], ['Fabricación de escritorios', 'Por unidad'], ['Barnizado y lacado', 'Por m²'], ['Trabajos personalizados', 'Precio negociable']], soldador: [['Soldadura y reparación', 'Por trabajo'], ['Fabricación de portones', 'Por unidad'], ['Fabricación de puertas', 'Por unidad'], ['Fabricación de ventanas', 'Por unidad'], ['Fabricación de balcones', 'Por metro'], ['Fabricación de barandales', 'Por metro'], ['Fabricación de escaleras', 'Por proyecto'], ['Fabricación de estructuras', 'Por kg o proyecto'], ['Fabricación de techos metálicos', 'Por m²'], ['Fabricación de verjas', 'Por metro'], ['Reparación de maquinaria', 'Por hora o trabajo'], ['Fabricación de muebles metálicos', 'Por unidad'], ['Instalación de estructuras', 'Por trabajo'], ['Mantenimiento metálico', 'Por visita'], ['Trabajos personalizados', 'Precio negociable']] };
window.gxSlug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
window.gxOficio = id => !!id && window.GOLOSA_TREE.some(g => g.items.some(o => ['trade', 'pro'].includes(o.kind) && o.id === id));
window.GX_MARCAS = { Samsung: ['Galaxy A05','Galaxy A15','Galaxy A25','Galaxy A35','Galaxy S23','Galaxy S24'], Apple: ['iPhone 11','iPhone 12','iPhone 13','iPhone 14','iPhone 15','iPhone 16'], Xiaomi: ['Redmi 12','Redmi Note 13','Poco X6'], Motorola: ['Moto G14','Moto G54','Moto G84'], Huawei: ['Nova','Y Series','P Series'], Tecno: ['Spark','Camon','Pova'], Infinix: ['Hot','Note','Zero'], Honor: ['X Series','Magic Series'] };
window.GX_PIEZAS = ['Pantalla','Batería','Centro de carga','Cámara','Altavoz','Micrófono','Flex de conexión','Carcasa','Botón','Sensor','Tarjeta electrónica','Protector'];
window.gxFind = (items, q) => { const w = window.gxSlug(q || '').split('-'); return (items || []).filter(i => { const t = window.gxSlug([i.brand, i.model, i.name].join(' ')); return w.every(x => t.includes(x)); }); };
window.gxPart = () => ({
  f: { brand: '', model: '', name: '', quality: 'Compatible', capacity: '', price: '', warranty: '', stock: 'Disponible', notes: '', photo: '' }, perr: '', db: '', dm: '',
  ready() { return ['brand', 'model', 'name'].every(k => String(this.f[k]).trim()); },
  take() { const o = {}; for (const k in this.f) o[k] = String(this.f[k]).trim(); Object.assign(this.f, { name: '', capacity: '', price: '', warranty: '', notes: '', photo: '' }); return o; },
  async pic(e, list) {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    this.perr = '';
    if ((list || []).filter(i => i.photo).length >= 8) { this.perr = 'Máximo 8 piezas con foto'; return; }
    try { this.f.photo = await window.golosaPhoto(file, { max: 600, maxChars: 35000 }); } catch (x) { this.perr = x.message; }
  },
  device(list) { const b = this.db.trim(), m = this.dm.trim(); if (!b || !m) return list || []; this.db = this.dm = ''; return (list || []).concat([b + ': ' + m]); }
});
window.gxStockMine = m => ({
  ...window.gxPart(), list: [...(m.stock || [])], devs: [...(m.devices || [])], msg: '', busy: false,
  async save() {
    this.busy = true; this.msg = '';
    try { await window.FB.saveMerchant(m.id, { stock: JSON.parse(JSON.stringify(this.list)), devices: [...this.devs], sellerUpdatedAt: Date.now() }); this.msg = 'Cambios publicados'; }
    catch (e) { console.error('gxStockMine', e); this.msg = 'No se pudo publicar. Revisa tu conexión e intenta otra vez.'; }
    this.busy = false;
  }
});
window.gxMine = m => ({
  items: [], rest: [], n: '', msg: '', busy: false,
  init() {
    for (const l of String(m.description || '').split('\n')) {
      if (!l.startsWith('• ')) {
        const o = l.match(/Precios: (.*?)(?=\. Cobertura:|$)/);
        if (o && o[1] !== 'a cotizar') for (const t of o[1].split('; ')) this.items.push({ n: t, p: '', u: '', raw: true });
        const left = o ? l.replace('Precios: ' + o[1], '').replace('. . ', '. ') : l;
        if (left && left !== 'Servicios publicados:') this.rest.push(left);
        continue;
      }
      const r = l.slice(2).match(/^(.*?): (?:L ([\d.]+) \((.*)\)|consultar precio)$/);
      this.items.push(r ? { n: r[1], p: r[2] || '', u: r[3] || 'por trabajo' } : { n: l.slice(2), p: '', u: '', raw: true });
    }
  },
  options() { return ((window.GX_SERVICIOS || {})[m.category] || []).concat(((window.GX_RECURSOS || {})[m.category] || []).map(r => ['Repuesto: ' + r, 'Repuesto'])).filter(c => !this.items.some(i => i.n === c[0])); },
  add(n, u) { n = String(n || '').trim(); if (n) this.items.push({ n, p: '', u: (u || 'por trabajo').toLowerCase() }); this.n = ''; },
  async save() {
    this.busy = true; this.msg = '';
    const list = this.items.map(i => i.raw && !i.p ? '• ' + i.n : '• ' + i.n + ': ' + (Number(i.p) > 0 ? 'L ' + i.p + ' (' + (i.u || 'por trabajo') + ')' : 'consultar precio'));
    try { await window.FB.saveMerchant(m.id, { description: ['Servicios publicados:', ...list, ...this.rest].join('\n'), sellerUpdatedAt: Date.now() }); this.msg = 'Cambios publicados'; }
    catch (e) { console.error('gxMine', e); this.msg = 'No se pudo publicar. Revisa tu conexión e intenta otra vez.'; }
    this.busy = false;
  }
});

window.golosaCityOf = window.golosaCityOf || function (m) {
  var value = String((m && m.municipality) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (!value || value === 'distrito central' || value === 'tegucigalpa' || value === 'comayaguela') return 'tgu';
  return value === 'san pedro sula' ? 'sps' : '';
};
