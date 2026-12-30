import { initializeApp, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInAnonymously, signOut, sendPasswordResetEmail, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, enableMultiTabIndexedDbPersistence, collection, doc, addDoc, setDoc, updateDoc, getDoc, onSnapshot, query, where, runTransaction, deleteDoc, getDocs, writeBatch, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
const FN_URL = "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
const SECURE = false; // ← cambiar a true cuando las Cloud Functions estén desplegadas (plan Blaze)
const AUTH_URL = "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
const FBCFG = window.GOLOSA_CONFIG.firebase;
const app = initializeApp(FBCFG);
const db = getFirestore(app);
enableMultiTabIndexedDbPersistence(db).catch(e => { if (!e || !["failed-precondition", "unimplemented"].includes(e.code)) console.warn("Firestore persistence:", e); });
const compatApp = firebase.apps.find(item => item.name === "golosa-compat") || firebase.initializeApp(FBCFG, "golosa-compat");
const compatAuth = compatApp.auth();
const compatDb = compatApp.firestore();
const compatStorage = compatApp.storage();
compatDb.enablePersistence({ synchronizeTabs: true }).catch(e => {
  if (!e || !["failed-precondition", "unimplemented"].includes(e.code)) console.warn("Compat persistence:", e);
});
const err = (e, path) => { console.error("Firestore:", path || "", e); try { if (e && e.code === "permission-denied") window.dispatchEvent(new CustomEvent("fb-denied", { detail: path || "" })); } catch (x) {} };
const toList = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
async function api(action, data) {
  const [f, a] = await Promise.all([import(FN_URL), import(AUTH_URL)]);
  const r = (await f.httpsCallable(f.getFunctions(app, "us-central1"), "api")({ action, ...data })).data;
  if (r && r.token) await a.signInWithCustomToken(a.getAuth(app), r.token);
  return r || {};
}
window.FB = {
  SECURE, api,
  addOrder: o => addDoc(collection(db, "orders"), o),
  addSupportMsg: m => addDoc(collection(db, "supportMsgs"), m),
  watchSupport: (thread, cb) => onSnapshot(thread ? query(collection(db, "supportMsgs"), where("thread", "==", thread)) : collection(db, "supportMsgs"), s => cb(toList(s)), err),
  addReferral: async r => { const ref = doc(db, "referrals", r.friendPhone); const s = await getDoc(ref); if (!s.exists()) await setDoc(ref, r); },
  updateReferral: (id, f) => updateDoc(doc(db, "referrals", id), f),
  markFirstOrder: async (phone, total) => { const ref = doc(db, "referrals", phone); const s = await getDoc(ref); if (s.exists() && !s.data().firstOrder) await updateDoc(ref, { firstOrder: true, firstOrderAt: Date.now(), firstOrderTotal: Number(total) || 0 }); },
  watchReferrals: cb => { let first = true; return onSnapshot(collection(db, "referrals"), s => {
    const ch = first ? [] : s.docChanges().map(c => ({ type: c.type, ...c.doc.data() }));
    first = false; cb(toList(s), ch);
  }, err); },
  addOffer: o => addDoc(collection(db, "offers"), o),
  watchOffers: (phone, cb) => { let first = true; return onSnapshot(query(collection(db, "offers"), where("to", "==", phone)), s => {
    const added = first ? [] : s.docChanges().filter(c => c.type === "added").map(c => ({ id: c.doc.id, ...c.doc.data() }));
    first = false; cb(toList(s).sort((a, b) => b.createdAt - a.createdAt), added);
  }, err); },
  updateOrder: (id, f) => updateDoc(doc(db, "orders", id), f),
  // --- Repartidor / rastreo ---
  // --- Repartidores (administrados por el admin) ---
  getRider: async id => { const s = await getDoc(doc(db, "riders", id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
  getRiderAuth: async id => { const s = await getDoc(doc(db, "riderAuth", id)); return s.exists() ? s.data() : null; },
  addRider: async (r, auth) => { const ref = doc(db, "riders", r.id); const s = await getDoc(ref); if (s.exists()) throw new Error("existe"); await setDoc(doc(db, "riderAuth", r.id), auth); await setDoc(ref, r); },
  updateRider: (id, f) => updateDoc(doc(db, "riders", id), f),
  updateRiderAuth: (id, f) => updateDoc(doc(db, "riderAuth", id), f),
  deleteRider: async id => { await deleteDoc(doc(db, "riders", id)); await deleteDoc(doc(db, "riderAuth", id)); },
  watchRiders: cb => onSnapshot(collection(db, "riders"), s => cb(toList(s)), err),
  watchRider: (id, cb) => onSnapshot(doc(db, "riders", id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null), err),
  // --- Cuentas: Google, perfiles, recuperación ---
  googleSignIn: async () => {
    const m = await import(AUTH_URL), a = m.getAuth(app), prov = new m.GoogleAuthProvider(); prov.setCustomParameters({ prompt: "select_account" });
    let r;
    try { r = await m.signInWithPopup(a, prov); }
    catch (e) {
      if (e && ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].indexOf(e.code) >= 0) { await m.signInWithRedirect(a, prov); return null; }
      throw e;
    }
    const u = r.user; return { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" };
  },
  googleRedirectResult: async () => { const m = await import(AUTH_URL), r = await m.getRedirectResult(m.getAuth(app)); if (!r || !r.user) return null; const u = r.user; return { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" }; },
  googleSignOut: async () => { const m = await import(AUTH_URL); return m.signOut(m.getAuth(app)); },
  getCustomer: async ph => { const s = await getDoc(doc(db, "customers", ph)); return s.exists() ? { id: s.id, ...s.data() } : null; },
  setCustomer: (ph, f) => setDoc(doc(db, "customers", ph), f, { merge: true }),
  findCustomerByUid: async uid => { const s = await getDocs(query(collection(db, "customers"), where("uid", "==", uid))); return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() }; },
  getCustomerLogin: async key => { const s = await getDoc(doc(db, "customerLogins", key)); return s.exists() ? s.data() : null; },
  setCustomerLogin: (key, data) => setDoc(doc(db, "customerLogins", key), data),
  addReset: (id, r) => setDoc(doc(db, "resets", id), r),
  getReset: async id => { const s = await getDoc(doc(db, "resets", id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
  updateReset: (id, f) => updateDoc(doc(db, "resets", id), f),
  watchResets: cb => onSnapshot(collection(db, "resets"), s => cb(toList(s)), err),
  getAuthCfg: async () => { const s = await getDoc(doc(db, "config", "auth")); return s.exists() ? s.data() : null; },
  setAuthCfg: f => setDoc(doc(db, "config", "auth"), f, { merge: true }),
  // --- Costos, pagos ---
  watchConfig: cb => onSnapshot(doc(db, "config", "shipping"), s => cb(s.exists() ? s.data() : null), err),
  setConfig: f => setDoc(doc(db, "config", "shipping"), f, { merge: true }),
  addPayment: p => addDoc(collection(db, "payments"), p),
  watchPayments: (rid, cb) => onSnapshot(rid ? query(collection(db, "payments"), where("riderId", "==", rid)) : collection(db, "payments"), s => cb(toList(s)), err),
  watchOrder: (id, cb) => onSnapshot(doc(db, "orders", id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null), err),
  acceptOrder: (id, f) => runTransaction(db, async tx => {
    const ref = doc(db, "orders", id), s = await tx.get(ref);
    if (!s.exists()) throw new Error("no-existe");
    const d = s.data();
    if (d.status !== "confirmed" || (d.riderId && d.riderId !== f.riderId)) throw new Error("tomado");
    tx.update(ref, f);
  }),
  addProof: async (url, name, merchantId) => {
    if (typeof url !== "string" || (!/^https:\/\//i.test(url) && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url))) throw new Error("El comprobante debe ser una imagen JPEG válida");
    return (await addDoc(collection(db, "proofs"), { data: url, name: window.gxSafeText(name, 120), merchantId: merchantId || "", uid: getAuth(app).currentUser?.uid || "", createdAt: Date.now() })).id;
  },
  getProof: async id => { const s = await getDoc(doc(db, "proofs", id)); return s.exists() ? s.data() : null; },
  setOrderStatus: (id, status, by) => updateDoc(doc(db, "orders", id), { status, by, confirmedAt: Date.now() }),
  // --- Comercios afiliados / Super-Admin ---
  saveMerchant: async (id, data) => {
    const reference = doc(db, "merchants", id);
    const existing = await getDoc(reference);
    const payload = { ...data, updatedAt: Date.now() };
    if (!existing.exists() && !payload.ownerUid) payload.ownerUid = auth.currentUser?.uid || "";
    return setDoc(reference, payload, { merge: true });
  },
  watchMerchants: cb => onSnapshot(collection(db, "merchants"), s => cb(toList(s)), err),
  saveMerchantProduct: (id, data) => setDoc(doc(db, "merchantProducts", id), { ...data, updatedAt: Date.now() }, { merge: true }),
  watchMerchantProducts: cb => onSnapshot(collection(db, "merchantProducts"), s => cb(toList(s)), err),
  deleteMerchantProduct: id => deleteDoc(doc(db, "merchantProducts", id)),
  addPhotoRequest: r => addDoc(collection(db, "merchantPhotoRequests"), r),
  updatePhotoRequest: (id, f) => updateDoc(doc(db, "merchantPhotoRequests", id), f),
  watchPhotoRequests: cb => onSnapshot(collection(db, "merchantPhotoRequests"), s => cb(toList(s)), err),
  publishMenu: m => setDoc(doc(db, "menu", "current"), { ...m, updated: Date.now() }),
  publishBuild: b => setDoc(doc(db, "menu", "current"), { build: b, updated: Date.now() }, { merge: true }),
  watchMenu: cb => onSnapshot(doc(db, "menu", "current"), s => cb(s.exists() ? s.data() : {}), err),
  watchMyOrders: (phone, cb) => onSnapshot(query(collection(db, "orders"), where("phone", "==", phone)), s => cb(toList(s).sort((a, b) => b.createdAt - a.createdAt)), err),
  watchOrders: cb => { let first = true; return onSnapshot(collection(db, "orders"), s => {
    const added = first ? [] : s.docChanges().filter(c => c.type === "added").map(c => ({ id: c.doc.id, ...c.doc.data() }));
    first = false; cb(toList(s), added);
  }, err); }
};

// =====================================================================
// SEGURIDAD: Firebase Authentication + permisos por usuario (plan Spark)
// =====================================================================
const ADMIN_UID = "K005rxT0O9PEaZYM2hJyTchi75J3";
const MAIL_DOMAIN = "@golosa.app"; // correo técnico: no se envía nada a ese correo
const auth = getAuth(app);
const authReady = new Promise(res => { const un = onAuthStateChanged(auth, u => { un(); res(u); }); });
let anonBusy = null;
async function ensureAnon() {
  await authReady;
  if (auth.currentUser) return auth.currentUser;
  if (!anonBusy) anonBusy = signInAnonymously(auth).catch(e => { console.warn("Auth anónima no disponible:", e && e.code); return null; }).finally(() => { anonBusy = null; });
  await anonBusy; return auth.currentUser;
}
const emailOf = u => { u = String(u || "").trim().toLowerCase(); return u.includes("@") ? u : u + MAIL_DOMAIN; };
let scope = { role: "customer", merchantId: "", riderId: "" };
const openScope = () => scope.role === "admin" || scope.role === "legacy";
function W(attach) { let un = null, dead = false; ensureAnon().then(() => { if (!dead) { try { un = attach(); } catch (e) { err(e); } } }); return () => { dead = true; if (un) { try { un(); } catch (e) {} } }; }
function multiWatch(refs, cb, wantAdded) {
  const lists = refs.map(() => null), ready = refs.map(() => false);
  const emit = added => { if (lists.some(l => l === null)) return; const m = new Map(); lists.forEach(l => l.forEach(o => m.set(o.id, o))); cb([...m.values()], added || []); };
  const uns = refs.map((r, i) => snap(r, s => {
    lists[i] = toList(s);
    const added = (wantAdded && ready[i]) ? s.docChanges().filter(c => c.type === "added").map(c => ({ id: c.doc.id, ...c.doc.data() })) : [];
    ready[i] = true; emit(added);
  }, e => { if (lists[i] === null) { lists[i] = []; emit([]); } }));
  return () => uns.forEach(u => { try { u(); } catch (e) {} });
}
const F = window.FB, NOOP = () => {};
const SILENT = new WeakSet();
const pathOf = r => { try { return r.path || (r._query && r._query.path && r._query.path.canonicalString && r._query.path.canonicalString()) || ""; } catch (e) { return ""; } };
const snap = (ref, ok, bad) => onSnapshot(ref, ok, e => { if (!SILENT.has(ref)) err(e, pathOf(ref)); if (bad) bad(e); });
F.setScope = s => { scope = Object.assign({ role: "customer", merchantId: "", riderId: "" }, s || {}); };
F.getScope = () => scope;
F.uid = () => (auth.currentUser ? auth.currentUser.uid : "");
F.currentEmail = () => (auth.currentUser && auth.currentUser.email) || "";
F.isAdminUid = () => !!auth.currentUser && auth.currentUser.uid === ADMIN_UID;
F.ensureAnon = ensureAnon;
F.loginStaff = async (user, pass) => { await authReady; const c = await signInWithEmailAndPassword(auth, emailOf(user), pass); return { uid: c.user.uid, email: c.user.email }; };
F.myRole = async () => { await authReady; const u = auth.currentUser; if (!u) return null; if (u.uid === ADMIN_UID) return { role: "admin", uid: u.uid }; const s = await getDoc(doc(db, "userRoles", u.uid)); return s.exists() ? Object.assign({ uid: u.uid }, s.data()) : null; };
F.signOutUser = async () => { try { await signOut(auth); } catch (e) {} F.setScope({}); };
F.createAccess = async (user, pass) => {
  let sapp; try { sapp = getApp("creator"); } catch (e) { sapp = initializeApp(FBCFG, "creator"); }
  const sa = getAuth(sapp), c = await createUserWithEmailAndPassword(sa, emailOf(user), pass), uid = c.user.uid;
  await signOut(sa); return uid;
};
F.bindRole = (uid, d) => setDoc(doc(db, "userRoles", uid), Object.assign({ createdAt: Date.now() }, d));
F.deleteRole = uid => deleteDoc(doc(db, "userRoles", uid));
F.watchUserRoles = cb => W(() => snap(collection(db, "userRoles"), s => cb(toList(s))));
F.changeMyPassword = async (oldP, newP) => { const u = auth.currentUser; if (!u || !u.email) throw new Error("sin-sesion"); await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, oldP)); await updatePassword(u, newP); };
F.setFirstPassword = async newP => { const u = auth.currentUser; await updatePassword(u, newP); try { await updateDoc(doc(db, "userRoles", u.uid), { mustChange: false, changedAt: Date.now() }); } catch (e) {} };

// --- Límites de lectura en tiempo real (ajústalos aquí) ---
const LIM = {
  days: 120,        // historial de pedidos y pagos para admin, comercio y repartidor (0 = sin límite)
  myOrders: 20,     // pedidos recientes del cliente
  offers: 30,       // ofertas del cliente
  support: 200,     // mensajes de soporte
  chats: 150,       // mensajes por cada lado del chat mayorista
  quotes: 100,      // cotizaciones
  applications: 200 // solicitudes de afiliación
};
const since = () => Date.now() - LIM.days * 86400000;
const recent = (field) => LIM.days ? [where(field, ">=", since())] : [];
const last = (field, n) => [orderBy(field, "desc"), limit(n)];
// Si falta un índice compuesto, usa la consulta completa para que la app no se rompa.
// El error en consola trae el enlace para crear el índice.
function lim(bounded, full, cb, bad) {
  let un = null, dead = false;
  SILENT.add(bounded);
  un = snap(bounded, cb, e => {
    if (dead) return;
    if (e && e.code === "failed-precondition") { console.warn("Falta un índice de Firestore:", e.message); un = snap(full, cb, bad); }
    else { err(e, pathOf(bounded)); if (bad) bad(e); }
  });
  return () => { dead = true; if (un) un(); };
}
// Une varias consultas limitadas y elimina duplicados.
function multiLim(pairs, cb, wantAdded) {
  const lists = pairs.map(() => null);
  const emit = added => { if (lists.some(l => l === null)) return; const m = new Map(); lists.forEach(l => l.forEach(o => m.set(o.id, o))); cb([...m.values()], added); };
  const uns = pairs.map((p, i) => {
    let ready = false;
    return lim(p[0], p[1], s => {
      lists[i] = toList(s);
      const added = (wantAdded && ready) ? s.docChanges().filter(c => c.type === "added").map(c => ({ id: c.doc.id, ...c.doc.data() })) : [];
      ready = true; emit(added);
    }, () => { if (lists[i] === null) { lists[i] = []; emit([]); } });
  });
  return () => uns.forEach(u => u());
}

// --- Lecturas limitadas por usuario ---
F.watchOrders = cb => W(() => {
  const o = collection(db, "orders");
  const pair = (...f) => [query(o, ...f, ...recent("createdAt")), f.length ? query(o, ...f) : o];
  if (scope.role === "customer") { const w = where("custUid", "==", F.uid()); return multiLim([[query(o, w, ...last("createdAt", LIM.myOrders)), query(o, w)]], cb, true); }
  if (scope.role === "seller") return multiLim([pair(where("merchantId", "==", scope.merchantId))], cb, true);
  if (scope.role === "rider") return later(async () => {
    const offers = query(collection(db, "orderOffers"), where("cityKey", "==", await cityOf("riders", scope.riderId)));
    return multiLim([[offers, offers], pair(where("riderId", "==", scope.riderId))], cb, true);
  });
  return multiLim([pair()], cb, true);
});
F.watchMyOrders = (phone, cb) => W(() => {
  // Consultar pedidos únicamente por el UID autenticado. No usar el teléfono como autorización.
  const o = collection(db, "orders"), uid = F.uid();
  if (!uid) { cb([]); return NOOP; }
  const w = where("custUid", "==", uid);
  return lim(query(o, w, ...last("createdAt", LIM.myOrders)), query(o, w), s =>
    cb(toList(s).sort((a, b) => b.createdAt - a.createdAt))
  );
});
F.watchOrder = (id, cb) => W(() => snap(doc(db, "orders", id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null)));
// --- Ciudad: debe coincidir con cityKey() de firestore.rules ---
const cityKey = d => ((String(d && d.department || "").trim() || "Francisco Morazán") + "|" + (String(d && d.municipality || "").trim() || "Distrito Central")).toLowerCase();
const cityOf = async (col, id) => { const s = await getDoc(doc(db, col, id)); return cityKey(s.exists() ? s.data() : null); };
function later(start) { let un = null, dead = false; start().then(u => { if (dead) u(); else un = u; }).catch(e => err(e)); return () => { dead = true; if (un) un(); }; }
F.watchRiders = cb => W(() => {
  if (openScope()) return snap(collection(db, "riders"), s => cb(toList(s)));
  if (scope.role === "seller" && scope.merchantId) return later(async () => snap(query(collection(db, "ridersPublic"), where("cityKey", "==", await cityOf("merchants", scope.merchantId))), s => cb(toList(s))));
  cb([]); return NOOP;
});
F.watchRider = (id, cb) => W(() => snap(doc(db, "riders", id), s => cb(s.exists() ? { id: s.id, ...s.data() } : null)));
F.watchRiderOrders = (riderId, cb) => W(() => multiWatch([
  query(collection(db, "orders"), where("riderId", "==", riderId), where("status", "in", ["assigned", "picked_up", "in_transit"])),
  query(collection(db, "orders"), where("status", "==", "ready"), where("riderId", "==", null))
], cb));
F.watchPayments = (rid, cb) => W(() => {
  if (scope.role === "seller") { cb([]); return NOOP; }
  const p = collection(db, "payments"), f = rid ? [where("riderId", "==", rid)] : [];
  return lim(query(p, ...f, ...recent("at")), query(p, ...f), s => cb(toList(s)));
});
F.watchResets = cb => W(() => { if (!openScope()) { cb([]); return NOOP; } return snap(query(collection(db, "resets"), where("status", "==", "pending")), s => cb(toList(s))); });
F.watchReferrals = cb => W(() => {
  if (!openScope()) { cb([], []); return NOOP; }
  let first = true; return snap(collection(db, "referrals"), s => { const ch = first ? [] : s.docChanges().map(c => ({ type: c.type, ...c.doc.data() })); first = false; cb(toList(s), ch); });
});
const pubWatch = (name, pred, cb) => {
  // No descargar colecciones completas para filtrar datos privados en el navegador.
  // Las reglas de Firestore deben autorizar únicamente documentos con audience == "public".
  const f = [where("audience", "==", "public")];
  if (name === "merchantProducts") f.push(where("approval", "==", "approved"));
  const q = query(collection(db, name), ...f);
  return snap(q, s => cb(toList(s).filter(pred)));
};
F.watchMerchants = cb => W(() => {
  if (scope.role === "seller" && scope.merchantId) return snap(doc(db, "merchants", scope.merchantId), s => cb(s.exists() ? [{ id: s.id, ...s.data() }] : []));
  if (scope.role === "admin") return snap(collection(db, "merchants"), s => cb(toList(s)));
  if (scope.role === "rider") return later(async () => {
    const m = collection(db, "merchants"), s = await getDoc(doc(db, "riders", scope.riderId)), r = s.exists() ? s.data() : {};
    const qs = [query(m, where("audience", "==", "public"))];
    if (r.department && r.municipality) qs.push(query(m, where("department", "==", r.department), where("municipality", "==", r.municipality)));
    return multiWatch(qs, cb, false);
  });
  return pubWatch("merchants", m => m.kind !== "wholesale", cb); // clientes: solo comercios públicos
});
F.watchMerchantProducts = cb => W(() => {
  if (scope.role === "seller") return snap(query(collection(db, "merchantProducts"), where("merchantId", "==", scope.merchantId)), s => cb(toList(s)));
  if (scope.role === "rider") { cb([]); return NOOP; }
  if (scope.role === "admin") return snap(collection(db, "merchantProducts"), s => cb(toList(s)));
  return pubWatch("merchantProducts", p => !p.wholesale, cb); // clientes: solo productos públicos
});
F.watchPhotoRequests = cb => W(() => {
  if (scope.role === "seller") return snap(query(collection(db, "merchantPhotoRequests"), where("merchantId", "==", scope.merchantId), where("status", "==", "pending")), s => cb(toList(s)));
  if (!openScope()) { cb([]); return NOOP; }
  return snap(query(collection(db, "merchantPhotoRequests"), where("status", "==", "pending")), s => cb(toList(s)));
});
F.watchMerchantPrivate = cb => W(() => {
  if (scope.role === "seller" && scope.merchantId) return snap(doc(db, "merchantPrivate", scope.merchantId), s => cb(s.exists() ? [{ id: s.id, ...s.data() }] : []));
  if (!openScope()) { cb([]); return NOOP; }
  return snap(collection(db, "merchantPrivate"), s => cb(toList(s)));
});
F.saveMerchantPrivate = (id, d) => setDoc(doc(db, "merchantPrivate", id), { ...d, updatedAt: Date.now() }, { merge: true });
F.watchWholesalers = (cb, mods) => W(() => {
  const m = collection(db, "merchants");
  let qs = [query(m, where("audience", "==", "merchants")), query(m, where("audience", "==", "public"), where("kind", "==", "wholesale")), query(m, where("audience", "==", "premium"))];
  if (mods) qs = mods.flatMap(x => qs.map(q => query(q, where("gvMods", "array-contains", x))));
  if (!qs.length) { cb([]); return NOOP; }
  qs.forEach(q => SILENT.add(q)); // el de Premium se rechaza en silencio si el comercio no es Premium
  return multiWatch(qs, l => cb(l.filter(x => x.kind === "wholesale")), false);
});
F.watchWholesaleProducts = (cb, ids) => W(() => {
  const m = collection(db, "merchantProducts");
  const ok = where("approval", "==", "approved");
  let qs = [query(m, ok, where("audience", "==", "merchants")), query(m, ok, where("audience", "==", "public"), where("wholesale", "==", true)), query(m, ok, where("audience", "==", "premium"))];
  if (ids) qs = ids.flatMap(id => qs.map(q => query(q, where("merchantId", "==", id))));
  if (!qs.length) { cb([]); return NOOP; }
  qs.forEach(q => SILENT.add(q));
  return multiWatch(qs, l => cb(l.filter(x => x.wholesale === true)), false);
});
F.watchMyWholesale = cb => W(() => { const uid = F.uid(); if (!uid) { cb([]); return NOOP; } return snap(query(collection(db, "orders"), where("custUid", "==", uid), where("wholesale", "==", true)), s => cb(toList(s).sort((a, b) => b.createdAt - a.createdAt))); });
F.setProductsAudience = async (mid, aud) => { const ps = await getDocs(query(collection(db, "merchantProducts"), where("merchantId", "==", mid))); for (const d of ps.docs) { await updateDoc(d.ref, { audience: aud }); } return ps.size; };
F.ensureAudience = async () => {
  const flag = doc(db, "config", "audienceMigration"), f = await getDoc(flag);
  if (f.exists() && f.data().done) return { skipped: true };
  const out = { merchants: 0, products: 0 }, aud = {};
  const ms = await getDocs(collection(db, "merchants"));
  for (const d of ms.docs) { const x = d.data(); aud[d.id] = x.audience || (x.kind === "wholesale" ? "merchants" : "public"); if (!x.audience) { await updateDoc(d.ref, { audience: aud[d.id] }); out.merchants++; } }
  const ps = await getDocs(collection(db, "merchantProducts"));
  for (const d of ps.docs) { const x = d.data(); if (!x.audience) { await updateDoc(d.ref, { audience: aud[x.merchantId] || (x.wholesale ? "merchants" : "public") }); out.products++; } }
  await setDoc(flag, { done: true, at: Date.now() }, { merge: true });
  return out;
};
F.watchConfig = cb => W(() => snap(doc(db, "config", "shipping"), s => cb(s.exists() ? s.data() : null)));
F.watchMenu = cb => W(() => snap(doc(db, "menu", "current"), s => cb(s.exists() ? s.data() : {})));
F.watchOffers = (phone, cb) => W(() => {
  const o = collection(db, "offers"), w = where("to", "==", phone); let first = true;
  return lim(query(o, w, ...last("createdAt", LIM.offers)), query(o, w), s => {
    const added = first ? [] : s.docChanges().filter(c => c.type === "added").map(c => ({ id: c.doc.id, ...c.doc.data() }));
    first = false; cb(toList(s).sort((a, b) => b.createdAt - a.createdAt), added);
  });
});
F.watchSupport = (thread, cb) => W(() => {
  const m = collection(db, "supportMsgs"), f = thread ? [where("thread", "==", thread)] : [];
  return lim(query(m, ...f, ...last("at", LIM.support)), query(m, ...f), s => cb(toList(s)));
});

// --- Repartidores: copia pública mínima para los comercios (sin GPS, teléfono ni cuentas) ---
const PUB = ["name", "online", "active", "zone", "vehicle", "photo", "riderLat", "riderLng", "riderUpdatedAt"], lastPub = {}, lastGps = {};
const pickPub = f => { const p = {}; PUB.forEach(k => { if (f && k in f) p[k] = f[k]; }); return p; };
const _addRider = F.addRider;
F.addRider = async (r, a) => { await _addRider(r, a); try { await setDoc(doc(db, "ridersPublic", r.id), { ...pickPub(r), cityKey: cityKey(r) }); } catch (e) {} };
F.updateRider = async (id, f) => {
  await updateDoc(doc(db, "riders", id), f);
  const p = pickPub(f);
  if ("riderLat" in p) { if (Date.now() - (lastGps[id] || 0) < 60000) { delete p.riderLat; delete p.riderLng; delete p.riderUpdatedAt; } else lastGps[id] = Date.now(); }
  const sig = JSON.stringify(p);
  if (Object.keys(p).length && lastPub[id] !== sig) { lastPub[id] = sig; try { await setDoc(doc(db, "ridersPublic", id), { ...p, cityKey: await cityOf("riders", id) }, { merge: true }); } catch (e) { delete lastPub[id]; } }
};
const _delRider = F.deleteRider;
F.deleteRider = async id => { await _delRider(id); try { await deleteDoc(doc(db, "ridersPublic", id)); } catch (e) {} };

// --- Migración (solo administrador) ---
F.migrate = async () => {
  const out = { riders: 0, orders: 0, fees: 0 };
  const rs = await getDocs(collection(db, "riders"));
  for (const d of rs.docs) { await setDoc(doc(db, "ridersPublic", d.id), { ...pickPub(d.data()), cityKey: cityKey(d.data()) }, { merge: true }); out.riders++; }
  for (const d of (await getDocs(query(collection(db, "orders"), where("status", "==", "confirmed")))).docs) await putOffer(d.id, d.data());
  const ms = await getDocs(collection(db, "merchants")), hasDefault = ms.docs.some(d => d.id === "golosa-default");
  for (const d of ms.docs) { const x = d.data(), p = {}; ["feePerOrder", "feeResetAt", "feeHistory", "premiumUntil"].forEach(k => { if (x[k] !== undefined) p[k] = x[k]; }); if (Object.keys(p).length) { await setDoc(doc(db, "merchantPrivate", d.id), p, { merge: true }); out.fees++; } }
  if (hasDefault) { const os = await getDocs(collection(db, "orders")); for (const d of os.docs) { if (!d.data().merchantId) { await updateDoc(d.ref, { merchantId: "golosa-default" }); out.orders++; } } }
  return out;
};

F.watchThemes = cb => W(() => snap(doc(db, "config", "themes"), s => cb(s.exists() ? s.data() : {})));
F.watchThemePhotos = cb => W(() => snap(doc(db, "config", "themePhotos"), s => cb(s.exists() ? s.data() : {})));
F.saveThemes = d => setDoc(doc(db, "config", "themes"), d, { merge: true });
F.saveThemePhotos = d => setDoc(doc(db, "config", "themePhotos"), d, { merge: true });
F.watchTreeAccess = cb => W(() => snap(doc(db, "config", "treeAccess"), s => cb(s.exists() ? s.data() : {})));
F.saveTreeAccess = d => setDoc(doc(db, "config", "treeAccess"), d);
F.setGvMods = (id, gvMods) => updateDoc(doc(db, "merchants", id), { gvMods });
F.watchVisibility = cb => W(() => snap(doc(db, "config", "visibility"), s => cb(s.exists() ? s.data() : {})));
F.saveVisibility = d => setDoc(doc(db, "config", "visibility"), d);
F.addApplication = async a => {
  const u = auth.currentUser;
  if (!u) { const e = new Error("No hay una sesión autenticada para enviar la solicitud"); e.code = "golosa/anonymous-auth-required"; throw e; }
  return addDoc(collection(db, "applications"), Object.assign({}, a, { applicantUid: u.uid, status: "pending", createdAt: Date.now() }));
};
// --- Cuentas temporales por entrega (payLinks) ---
const PL = (id, ...p) => doc(db, "payLinks", id, ...p);
const newCode = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
F.payWatch = (field, id, cb, fail) => {
  const participantField = field === "riderId" ? "riderUid" : "merchantUid";
  const participantUid = auth.currentUser?.uid || "";
  return onSnapshot(query(collection(db, "payLinks"), where(participantField, "==", participantUid), where("closed", "==", false)), s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), fail);
};
F.payOpen = async (o, rid, name, accounts) => {
  const s = await getDoc(PL(o.id));
  const rider = await getDoc(doc(db, "riders", rid));
  const merchant = await getDoc(doc(db, "merchants", o.merchantId));
  const riderUid = scope.role === "rider" ? auth.currentUser?.uid || "" : rider.exists() ? rider.data().uid || "" : "";
  const merchantUid = merchant.exists() ? merchant.data().ownerUid || "" : "";
  if (!riderUid || !merchantUid) throw new Error("No se pudieron verificar los participantes del pago");
  if (!s.exists() || s.data().riderId !== rid) await setDoc(PL(o.id), {
    riderId: rid, riderUid, riderName: name || "Repartidor",
    merchantId: o.merchantId, merchantUid, riderOk: false, storeOk: false, closed: false, at: Date.now()
  });
  await setDoc(PL(o.id, "accounts", rid), { accounts: accounts || [] });
};
F.payCode = async (id, key) => {
  const r = PL(id, "codes", key), s = await getDoc(r);
  if (s.exists()) return s.data().code;
  const code = newCode(); await setDoc(r, { code }); return code;
};
F.payOther = async (l, kind) => {
  const s = await getDoc(kind === "rider" ? doc(db, "merchants", l.merchantId) : PL(l.id, "accounts", l.riderId));
  return (s.exists() && s.data().accounts) || [];
};
// who = lado que queda saldado; code = código del que recibió el dinero
F.paySettle = (id, who, code) => runTransaction(db, async t => {
  const d = (await t.get(PL(id))).data(), f = { [who + "Ok"]: true };
  f.closed = who === "rider" ? d.storeOk : d.riderOk;
  if (code) f[who + "Try"] = code;
  t.update(PL(id), f);
});
F.addChat = async m => {
  // La sesión autenticada y el comercio activo deben coincidir con el emisor.
  const u = auth.currentUser;
  if (!u || !scope.merchantId || scope.role !== "seller") throw new Error("chat-sin-sesion-comercio");
  const rs = await getDoc(doc(db, "userRoles", u.uid));
  if (!rs.exists() || rs.data().role !== "merchant" || rs.data().merchantId !== scope.merchantId) {
    throw new Error("chat-comercio-no-autorizado");
  }
  const buyerMerchantId = String(m && m.buyerMerchantId || "");
  const supplierId = String(m && m.supplierId || "");
  const expectedFrom = scope.merchantId === supplierId ? "supplier" : "buyer";
  const body = String(m && m.text || "").trim().slice(0, 500);
  if (!buyerMerchantId || !supplierId || buyerMerchantId === supplierId ||
      ![buyerMerchantId, supplierId].includes(scope.merchantId) ||
      m.from !== expectedFrom || !body ||
      m.threadId !== buyerMerchantId + "__" + supplierId) {
    throw new Error("chat-datos-invalidos");
  }
  return addDoc(collection(db, "chats"), Object.assign({}, m, {
    buyerMerchantId, supplierId, from: expectedFrom, text: body, senderUid: u.uid, createdAt: Date.now()
  }));
};
F.svcSend = async (mid, cuid, cname, text, photoUrl) => {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) throw new Error("sin-sesion");
  const safeText = window.gxSafeText(text, 500);
  if (!safeText && !photoUrl) throw new Error("mensaje-vacio");
  if (photoUrl && /^data:/i.test(photoUrl)) throw new Error("La foto debe estar guardada en Firebase Storage");
  const merchantSnapshot = await getDoc(doc(db, "merchants", mid));
  const merchantUid = merchantSnapshot.exists() ? merchantSnapshot.data().ownerUid : "";
  if (!merchantUid) throw new Error("comercio-sin-propietario");
  const threadId = mid + "__" + cuid, mine = u.uid === cuid;
  await addDoc(collection(db, "serviceMessages"), { threadId, merchantId: mid, merchantUid, customerUid: cuid, customerName: window.gxSafeText(cname || "Cliente", 80), from: mine ? "customer" : "merchant", text: safeText, senderUid: u.uid, createdAt: Date.now(), ...(photoUrl ? { photoUrl } : {}) });
};
F.svcWatch = (field, value, cb, fail) => onSnapshot(query(collection(db, "serviceMessages"), where(field, "==", value), orderBy("createdAt")), q => cb(q.docs.map(d => Object.assign({ id: d.id }, d.data()))), fail);
F.watchChats = cb => W(() => {
  const q = collection(db, "chats"), srt = l => cb(l.sort((a, b) => a.createdAt - b.createdAt));
  if (scope.role === "seller" && scope.merchantId) return multiLim(["supplierId", "buyerMerchantId"].map(k => { const w = where(k, "==", scope.merchantId); return [query(q, w, ...last("createdAt", LIM.chats)), query(q, w)]; }), srt, false);
  cb([]); return NOOP;
});
F.addQuote = async q => {
  const u = auth.currentUser;
  if (!u || !scope.merchantId || scope.role !== "seller") throw new Error("quote-sin-sesion-comercio");
  const rs = await getDoc(doc(db, "userRoles", u.uid));
  if (!rs.exists() || rs.data().role !== "merchant" || rs.data().merchantId !== scope.merchantId) {
    throw new Error("quote-comercio-no-autorizado");
  }
  const buyerMerchantId = String(q && q.buyerMerchantId || "");
  const supplierId = String(q && q.supplierId || "");
  const qty = Number(q && q.qty), listPrice = Number(q && q.listPrice);
  if (buyerMerchantId !== scope.merchantId || !supplierId || supplierId === buyerMerchantId ||
      q.buyerUid !== u.uid || !(qty > 0) || !(listPrice >= 0) ||
      !q.productId || !q.productName) throw new Error("quote-datos-invalidos");
  return addDoc(collection(db, "quotes"), Object.assign({}, q, {
    buyerMerchantId, supplierId, qty, listPrice, status: "open", createdAt: Date.now()
  }));
};
F.updateQuote = (id, d) => updateDoc(doc(db, "quotes", id), d);
F.watchQuotes = cb => W(() => {
  const q = collection(db, "quotes"), srt = l => cb(l.sort((a, b) => b.createdAt - a.createdAt));
  if (scope.role === "seller" && scope.merchantId) return multiLim(["supplierId", "buyerMerchantId"].map(k => { const w = where(k, "==", scope.merchantId); return [query(q, w, ...last("createdAt", LIM.quotes)), query(q, w)]; }), srt, false);
  if (!openScope()) { cb([]); return NOOP; }
  return lim(query(q, ...last("createdAt", LIM.quotes)), q, s => srt(toList(s)));
});
F.getApplication = async id => { const x = await getDoc(doc(db, "applications", id)); return x.exists() ? { id: x.id, ...x.data() } : null; };
F.updateApplication = (id, d) => updateDoc(doc(db, "applications", id), d);
F.watchApplications = cb => W(() => { if (!openScope()) { cb([]); return NOOP; } const a = collection(db, "applications"); return lim(query(a, ...last("createdAt", LIM.applications)), a, s => cb(toList(s).sort((a, b) => b.createdAt - a.createdAt))); });
// --- GOLOSA LOGÍSTICA: solicitudes, ofertas, contratos y ubicación privada ---
F.freightPublish = d => addDoc(collection(db, "freightRequests"), d);
F.freightOffer = d => addDoc(collection(db, "freightOffers"), d);
F.freightLoad = async () => {
  const uid = F.uid(), role = scope.role;
  const uniq = (...snaps) => {
    const m = new Map();
    snaps.forEach(s => s && s.docs.forEach(d => m.set(d.id, { id:d.id, ...d.data() })));
    return [...m.values()];
  };
  let requests = [], offers = [], contracts = [];
  if (role === "admin") {
    const [rq, of, ct] = await Promise.all([
      getDocs(collection(db, "freightRequests")),
      getDocs(collection(db, "freightOffers")),
      getDocs(collection(db, "freightContracts"))
    ]);
    requests = toList(rq); offers = toList(of); contracts = toList(ct);
  } else {
    const merchantSnap = scope.merchantId
      ? await getDoc(doc(db, "merchants", scope.merchantId)) : null;
    const merchant = merchantSnap && merchantSnap.exists() ? merchantSnap.data() : {};
    const rq = collection(db, "freightRequests");
    const requestQueries = [
      getDocs(query(rq, where("ownerUid", "==", uid))),
      getDocs(query(rq, where("recipientUid", "==", uid)))
    ];
    // Consultas segmentadas por alcance para que los filtros coincidan con las reglas.
    if (scope.role === "seller") {
      requestQueries.push(getDocs(query(rq, where("status", "==", "open"), where("audience", "==", "national"))).catch(() => ({ docs: [] })));
      if (merchant.department) {
        requestQueries.push(getDocs(query(rq, where("status", "==", "open"), where("audience", "==", "departmental"), where("department", "==", merchant.department))).catch(() => ({ docs: [] })));
        if (merchant.municipality) {
          requestQueries.push(getDocs(query(rq, where("status", "==", "open"), where("audience", "==", "municipal"), where("department", "==", merchant.department), where("municipality", "==", merchant.municipality))).catch(() => ({ docs: [] })));
          if (merchant.zone) requestQueries.push(getDocs(query(rq, where("status", "==", "open"), where("audience", "==", "local"), where("department", "==", merchant.department), where("municipality", "==", merchant.municipality), where("zone", "==", merchant.zone))).catch(() => ({ docs: [] })));
        }
      }
    }
    const [rSnaps, o1, o2, c1, c2, c3] = await Promise.all([
      Promise.all(requestQueries),
      getDocs(query(collection(db, "freightOffers"), where("ownerUid", "==", uid))),
      getDocs(query(collection(db, "freightOffers"), where("carrierUid", "==", uid))),
      getDocs(query(collection(db, "freightContracts"), where("ownerUid", "==", uid))),
      getDocs(query(collection(db, "freightContracts"), where("carrierUid", "==", uid))),
      getDocs(query(collection(db, "freightContracts"), where("recipientUid", "==", uid)))
    ]);
    requests = uniq(...rSnaps);
    offers = uniq(o1, o2);
    contracts = uniq(c1, c2, c3);
  }
  for (const c of contracts) {
    if (c.status === "active") {
      try {
        const gps = await getDoc(doc(db, "freightTracking", c.id));
        if (gps.exists()) c.lastGps = gps.data();
      } catch (e) {}
    }
  }
  return { requests, offers, contracts };
};
F.freightAccept = async o => {
  const uid = F.uid();
  const requestRef = doc(db, "freightRequests", o.requestId);
  const offerRef = doc(db, "freightOffers", o.id);
  const contractRef = doc(collection(db, "freightContracts"));
  await runTransaction(db, async tx => {
    const [requestSnap, offerSnap] = await Promise.all([tx.get(requestRef), tx.get(offerRef)]);
    if (!requestSnap.exists() || !offerSnap.exists()) throw new Error("La solicitud u oferta ya no existe");
    const r = requestSnap.data(), offer = offerSnap.data();
    if (r.ownerUid !== uid || offer.ownerUid !== uid) throw new Error("Solo el remitente puede aceptar");
    if (r.status !== "open" || offer.status !== "pending") throw new Error("La carga u oferta ya fue tomada");
    if (offer.requestId !== o.requestId || offer.carrierUid !== o.carrierUid) throw new Error("La oferta no corresponde a esta carga");
    const now = Date.now();
    tx.set(contractRef, {
      requestId:o.requestId, offerId:o.id, title:r.title || o.requestTitle || "Servicio de transporte",
      ownerUid:r.ownerUid, carrierUid:offer.carrierUid,
      recipientUid:r.recipientUid || "",
      ownerMerchantId:r.ownerMerchantId || "", carrierMerchantId:offer.carrierMerchantId || "",
      finalPrice:Number(offer.price), status:"active",
      origin:r.origin || "", destination:r.destination || "",
      department:r.department || "", municipality:r.municipality || "", zone:r.zone || "",
      acceptedAt:now, createdAt:now
    });
    tx.update(offerRef, {status:"accepted", contractId:contractRef.id, acceptedAt:now});
    tx.update(requestRef, {status:"contracted", contractId:contractRef.id, updatedAt:now});
  });
  return contractRef.id;
};
F.freightGps = (id, p) => setDoc(doc(db, "freightTracking", id), p);
F.freightFinish = async id => { await updateDoc(doc(db, "freightContracts", id), {status:"delivered", deliveredAt:Date.now()}); await deleteDoc(doc(db, "freightTracking", id)); };


// --- Seguridad sin Cloud Functions ---
F.sendCustomerReset = async key => {
  const d = new TextEncoder().encode('golosa-customer-login:' + key);
  const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map(b => b.toString(16).padStart(2, '0')).join('');
  const s = await getDoc(doc(db, "customerLogins", hex));
  if (!s.exists() || !s.data().authEmail) return false;
  await sendPasswordResetEmail(auth, s.data().authEmail); return true;
};
F.setDeliveryCode = (id, code) => setDoc(doc(db, "deliveryCodes", id), { code, custUid: auth.currentUser.uid });
F.addOrder = async o => {
  const ref = doc(collection(db, "orders")), b = writeBatch(db);
  let code = ""; try { code = localStorage.getItem("golosa_dc_" + o.createdAt) || ""; } catch (e) {}
  b.set(ref, code ? { ...o, codeDoc: true } : o);
  if (code) b.set(doc(db, "deliveryCodes", ref.id), { code, custUid: auth.currentUser.uid });
  await b.commit(); return ref;
};
const OFFER = ["merchantId","merchantName","merchantZone","merchantLat","merchantLng","status","items","total","riderPay","createdAt","confirmedAt","readyAt","prepMinutes","etaAt","wholesale"];
const putOffer = async (id, d) => {
  if (d.status !== "confirmed" || d.riderId) return deleteDoc(doc(db, "orderOffers", id));
  const p = { customerName: "un cliente", address: "Se muestra al aceptar" };
  OFFER.forEach(k => { if (d[k] !== undefined) p[k] = d[k]; });
  p.cityKey = await cityOf("merchants", d.merchantId);
  return setDoc(doc(db, "orderOffers", id), p);
};
const syncOffer = async id => {
  if (scope.role !== "seller" && scope.role !== "admin") return;
  try { const s = await getDoc(doc(db, "orders", id)); if (s.exists()) await putOffer(id, s.data()); } catch (e) { console.warn("orderOffers", e); }
};
const _upd = F.updateOrder, _st = F.setOrderStatus;
F.updateOrder = async (id, f) => { await _upd(id, f); if (["status","riderId","riderPay","prepMinutes"].some(k => k in f)) await syncOffer(id); };
F.setOrderStatus = async (id, s, by) => { await _st(id, s, by); await syncOffer(id); };
F.acceptOrder = async (id, f) => {
  try { await updateDoc(doc(db, "orders", id), f); } catch (e) { if (e.code === "permission-denied") throw new Error("tomado"); throw e; }
  try { await deleteDoc(doc(db, "orderOffers", id)); } catch (e) {}
};
const _prod = F.saveMerchantProduct;
F.saveMerchantProduct = async (id, data) => {
  if (data.merchantId && !data.audience) {
    const m = await getDoc(doc(db, "merchants", data.merchantId));
    data = { ...data, audience: (m.exists() && m.data().audience) || "public" };
    if (scope.role === "admin" && !data.approval) data.approval = "approved";
  }
  return _prod(id, data);
};
F.migrateSecurity = async () => {
  const flag = doc(db, "config", "securityMigration");
  if ((await getDoc(flag)).exists()) return;
  for (const d of (await getDocs(collection(db, "merchantProducts"))).docs) if (!d.data().approval) await updateDoc(d.ref, { approval: "approved" });
  for (const d of (await getDocs(query(collection(db, "orders"), where("status", "==", "confirmed")))).docs) await putOffer(d.id, d.data());
  await setDoc(flag, { at: Date.now() });
};

// Antes de cualquier lectura/escritura puntual, asegura que haya una sesión (anónima para clientes).
Object.keys(F).forEach(k => {
  const f = F[k];
  if (typeof f === "function" && !/^(watch|setScope|getScope|uid|currentEmail|isAdminUid|ensureAnon|loginStaff|myRole|signOutUser|createAccess|changeMyPassword|setFirstPassword|googleSign|api$)/.test(k)) F[k] = (...a) => ensureAnon().then(() => f(...a));
});

// Límite de espera: sin él, una conexión colgada deja los botones bloqueados para siempre.
["createAccess","bindRole","deleteRole","addRider","saveMerchant","saveMerchantPrivate","updateApplication","migrate"].forEach(k => {
  const f = F[k]; if (typeof f !== "function") return;
  F[k] = (...a) => {
    let t; const limit = new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error("Sin respuesta del servidor"), { code: "golosa/timeout" })), k === "migrate" ? 120000 : 25000); });
    return Promise.race([f(...a), limit]).finally(() => clearTimeout(t));
  };
});

// Sin conexión, Firestore deja la escritura en cola y la promesa no responde: se rechaza antes de intentarlo.
["addOrder","addProof","setOrderStatus","updateOrder","acceptOrder","saveMerchant","saveMerchantProduct","deleteMerchantProduct","saveMerchantPrivate","addPayment","addSupportMsg","setConfig","publishMenu","addPhotoRequest","addChat","addQuote","updateQuote","addApplication","updateApplication","addRider","deleteRider","createAccess","bindRole","deleteRole","freightPublish","freightOffer","freightAccept","freightFinish"].forEach(k => {
  const f = F[k]; if (typeof f !== "function") return;
  F[k] = (...a) => {
    // updateOrder también guarda datos en segundo plano (GPS): solo se bloquean los cambios de estado.
    const background = k === "updateOrder" && !(a[1] && "status" in a[1]);
    if (!navigator.onLine && !background) return Promise.reject(Object.assign(new Error("Sin conexión a Internet"), { code: "golosa/offline" }));
    return f(...a);
  };
});

const FB = window.FB;
function sanitizeInput(value, field) {
  if (typeof value === "string") {
    if (/^data:/i.test(value)) {
      if (!["photo", "photoUrl", "cover", "tempCover", "image", "images", "receipt", "data", "custPhoto", "sellerPhoto", "splash", "photos", "themePhoto", "license", "vehicleDoc", "vehiclePhoto", "works", "fotos"].includes(field)) throw new Error("Las imágenes solo se permiten en campos de imagen");
      return window.gxSafeImageData(value, field === "splash" || field === "themePhoto" ? 250000 : 150000);
    }
    if (/^https?:\/\//i.test(value)) return value;
    return window.gxSafeText(value, 10000);
  }
  if (Array.isArray(value)) return value.map(item => sanitizeInput(item, field));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitizeInput(item, field === "themePhotos" ? "themePhoto" : key)]));
  }
  return value;
}
FB.userDoc = uid => doc(db, "users", uid);
FB.saveUser = (uid, values) => setDoc(doc(db, "users", uid), values, { merge: true });
FB.getUser = async uid => {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};
FB.getConfig = async () => {
  const snapshot = await getDoc(doc(db, "config", "shipping"));
  return snapshot.exists() ? snapshot.data() : null;
};
FB.merchantDoc = id => doc(db, "merchants", id);
FB.getMerchant = async id => {
  const snapshot = await getDoc(doc(db, "merchants", id));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};
FB.listMerchants = async count => toList(await getDocs(query(
  collection(db, "merchants"), where("audience", "==", "public"), limit(count || 200)
))).filter(merchant => merchant.kind !== "wholesale");
FB.checkDuplicate = async (phone, name, municipality) => {
  const user = auth.currentUser;
  if (!user || user.phoneNumber !== phone) throw new Error("La verificación debe usar el teléfono autenticado");
  const profile = await getDoc(doc(db, "users", user.uid));
  const existingBusiness = await getDocs(query(
    collection(db, "merchants"),
    where("name", "==", window.gxSafeText(name, 80)),
    where("municipality", "==", window.gxSafeText(municipality, 120)),
    where("audience", "==", "public"),
    limit(10)
  ));
  return {
    phone: profile.exists(),
    name: existingBusiness.docs.some(snapshot => snapshot.data().ownerUid !== user.uid)
  };
};
FB.savePushSubscription = async subscription => {
  const uid = FB.uid();
  if (!uid) throw new Error("Inicia sesión antes de guardar notificaciones");
  await setDoc(doc(db, "users", uid), { pushSubscription: subscription }, { merge: true });
};
[
  "addOrder", "addApplication", "addSupportMsg", "addReferral", "updateReferral",
  "markFirstOrder", "addOffer", "updateOrder", "setOrderStatus", "addProof",
  "saveMerchant", "saveMerchantProduct", "deleteMerchantProduct", "addPhotoRequest",
  "updatePhotoRequest", "publishMenu", "publishBuild", "saveThemes", "saveThemePhotos",
  "setConfig", "addPayment", "addChat", "addQuote", "updateQuote", "updateApplication",
  "addRider", "updateRider", "updateRiderAuth", "saveUser"
].forEach(name => {
  const original = FB[name];
  if (typeof original !== "function") return;
  FB[name] = (...args) => original(...args.map((argument, index) => sanitizeInput(argument, name === "addProof" && index === 0 ? "data" : name === "saveThemePhotos" ? "themePhotos" : "")));
});
if (typeof FB.addChat === "function") {
  const sendChat = FB.addChat;
  FB.addChat = (...args) => {
    const uid = FB.uid();
    if (!window.gxRateLimit.check("chat:" + uid, 20, 60000)) throw new Error("Espera antes de enviar más mensajes");
    return sendChat(...args);
  };
}
FB.onAuth = callback => onAuthStateChanged(auth, callback);
FB.signOut = () => FB.signOutUser();
FB.raw = {
  auth: compatAuth,
  db: compatDb,
  storage: compatStorage,
  modularAuth: auth,
  modularDb: db,
  app: compatApp,
  storageSdk: getStorage(app)
};
window.dispatchEvent(new Event("fb-ready"));
