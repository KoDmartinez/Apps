/* Hogar compartido para las apps de kodmartinez.github.io/Apps
   - Un "hogar" es un código de 12 caracteres. Quien lo tenga ve y edita los mismos datos.
   - El código se guarda en este navegador y sirve para todas las apps a la vez.
   - Datos en Firestore: hogares/{codigo}/apps/{app}/{coleccion}/{id}
   - Sin hogar, cada app sigue guardando en el propio móvil como siempre. */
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
  const KEY = "kod-hogar";
  const ALFA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O, 1/I/L
  const VALIDO = /^[A-HJKMNP-Z2-9]{12}$/;

  const limpiar = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/[OIL01]/g, "");
  const formato = c => c ? c.match(/.{1,4}/g).join("-") : "";
  function nuevoCodigo() {
    const b = new Uint32Array(12); crypto.getRandomValues(b);
    return [...b].map(n => ALFA[n % ALFA.length]).join("");
  }
  function leer() { try { const c = localStorage.getItem(KEY); return VALIDO.test(c || "") ? c : null; } catch (e) { return null; } }
  function escribir(c) { try { c ? localStorage.setItem(KEY, c) : localStorage.removeItem(KEY); } catch (e) {} }

  // Invitación por enlace: ?hogar=XXXX-XXXX-XXXX
  let invitacion = null;
  try {
    const u = new URL(location.href);
    const p = limpiar(u.searchParams.get("hogar"));
    if (p) {
      u.searchParams.delete("hogar");
      history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
      if (VALIDO.test(p) && p !== leer()) invitacion = p;
    }
  } catch (e) {}

  /* ---------- carga de Firebase ---------- */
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
      if (!auth.currentUser) {
        await Promise.race([auth.signInAnonymously().catch(() => {}), new Promise(r => setTimeout(r, 8000))]);
      }
      return db;
    })();
    return fbListo;
  }

  async function baseDe(app, codigo) {
    const db = await cargarFirebase();
    return db.collection("hogares").doc(codigo).collection("apps").doc(app);
  }

  /* ---------- panel ---------- */
  const CSS = `
  .kh-ov{position:fixed;inset:0;z-index:1000;background:rgba(10,16,14,.5);display:flex;align-items:flex-end;justify-content:center;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
  .kh{background:Canvas;color:CanvasText;color-scheme:light dark;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom,0px));display:grid;gap:14px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
  @media(min-width:640px){.kh-ov{align-items:center}.kh{border-radius:20px}}
  .kh h2{margin:0;font-size:22px;line-height:1.15}
  .kh p{margin:0}
  .kh .kh-s{opacity:.72;font-size:14.5px}
  .kh .kh-box{border:1px solid color-mix(in srgb,CanvasText 18%,transparent);border-radius:14px;padding:14px;display:grid;gap:10px}
  .kh .kh-code{font:700 26px/1.1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;text-align:center;padding:10px;border-radius:12px;background:color-mix(in srgb,var(--kh-ac) 12%,Canvas);user-select:all}
  .kh button{font:inherit;font-weight:700;min-height:46px;border-radius:12px;border:0;padding:0 16px;cursor:pointer}
  .kh .kh-p{background:var(--kh-ac);color:var(--kh-on)}
  .kh .kh-g{background:transparent;color:inherit;border:1.5px solid color-mix(in srgb,CanvasText 30%,transparent)}
  .kh .kh-x{background:transparent;color:#c0392b;border:1.5px solid currentColor}
  .kh button:disabled{opacity:.55;cursor:default}
  .kh input[type=text]{font:600 20px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;width:100%;min-height:48px;border-radius:12px;border:1.5px solid color-mix(in srgb,CanvasText 25%,transparent);padding:8px 12px;background:Canvas;color:inherit}
  .kh label.kh-c{display:flex;gap:10px;align-items:flex-start;font-size:14.5px}
  .kh label.kh-c input{width:20px;height:20px;margin:1px 0 0;accent-color:var(--kh-ac);flex:none}
  .kh .kh-row{display:flex;gap:8px;flex-wrap:wrap}.kh .kh-row button{flex:1 1 auto}
  .kh .kh-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .kh .kh-close{min-height:40px;width:40px;padding:0;font-size:22px;background:transparent;color:inherit;border:1.5px solid color-mix(in srgb,CanvasText 20%,transparent)}
  .kh .kh-msg{font-size:14px;min-height:1em}.kh .kh-msg.err{color:#c0392b}
  .kh :focus-visible{outline:3px solid var(--kh-ac);outline-offset:2px}`;

  function el(html) { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }

  /**
   * opciones:
   *  app: "despensa" | "cuaderno" ...
   *  nombre: texto, "tu despensa"
   *  color, colorTexto: acento del panel
   *  hayLocales(): número de elementos guardados en este móvil
   *  subir(base, aviso): sube los datos del móvil al hogar (base = doc de la app en el hogar)
   */
  function abrirPanel(op, invitado) {
    if (document.querySelector(".kh-ov")) return;
    if (!document.getElementById("kh-css")) { const s = document.createElement("style"); s.id = "kh-css"; s.textContent = CSS; document.head.appendChild(s); }
    const actual = leer();
    const n = (op.hayLocales && op.hayLocales()) || 0;
    const ov = el(`<div class="kh-ov"><div class="kh" role="dialog" aria-modal="true" aria-labelledby="kh-t" style="--kh-ac:${op.color || "#1F57C8"};--kh-on:${op.colorTexto || "#fff"}"></div></div>`);
    const k = ov.firstChild;
    const cerrar = () => ov.remove();
    const cab = t => `<div class="kh-head"><h2 id="kh-t">${t}</h2><button class="kh-close" data-k="cerrar" aria-label="Cerrar">×</button></div>`;

    if (actual && !invitado) {
      const enlace = location.origin + location.pathname + "?hogar=" + formato(actual);
      k.innerHTML = cab("Hogar compartido") + `
        <p class="kh-s">Todo lo que apuntes en ${op.nombre} lo ve quien tenga este código, y al revés. El mismo código vale para todas las apps.</p>
        <div class="kh-code">${formato(actual)}</div>
        <div class="kh-row"><button class="kh-p" data-k="compartir">Enviar invitación</button><button class="kh-g" data-k="copiar">Copiar código</button></div>
        <p class="kh-msg" id="kh-m"></p>
        <div class="kh-box"><p class="kh-s">Si sales del hogar, este móvil vuelve a guardar solo lo suyo, como antes. Los datos compartidos se quedan en el hogar para los demás.</p><button class="kh-x" data-k="salir">Salir del hogar</button></div>`;
      k.addEventListener("click", async e => {
        const b = e.target.closest("[data-k]"); if (!b) return;
        const m = k.querySelector("#kh-m");
        if (b.dataset.k === "cerrar") cerrar();
        if (b.dataset.k === "compartir") {
          const texto = "Únete a mi hogar compartido en " + op.titulo + ". Código: " + formato(actual);
          try { if (navigator.share) { await navigator.share({ title: op.titulo, text: texto, url: enlace }); return; } } catch (er) { if (er && er.name === "AbortError") return; }
          try { await navigator.clipboard.writeText(texto + "\n" + enlace); m.textContent = "Invitación copiada. Pégala en WhatsApp o donde quieras."; } catch (er) { m.textContent = enlace; }
        }
        if (b.dataset.k === "copiar") { try { await navigator.clipboard.writeText(formato(actual)); m.textContent = "Código copiado."; } catch (er) { m.textContent = formato(actual); } }
        if (b.dataset.k === "salir") {
          if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "¿Seguro? Pulsa otra vez"; return; }
          if (op.alSalir) { try { await op.alSalir(); } catch (er) {} }
          escribir(null); location.reload();
        }
      });
    } else {
      const pre = invitado || "";
      k.innerHTML = cab(invitado ? "Te han invitado a un hogar" : "Compartir " + op.nombre) + `
        <p class="kh-s">${invitado ? "Al unirte verás los mismos datos que quien te ha invitado, en esta y en las demás apps." : "Crea un hogar y comparte el código: quien lo tenga verá y editará lo mismo que tú, desde su móvil. El mismo código sirve para todas las apps."}</p>
        ${invitado ? "" : `<div class="kh-box"><b>Crear un hogar nuevo</b>
          ${n ? `<label class="kh-c"><input type="checkbox" id="kh-sub1" checked> Llevar lo que ya tengo en este móvil (${n})</label>` : ""}
          <button class="kh-p" data-k="crear">Crear hogar</button></div>`}
        <div class="kh-box"><b>${invitado ? "Código del hogar" : "Unirme con un código"}</b>
          <input type="text" id="kh-in" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${formato(pre)}" aria-label="Código del hogar">
          ${n ? `<label class="kh-c"><input type="checkbox" id="kh-sub2"> Añadir también lo que tengo en este móvil (${n}). Si no, se queda guardado aquí por si sales del hogar.</label>` : ""}
          <button class="${invitado ? "kh-p" : "kh-g"}" data-k="unir">Unirme</button></div>
        <p class="kh-msg" id="kh-m"></p>`;
      const entrar = async (codigo, subir) => {
        const m = k.querySelector("#kh-m");
        k.querySelectorAll("button").forEach(x => x.disabled = true);
        m.className = "kh-msg"; m.textContent = "Conectando…";
        try {
          const base = await baseDe(op.app, codigo);
          if (subir && op.subir) await op.subir(base, t => m.textContent = t);
          escribir(codigo);
          m.textContent = "Listo."; location.reload();
        } catch (er) {
          console.error(er);
          m.className = "kh-msg err";
          m.textContent = "No se ha podido conectar. Comprueba la conexión a internet y vuelve a intentarlo.";
          k.querySelectorAll("button").forEach(x => x.disabled = false);
        }
      };
      k.addEventListener("click", e => {
        const b = e.target.closest("[data-k]"); if (!b) return;
        if (b.dataset.k === "cerrar") cerrar();
        if (b.dataset.k === "crear") entrar(nuevoCodigo(), !!(k.querySelector("#kh-sub1") || {}).checked);
        if (b.dataset.k === "unir") {
          const c = limpiar(k.querySelector("#kh-in").value);
          if (!VALIDO.test(c)) { const m = k.querySelector("#kh-m"); m.className = "kh-msg err"; m.textContent = "El código tiene 12 letras y números, como K7QX-M2PA-9RTD."; return; }
          entrar(c, !!(k.querySelector("#kh-sub2") || {}).checked);
        }
      });
      k.querySelector("#kh-in").addEventListener("input", e => { const c = limpiar(e.target.value).slice(0, 12); const f = formato(c); if (e.target.value !== f) e.target.value = f; });
    }
    ov.addEventListener("click", e => { if (e.target === ov) cerrar(); });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { cerrar(); document.removeEventListener("keydown", esc); } });
    document.body.appendChild(ov);
    const f = k.querySelector(invitado ? "[data-k=unir]" : "button.kh-p, button"); f && f.focus();
  }

  // Escribe muchos documentos en tandas (máx. 400 por lote)
  async function subirTodo(base, coleccion, docs, aviso, etiqueta) {
    const db = base.firestore;
    for (let i = 0; i < docs.length; i += 400) {
      const lote = db.batch();
      for (const d of docs.slice(i, i + 400)) { const c = { ...d }; delete c.id; lote.set(base.collection(coleccion).doc(String(d.id)), c); }
      await lote.commit();
      if (aviso) aviso(`Subiendo ${etiqueta || ""}… ${Math.min(i + 400, docs.length)} de ${docs.length}`);
    }
  }

  window.KodHogar = {
    codigo: leer,
    formato,
    invitacion: () => invitacion,
    base: app => { const c = leer(); return c ? baseDe(app, c) : Promise.resolve(null); },
    abrirPanel: op => abrirPanel(op, null),
    // Si se ha abierto con un enlace de invitación, muestra el panel para unirse
    revisarInvitacion: op => { if (invitacion) abrirPanel(op, invitacion); },
    subirTodo
  };
})();
