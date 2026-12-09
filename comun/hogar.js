/* Espacios de las apps de kodmartinez.github.io/Apps
   - Cada app tiene siempre un espacio "Personal", guardado solo en este móvil.
   - Además, cada app puede estar en uno o varios "hogares" compartidos (código de 12 caracteres).
     Quien tenga el código ve y edita los mismos datos. Los hogares de cada app son independientes.
   - Se trabaja en un espacio cada vez; cambiar de espacio no borra nada de los demás.
   - Datos de un hogar en Firestore: hogares/{codigo}/apps/{app}/{coleccion}/{id}
     (el nombre del hogar en .../info/datos) */
(function () {
  const FB_VERSION = "13.4.0";
  const CONFIG = {
    apiKey: "AIzaSyCQZMUTXTsQm0fLZtTgph9s1TtY1Iilejs",
    authDomain: "kod-apps.firebaseapp.com",
    projectId: "kod-apps",
    storageBucket: "kod-apps.firebasestorage.app",
    messagingSenderId: "434963902030",
    appId: "1:434963902030:web:e92a6d92dd01739495dd1f"
  };
  const ALFA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O, 1/I/L
  const VALIDO = /^[A-HJKMNP-Z2-9]{12}$/;

  const limpiar = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/[OIL01]/g, "");
  const formato = c => c ? c.match(/.{1,4}/g).join("-") : "";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function nuevoCodigo() {
    const b = new Uint32Array(12); crypto.getRandomValues(b);
    return [...b].map(n => ALFA[n % ALFA.length]).join("");
  }

  /* ---------- lo que recuerda este navegador ---------- */
  // kod-espacios = { apps: { despensa: { hogares: [{c, n}], activo: "CODIGO" | null } } }
  const KEY = "kod-espacios";
  function leerTodo() {
    let d; try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (!d || typeof d !== "object" || !d.apps) d = { apps: {} };
    return d;
  }
  function guardarTodo(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function deApp(app) {
    const d = leerTodo();
    const a = d.apps[app] || { hogares: [], activo: null };
    a.hogares = (a.hogares || []).filter(h => h && VALIDO.test(h.c));
    if (a.activo && !a.hogares.some(h => h.c === a.activo)) a.activo = null;
    return a;
  }
  function cambiarApp(app, fn) { const d = leerTodo(); const a = deApp(app); fn(a); d.apps[app] = a; guardarTodo(d); }
  // versión anterior: un único hogar para todas las apps
  try {
    const viejo = localStorage.getItem("kod-hogar");
    if (viejo && VALIDO.test(viejo)) {
      const d = leerTodo();
      for (const app of ["despensa", "cuaderno"]) {
        const a = d.apps[app] || { hogares: [], activo: null };
        if (!a.hogares.some(h => h.c === viejo)) a.hogares.push({ c: viejo, n: "Hogar" });
        if (!a.activo) a.activo = viejo;
        d.apps[app] = a;
      }
      guardarTodo(d); localStorage.removeItem("kod-hogar");
    }
  } catch (e) {}

  // Invitación por enlace: ?hogar=XXXX-XXXX-XXXX
  let invitacion = null;
  try {
    const u = new URL(location.href);
    const p = limpiar(u.searchParams.get("hogar"));
    if (p) {
      u.searchParams.delete("hogar");
      history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
      if (VALIDO.test(p)) invitacion = p;
    }
  } catch (e) {}

  /* ---------- Firebase ---------- */
  function script(src) {
    return new Promise((ok, ko) => {
      const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error("No se pudo cargar " + src));
      document.head.appendChild(s);
    });
  }
  let fbListo = null;
  function cargarFirebase() {
    if (!fbListo) fbListo = (async () => {
      const base = "https://www.gstatic.com/firebasejs/" + FB_VERSION + "/";
      await script(base + "firebase-app-compat.js");
      await Promise.all([script(base + "firebase-auth-compat.js"), script(base + "firebase-firestore-compat.js")]);
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CONFIG);
      const db = app.firestore();
      try { await db.enablePersistence({ synchronizeTabs: true }); } catch (e) {} // sin conexión: guarda en el móvil y sincroniza al volver
      const auth = app.auth();
      await new Promise(r => { const off = auth.onAuthStateChanged(() => { off(); r(); }); });
      if (!auth.currentUser) await Promise.race([auth.signInAnonymously().catch(() => {}), new Promise(r => setTimeout(r, 8000))]);
      return db;
    })();
    fbListo.catch(() => { fbListo = null; });
    return fbListo;
  }
  async function baseDe(app, codigo) {
    const db = await cargarFirebase();
    return db.collection("hogares").doc(codigo).collection("apps").doc(app);
  }
  const conTiempo = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error("tiempo")), ms))]);
  async function nombreRemoto(app, codigo) {
    try { const b = await baseDe(app, codigo); const d = await conTiempo(b.collection("info").doc("datos").get(), 8000); return d.exists ? String(d.data().nombre || "") : ""; }
    catch (e) { return ""; }
  }

  /* ---------- panel ---------- */
  const CSS = `
  .kh-ov{position:fixed;inset:0;z-index:1000;background:rgba(10,16,14,.5);display:flex;align-items:flex-end;justify-content:center;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
  .kh{background:Canvas;color:CanvasText;color-scheme:light dark;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom,0px));display:grid;gap:14px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
  @media(min-width:640px){.kh-ov{align-items:center}.kh{border-radius:20px}}
  .kh h2{margin:0;font-size:22px;line-height:1.15}
  .kh h3{margin:0;font-size:16px}
  .kh p{margin:0}
  .kh .kh-s{opacity:.72;font-size:14.5px}
  .kh .kh-box{border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:14px;padding:14px;display:grid;gap:10px}
  .kh .kh-esp{display:grid;gap:8px}
  .kh .kh-it{border:1.5px solid color-mix(in srgb,CanvasText 16%,transparent);border-radius:14px;padding:12px;display:grid;gap:10px}
  .kh .kh-it.on{border-color:var(--kh-ac);background:color-mix(in srgb,var(--kh-ac) 8%,Canvas)}
  .kh .kh-top{display:flex;gap:10px;align-items:center;justify-content:space-between}
  .kh .kh-top b{display:block;line-height:1.2}
  .kh .kh-top small{opacity:.7;font-size:13px;font-family:ui-monospace,Menlo,Consolas,monospace}
  .kh .kh-tag{font-size:12.5px;font-weight:700;padding:3px 10px;border-radius:99px;background:var(--kh-ac);color:var(--kh-on);white-space:nowrap}
  .kh .kh-code{font:700 24px/1.1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;text-align:center;padding:10px;border-radius:12px;background:color-mix(in srgb,var(--kh-ac) 12%,Canvas);user-select:all}
  .kh button{font:inherit;font-weight:700;min-height:44px;border-radius:12px;border:0;padding:0 14px;cursor:pointer}
  .kh .kh-p{background:var(--kh-ac);color:var(--kh-on)}
  .kh .kh-g{background:transparent;color:inherit;border:1.5px solid color-mix(in srgb,CanvasText 30%,transparent)}
  .kh .kh-x{background:transparent;color:#c0392b;border:1.5px solid currentColor}
  .kh .kh-chip{min-height:38px;border-radius:99px;font-size:14px}
  .kh button:disabled{opacity:.55;cursor:default}
  .kh input[type=text]{font:inherit;width:100%;min-height:46px;border-radius:12px;border:1.5px solid color-mix(in srgb,CanvasText 25%,transparent);padding:8px 12px;background:Canvas;color:inherit}
  .kh input.kh-cod{font:600 19px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase}
  .kh label.kh-c{display:flex;gap:10px;align-items:flex-start;font-size:14.5px}
  .kh label.kh-c input{width:20px;height:20px;margin:1px 0 0;accent-color:var(--kh-ac);flex:none}
  .kh .kh-row{display:flex;gap:8px;flex-wrap:wrap}.kh .kh-row button{flex:1 1 auto}
  .kh .kh-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .kh .kh-close{min-height:40px;width:40px;padding:0;font-size:22px;background:transparent;color:inherit;border:1.5px solid color-mix(in srgb,CanvasText 20%,transparent)}
  .kh .kh-msg{font-size:14px;min-height:1em}.kh .kh-msg.err{color:#c0392b}
  .kh :focus-visible{outline:3px solid var(--kh-ac);outline-offset:2px}`;

  function el(html) { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }

  /**
   * op:
   *  app: "despensa" | "cuaderno" ...      titulo: "Mi Despensa"
   *  color, colorTexto: acento del panel
   *  hayLocales(): cuántos elementos hay en el espacio personal
   *  subir(base, aviso): copia el espacio personal al hogar (base = doc de la app en el hogar)
   */
  function abrirPanel(op, invitado) {
    if (document.querySelector(".kh-ov")) return;
    if (!document.getElementById("kh-css")) { const s = document.createElement("style"); s.id = "kh-css"; s.textContent = CSS; document.head.appendChild(s); }
    const ov = el(`<div class="kh-ov"><div class="kh" role="dialog" aria-modal="true" aria-labelledby="kh-t" style="--kh-ac:${op.color || "#1F57C8"};--kh-on:${op.colorTexto || "#fff"}"></div></div>`);
    const k = ov.firstChild;
    const cerrar = () => { ov.remove(); document.removeEventListener("keydown", teclaEsc); };
    const teclaEsc = e => { if (e.key === "Escape") cerrar(); };
    const msg = (t, err) => { const m = k.querySelector("#kh-m"); if (m) { m.textContent = t; m.className = "kh-msg" + (err ? " err" : ""); } };
    const ocupado = si => k.querySelectorAll("button,input").forEach(x => { if (!x.classList.contains("kh-close")) x.disabled = si; });
    const recargar = () => location.reload();
    let abierto = null; // hogar con detalles desplegados

    async function entrar(codigo, nombre, copiar, nuevo) {
      ocupado(true); msg("Conectando…");
      try {
        const base = await baseDe(op.app, codigo);
        if (nuevo) await conTiempo(base.collection("info").doc("datos").set({ nombre, creado: new Date().toISOString() }), 15000);
        else if (!nombre) nombre = (await nombreRemoto(op.app, codigo)) || "Hogar";
        if (copiar && op.subir) await op.subir(base, t => msg(t));
        cambiarApp(op.app, a => { if (!a.hogares.some(h => h.c === codigo)) a.hogares.push({ c: codigo, n: nombre }); a.activo = codigo; });
        msg("Listo."); recargar();
      } catch (er) {
        console.error(er);
        ocupado(false);
        msg(er && er.code === "permission-denied" ? "El hogar no admite conexiones. Revisa las reglas de Firebase." : "No se ha podido conectar. Comprueba la conexión a internet y vuelve a intentarlo.", true);
      }
    }

    function pintar() {
      const a = deApp(op.app);
      const n = (op.hayLocales && op.hayLocales()) || 0;
      if (invitado) {
        const ya = a.hogares.find(h => h.c === invitado);
        k.innerHTML = `<div class="kh-head"><h2 id="kh-t">Te han invitado a un hogar</h2><button class="kh-close" data-k="cerrar" aria-label="Cerrar">×</button></div>
          <div class="kh-code" id="kh-inv">${formato(invitado)}</div>
          <p class="kh-s">${ya ? "Ya estás en este hogar." : `Al unirte verás los mismos datos que quien te ha invitado. Tu espacio personal no cambia: podrás volver a él cuando quieras.`}</p>
          ${ya ? "" : (n ? `<label class="kh-c"><input type="checkbox" id="kh-cp"> Copiar también lo de mi espacio personal (${n})</label>` : "")}
          <div class="kh-row"><button class="kh-p" data-k="${ya ? "usar" : "unirInv"}" data-c="${invitado}">${ya ? "Ir a este hogar" : "Unirme"}</button><button class="kh-g" data-k="cerrar">Ahora no</button></div>
          <p class="kh-msg" id="kh-m"></p>`;
        if (!ya) nombreRemoto(op.app, invitado).then(nm => { const e = k.querySelector("#kh-inv"); if (nm && e) e.innerHTML = `${esc(nm)}<div style="font-size:15px;opacity:.7;margin-top:4px">${formato(invitado)}</div>`; });
        return;
      }
      // hogares de otras apps que aún no están en esta
      const otras = []; const vistos = new Set(a.hogares.map(h => h.c));
      for (const [app, v] of Object.entries(leerTodo().apps)) if (app !== op.app) for (const h of (v.hogares || [])) if (VALIDO.test(h.c) && !vistos.has(h.c)) { vistos.add(h.c); otras.push(h); }
      const item = h => {
        const on = a.activo === h.c, ab = abierto === h.c;
        const enlace = location.origin + location.pathname + "?hogar=" + formato(h.c);
        return `<div class="kh-it ${on ? "on" : ""}">
          <div class="kh-top"><div><b>${esc(h.n || "Hogar")}</b><small>${formato(h.c)}</small></div>
            ${on ? `<span class="kh-tag">En uso</span>` : `<button class="kh-g" data-k="usar" data-c="${h.c}">Usar</button>`}</div>
          ${ab ? `<div class="kh-row"><button class="kh-p" data-k="invitar" data-c="${h.c}" data-u="${esc(enlace)}">Enviar invitación</button><button class="kh-g" data-k="copiar" data-c="${h.c}">Copiar código</button></div>
            <button class="kh-x" data-k="salir" data-c="${h.c}">Salir de este hogar</button>
            <p class="kh-s" style="font-size:13.5px">Al salir dejas de verlo en este móvil. Los datos se quedan en el hogar para los demás y puedes volver a entrar con el código.</p>`
            : `<button class="kh-g" data-k="ver" data-c="${h.c}" style="min-height:38px">Invitar o salir…</button>`}
        </div>`;
      };
      k.innerHTML = `<div class="kh-head"><h2 id="kh-t">Espacios de ${esc(op.titulo)}</h2><button class="kh-close" data-k="cerrar" aria-label="Cerrar">×</button></div>
        <p class="kh-s">Tu espacio personal se guarda solo en este móvil y nunca se mezcla con los demás. Los hogares son espacios compartidos: cada uno tiene sus propios datos.</p>
        <div class="kh-esp">
          <div class="kh-it ${a.activo ? "" : "on"}"><div class="kh-top"><div><b>Personal</b><small style="font-family:inherit">Solo en este móvil${n ? ` · ${n}` : ""}</small></div>
            ${a.activo ? `<button class="kh-g" data-k="usar" data-c="">Usar</button>` : `<span class="kh-tag">En uso</span>`}</div></div>
          ${a.hogares.map(item).join("")}
        </div>
        <p class="kh-msg" id="kh-m"></p>
        <div class="kh-box"><h3>Crear un hogar</h3>
          <input type="text" id="kh-nom" placeholder="Nombre, por ejemplo: Casa" maxlength="40" autocomplete="off" aria-label="Nombre del hogar">
          ${n ? `<label class="kh-c"><input type="checkbox" id="kh-cp1"> Empezar con una copia de mi espacio personal (${n})</label>` : ""}
          <button class="kh-p" data-k="crear">Crear hogar</button></div>
        <div class="kh-box"><h3>Unirme a un hogar</h3>
          ${otras.length ? `<p class="kh-s">De tus otras apps:</p><div class="kh-row">${otras.map(h => `<button class="kh-g kh-chip" data-k="unirOtra" data-c="${h.c}" data-n="${esc(h.n)}">${esc(h.n || "Hogar")}</button>`).join("")}</div><p class="kh-s">O escribe un código:</p>` : ""}
          <input type="text" class="kh-cod" id="kh-in" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código del hogar">
          ${n ? `<label class="kh-c"><input type="checkbox" id="kh-cp2"> Copiar también lo de mi espacio personal (${n})</label>` : ""}
          <button class="kh-g" data-k="unir">Unirme</button></div>`;
      k.querySelector("#kh-in").addEventListener("input", e => { const c = limpiar(e.target.value).slice(0, 12); const f = formato(c); if (e.target.value !== f) e.target.value = f; });
    }

    k.addEventListener("click", async e => {
      const b = e.target.closest("[data-k]"); if (!b || b.disabled) return;
      const c = b.dataset.c, q = id => k.querySelector(id);
      switch (b.dataset.k) {
        case "cerrar": cerrar(); break;
        case "usar": cambiarApp(op.app, a => a.activo = c || null); recargar(); break;
        case "ver": abierto = abierto === c ? null : c; pintar(); break;
        case "invitar": {
          const h = deApp(op.app).hogares.find(x => x.c === c) || {};
          const texto = `Únete a «${h.n || "Hogar"}» en ${op.titulo}. Código: ${formato(c)}`;
          try { if (navigator.share) { await navigator.share({ title: op.titulo, text: texto, url: b.dataset.u }); break; } } catch (er) { if (er && er.name === "AbortError") break; }
          try { await navigator.clipboard.writeText(texto + "\n" + b.dataset.u); msg("Invitación copiada. Pégala en WhatsApp o donde quieras."); } catch (er) { msg(b.dataset.u); }
          break;
        }
        case "copiar": try { await navigator.clipboard.writeText(formato(c)); msg("Código copiado."); } catch (er) { msg(formato(c)); } break;
        case "salir":
          if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "¿Seguro? Pulsa otra vez"; break; }
          { const eraActivo = deApp(op.app).activo === c;
            cambiarApp(op.app, a => { a.hogares = a.hogares.filter(h => h.c !== c); if (a.activo === c) a.activo = null; });
            if (eraActivo) recargar(); else { abierto = null; pintar(); msg("Has salido del hogar."); } }
          break;
        case "crear": {
          const nom = (q("#kh-nom").value || "").trim() || "Hogar";
          entrar(nuevoCodigo(), nom, !!(q("#kh-cp1") || {}).checked, true); break;
        }
        case "unir": {
          const cod = limpiar(q("#kh-in").value);
          if (!VALIDO.test(cod)) { msg("El código tiene 12 letras y números, como K7QX-M2PA-9RTD.", true); break; }
          if (deApp(op.app).hogares.some(h => h.c === cod)) { cambiarApp(op.app, a => a.activo = cod); recargar(); break; }
          entrar(cod, "", !!(q("#kh-cp2") || {}).checked, false); break;
        }
        case "unirOtra": entrar(c, b.dataset.n || "", !!(q("#kh-cp2") || {}).checked, false); break;
        case "unirInv": entrar(c, "", !!(q("#kh-cp") || {}).checked, false); break;
      }
    });
    ov.addEventListener("click", e => { if (e.target === ov) cerrar(); });
    document.addEventListener("keydown", teclaEsc);
    pintar();
    document.body.appendChild(ov);
    const f = k.querySelector("button.kh-p, button"); f && f.focus();
  }

  // Escribe muchos documentos en tandas (máx. 400 por lote)
  async function subirTodo(base, coleccion, docs, aviso, etiqueta) {
    const db = base.firestore;
    for (let i = 0; i < docs.length; i += 400) {
      const lote = db.batch();
      for (const d of docs.slice(i, i + 400)) { const c = { ...d }; delete c.id; lote.set(base.collection(coleccion).doc(String(d.id)), c); }
      await conTiempo(lote.commit(), 60000);
      if (aviso) aviso(`Copiando ${etiqueta || ""}… ${Math.min(i + 400, docs.length)} de ${docs.length}`);
    }
  }

  window.KodHogar = {
    formato,
    /** Espacio en uso de la app: { personal: true } o { personal: false, codigo, nombre } */
    activo(app) {
      const a = deApp(app);
      const h = a.hogares.find(x => x.c === a.activo);
      return h ? { personal: false, codigo: h.c, nombre: h.n || "Hogar" } : { personal: true, nombre: "Personal" };
    },
    base: (app, codigo) => baseDe(app, codigo),
    abrirPanel: op => abrirPanel(op, null),
    // Si se ha abierto con un enlace de invitación, muestra el panel para unirse
    revisarInvitacion: op => { if (invitacion) { const c = invitacion; invitacion = null; abrirPanel(op, c); } },
    // Sale del hogar en uso (p. ej. si ya no existe o no hay permiso) y vuelve a Personal
    volverAPersonal: app => cambiarApp(app, a => a.activo = null),
    subirTodo
  };
})();
