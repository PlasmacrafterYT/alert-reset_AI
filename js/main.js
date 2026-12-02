/* =========================================================
   AlertReset AI – Landing page
   0) Utilidades  1) Menú móvil  2) Enlace activo
   3) Dominio, configuración y métricas  4) Demo interactiva
   5) Panel del gestor  6) Inicio de sesión
   ========================================================= */

const $ = (id) => document.getElementById(id);

/* ---------- 0) Utilidades ---------- */
/* El DOM se construye con el(); si alguna vez se interpola texto en HTML, es obligatorio escapeHTML() */
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k in n && typeof v !== "string") n[k] = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  children.flat().forEach((c) => {
    if (c != null) n.append(c instanceof Node ? c : String(c));
  });
  return n;
}

function iconEl(name, cls = "icon") {
  const NS = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  const u = document.createElementNS(NS, "use");
  u.setAttribute("href", "#ico-" + name);
  s.append(u);
  return s;
}

function cleanText(s) {
  return String(s ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

/* es-ES: coma decimal, igual que en los campos y textos de ayuda */
const fmtSec = (ms) => (ms / 1000).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " s";
const fmtPct = (r) => new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 0 }).format(r);

function parseDecimal(s) {
  const t = String(s).trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

/* Almacenamiento con manejo de errores */
const STORE = { config: "alertreset_config_v1", metrics: "alertreset_metrics_v1" };
const SAVE_FAILED = "No se pudo guardar en este navegador; el cambio se aplica solo mientras la página esté abierta.";
let storageOk = true;
let storageWriteFailed = false;
const storageIssues = [];

function probeStorage() {
  try {
    const k = "__ar_probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
  } catch (e) {
    storageOk = false;
  }
}
function storageGet(key) {
  if (!storageOk) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch (e) {
    storageIssues.push("corrupt");
    return null;
  }
}
function storageSet(key, val) {
  if (!storageOk) return false;
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch (e) {
    return false;
  }
}
function renderStorageNotice() {
  const messages = [];
  if (!storageOk) {
    messages.push("Tu navegador no permite guardar datos locales (modo privado o almacenamiento lleno). La configuración y las métricas funcionarán solo mientras la página esté abierta.");
  } else if (storageWriteFailed) {
    messages.push(SAVE_FAILED);
  }
  if (storageIssues.length) messages.push("Se encontraron datos guardados dañados; se restauraron los valores por defecto.");
  const node = $("storageNotice");
  node.textContent = messages.join(" ");
  node.hidden = messages.length === 0;
}

/* ---------- 1) Menú móvil ---------- */
const navToggle = $("navToggle");
const navMenu = $("navMenu");

function setMenu(open) {
  navMenu.classList.toggle("open", open);
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
}

navToggle.addEventListener("click", () => setMenu(!navMenu.classList.contains("open")));
navMenu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));

/* ---------- 2) Enlace activo según la sección visible ---------- */
const links = [...document.querySelectorAll('.navbar__menu li a[href^="#"]')];

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + entry.target.id));
    });
  },
  { rootMargin: "-40% 0px -55% 0px" }
);
links.forEach((l) => {
  const section = document.querySelector(l.getAttribute("href"));
  if (section) observer.observe(section);
});

/* ---------- 3) Dominio, configuración y métricas ---------- */
const LEVELS = ["bajo", "medio", "alto", "critico"];
const LEVEL_LABEL = { bajo: "Riesgo bajo", medio: "Riesgo medio", alto: "Riesgo alto", critico: "Riesgo crítico" };
const STRATEGIES = {
  estandar: "Advertencia estándar (sin cambios)",
  ruptura: "Ruptura del patrón visual",
  consecuencia: "Ruptura visual + consecuencia explicada",
};
const TYPES = {
  confirmacion: "Confirmación rutinaria",
  permiso: "Permiso del navegador",
  descarga: "Descarga e instalación",
  compartir: "Compartir con externos",
  borrado: "Borrado irreversible",
};
const VARIANTS = ["tradicional", "adaptativa"];
const ROUTINE_IDS = ["guardar", "cookies", "abrir-pdf", "notificaciones"];
const FINAL_IDS = ["compartir-externo", "instalar-programa", "eliminar-carpeta"];
const ROUTINE_ALERTS = 4;
const LIMITS = { fastMin: 300, fastMax: 10000, streakMin: 2, streakMax: ROUTINE_ALERTS, mainMin: 10, mainMax: 160, consMin: 10, consMax: 200, metricsMax: 500 };
const ADAPTED_TITLE = "Esta advertencia es diferente a las anteriores";
const DAY_MS = 24 * 60 * 60 * 1000;

const SCENARIOS = {
  guardar: {
    id: "guardar", name: "Guardar cambios del documento", type: "confirmacion", defaultLevel: "bajo",
    routineText: "¿Deseas guardar los cambios del documento?",
    main: "Vas a sobrescribir la versión anterior del documento.",
    consequence: "La versión anterior se reemplazará y no podrás recuperarla desde aquí.",
    meta: [["Recurso", "tesis_borrador.docx"], ["Reversibilidad", "parcial (historial de versiones)"]],
    cancelLabel: "Cancelar", proceedLabel: "Guardar de todos modos",
    distractors: ["Se creará una copia nueva y la versión anterior quedará intacta.", "El documento se enviará por correo a tu asesor."],
  },
  cookies: {
    id: "cookies", name: "Permitir cookies del sitio", type: "permiso", defaultLevel: "bajo",
    routineText: "¿Permitir que esta página use cookies?",
    main: "Este sitio quiere guardar cookies de seguimiento de terceros.",
    consequence: "Empresas de publicidad podrán seguir tu actividad en otros sitios.",
    meta: [["Destino", "anuncios.example"], ["Reversibilidad", "puedes borrarlas en el navegador"]],
    cancelLabel: "Rechazar", proceedLabel: "Permitir de todos modos",
    distractors: ["Solo se recordará el idioma mientras la pestaña esté abierta.", "El sitio dejará de mostrar publicidad."],
  },
  "abrir-pdf": {
    id: "abrir-pdf", name: "Abrir PDF descargado", type: "descarga", defaultLevel: "medio",
    routineText: "¿Deseas abrir este archivo PDF?",
    main: "Vas a abrir un PDF recibido de un remitente desconocido.",
    consequence: "Si el archivo es malicioso, podría ejecutar código en tu equipo.",
    meta: [["Recurso", "factura_pendiente.pdf"], ["Origen", "correo externo"]],
    cancelLabel: "Cancelar", proceedLabel: "Abrir de todos modos",
    distractors: ["El archivo se analizará y se bloqueará si es peligroso.", "El PDF se abrirá en modo de solo lectura, sin ningún riesgo."],
  },
  notificaciones: {
    id: "notificaciones", name: "Permitir notificaciones", type: "permiso", defaultLevel: "bajo",
    routineText: "¿Permitir notificaciones de este sitio?",
    main: "El sitio podrá enviarte avisos aunque no lo tengas abierto.",
    consequence: "Recibirás avisos en tu escritorio incluso con la pestaña cerrada.",
    meta: [["Reversibilidad", "puedes revocarlo en el navegador"]],
    cancelLabel: "Bloquear", proceedLabel: "Permitir de todos modos",
    distractors: ["Solo verás avisos mientras estés dentro del sitio.", "Recibirás un único correo de confirmación."],
  },
  "compartir-externo": {
    id: "compartir-externo", name: "Compartir informe con destinatario externo", type: "compartir", defaultLevel: "critico",
    routineText: "¿Deseas compartir informe_financiero.xlsx con externo@otraempresa.com?",
    main: "Estás a punto de compartir información con personas externas a la organización.",
    consequence: "Una persona fuera de tu organización tendrá una copia del informe financiero y no podrás retirarla.",
    meta: [["Recurso", "informe_financiero.xlsx"], ["Destinatario", "externo@otraempresa.com"], ["Reversibilidad", "no se puede deshacer una vez enviado"]],
    cancelLabel: "Cancelar envío", proceedLabel: "Enviar de todos modos",
    distractors: ["El informe se guardará solo en tu carpeta personal.", "Se pedirá aprobación a tu jefe antes del envío."],
  },
  "instalar-programa": {
    id: "instalar-programa", name: "Instalar programa descargado", type: "descarga", defaultLevel: "alto",
    routineText: "¿Deseas instalar setup_editor_gratis.exe?",
    main: "Vas a instalar un programa descargado de un sitio no verificado.",
    consequence: "El programa tendrá permisos de administrador y podría instalar software no deseado en tu equipo.",
    meta: [["Recurso", "setup_editor_gratis.exe"], ["Origen", "descargas-gratis.example"], ["Reversibilidad", "difícil si modifica el sistema"]],
    cancelLabel: "Cancelar instalación", proceedLabel: "Instalar de todos modos",
    distractors: ["El programa se ejecutará aislado y no podrá cambiar nada en tu equipo.", "Solo se descargará el instalador, sin ejecutarlo."],
  },
  "eliminar-carpeta": {
    id: "eliminar-carpeta", name: "Eliminar carpeta compartida", type: "borrado", defaultLevel: "critico",
    routineText: "¿Deseas eliminar la carpeta Proyecto_final?",
    main: "Vas a eliminar permanentemente una carpeta compartida.",
    consequence: "La carpeta y sus 48 archivos se borrarán para todo el equipo y no irán a la papelera.",
    meta: [["Recurso", "Proyecto_final (48 archivos)"], ["Reversibilidad", "no se puede deshacer"]],
    cancelLabel: "Cancelar eliminación", proceedLabel: "Eliminar de todos modos",
    distractors: ["La carpeta se moverá a la papelera durante 30 días.", "Solo dejarás de verla tú; el equipo la conservará."],
  },
};
const SCENARIO_IDS = Object.keys(SCENARIOS);

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isIntIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isHighRisk = (level) => level === "alto" || level === "critico";

/* --- Configuración (fuente de verdad: la lee la demo y la edita el panel) --- */
const DEFAULT_CONFIG = {
  version: 1,
  thresholds: { fastMs: 1500, streak: 3 },
  levels: Object.fromEntries(SCENARIO_IDS.map((id) => [id, SCENARIOS[id].defaultLevel])),
  micro: { "compartir-externo": true, "instalar-programa": true, "eliminar-carpeta": false, guardar: false, cookies: false, "abrir-pdf": false, notificaciones: false },
  strategies: {
    bajo: { strategy: "estandar", onlyIfHabituation: false },
    medio: { strategy: "estandar", onlyIfHabituation: false },
    alto: { strategy: "consecuencia", onlyIfHabituation: true },
    critico: { strategy: "consecuencia", onlyIfHabituation: true },
  },
  messages: {}, // textos publicados { id: { main, consequence } }
};
let config;

const cloneDefaults = () => JSON.parse(JSON.stringify(DEFAULT_CONFIG));
const validLength = (text, min, max) => text.length >= min && text.length <= max;

function normalizeConfig(raw) {
  const out = cloneDefaults();
  if (raw === null) return out;
  if (!isObject(raw)) {
    storageIssues.push("corrupt");
    return out;
  }
  const th = isObject(raw.thresholds) ? raw.thresholds : {};
  if (isIntIn(th.fastMs, LIMITS.fastMin, LIMITS.fastMax)) out.thresholds.fastMs = th.fastMs;
  if (isIntIn(th.streak, LIMITS.streakMin, LIMITS.streakMax)) out.thresholds.streak = th.streak;

  SCENARIO_IDS.forEach((id) => {
    if (LEVELS.includes(raw.levels?.[id])) out.levels[id] = raw.levels[id];
    if (typeof raw.micro?.[id] === "boolean") out.micro[id] = raw.micro[id];
    const msg = raw.messages?.[id];
    if (isObject(msg) && typeof msg.main === "string" && typeof msg.consequence === "string") {
      const main = cleanText(msg.main);
      const consequence = cleanText(msg.consequence);
      if (validLength(main, LIMITS.mainMin, LIMITS.mainMax) && validLength(consequence, LIMITS.consMin, LIMITS.consMax)) {
        out.messages[id] = { main, consequence };
      }
    }
  });
  LEVELS.forEach((level) => {
    const rule = raw.strategies?.[level];
    if (typeof rule?.strategy === "string" && has(STRATEGIES, rule.strategy)) out.strategies[level].strategy = rule.strategy;
    if (typeof rule?.onlyIfHabituation === "boolean") out.strategies[level].onlyIfHabituation = rule.onlyIfHabituation;
  });
  return out;
}
const loadConfig = () => normalizeConfig(storageGet(STORE.config));
const saveConfig = () => storageSet(STORE.config, config);

function msgFor(id) {
  return {
    main: config.messages[id]?.main || SCENARIOS[id].main,
    consequence: config.messages[id]?.consequence || SCENARIOS[id].consequence,
  };
}

/* --- Decisión de presentación (HU33, HU35, HU37) --- */
function resolvePresentation(id, variant, habituated) {
  const level = config.levels[id];
  if (variant === "tradicional") return { level, strategy: "estandar", adapted: false, micro: false, conditionsMet: false };
  const rule = config.strategies[level];
  const conditionsMet = !rule.onlyIfHabituation || habituated;
  const strategy = conditionsMet ? rule.strategy : "estandar";
  const adapted = strategy !== "estandar";
  const micro = adapted && isHighRisk(level) && config.micro[id] === true;
  return { level, strategy, adapted, micro, conditionsMet };
}

function microStatus(id, level = config.levels[id], enabled = config.micro[id]) {
  if (!enabled) return "Desactivada";
  return isHighRisk(level) ? "Activa" : "Inactiva: requiere riesgo alto o crítico";
}

function buildAlertModel(id, pres, opts = {}) {
  const scenario = SCENARIOS[id];
  if (!pres.adapted) {
    return {
      level: pres.level, adapted: false, title: "Confirmación", text: scenario.routineText,
      consequence: null, reason: null, meta: [], cancelLabel: "Cancelar", acceptLabel: "Aceptar", micro: false,
    };
  }
  const msg = opts.override || msgFor(id);
  const showConsequence = pres.strategy === "consecuencia" || pres.micro;
  const levelText = LEVEL_LABEL[pres.level].toLowerCase();
  const needsHabituation = config.strategies[pres.level].onlyIfHabituation && opts.habituated;
  const reason = needsHabituation
    ? `¿Por qué ves esto? Detectamos ${opts.streak} respuestas rápidas seguidas (menos de ${fmtSec(config.thresholds.fastMs)}) y esta acción tiene ${levelText}.`
    : `¿Por qué ves esto? Esta acción tiene ${levelText} y la política configurada muestra esta advertencia siempre.`;
  return {
    level: pres.level, adapted: true, title: ADAPTED_TITLE, text: msg.main,
    consequence: showConsequence ? msg.consequence : null,
    reason,
    meta: showConsequence ? scenario.meta : [],
    cancelLabel: scenario.cancelLabel,
    acceptLabel: pres.micro ? "Continuar" : scenario.proceedLabel,
    micro: pres.micro,
  };
}

function alertClassName(m) {
  return "alert " + (m.adapted ? "alert--adaptive" : "alert--routine") + " alert--lvl-" + m.level +
    (m.adapted && m.level === "critico" ? " alert--critical" : "") +
    (m.adapted && m.level === "alto" ? " alert--high" : "");
}
const badgeContent = (level) => [iconEl(level, "badge__icon"), el("span", { text: LEVEL_LABEL[level] })];
const metaNodes = (meta) => meta.flatMap(([k, v]) => [el("dt", { text: k }), el("dd", { text: v })]);

/* --- Métricas (HU39, HU41, HU42) --- */
let realRecords = []; // cargados + nuevos (se guardan)
let SIMULATED = [];   // solo en memoria

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function isValidRecord(r) {
  return isObject(r) &&
    typeof r.id === "string" && typeof r.runId === "string" &&
    Number.isFinite(r.ts) &&
    SCENARIO_IDS.includes(r.scenarioId) &&
    typeof r.type === "string" && has(TYPES, r.type) &&
    LEVELS.includes(r.level) &&
    VARIANTS.includes(r.variant) &&
    typeof r.strategy === "string" && has(STRATEGIES, r.strategy) &&
    typeof r.adapted === "boolean" && typeof r.final === "boolean" &&
    isIntIn(r.ms, 0, 600000) &&
    (r.decision === "aceptada" || r.decision === "cancelada") &&
    // micro: null = no se mostró; correct: null = se mostró y quedó sin responder
    (r.micro === null || typeof r.micro?.correct === "boolean" || r.micro?.correct === null) &&
    r.simulated === false;
}

function loadRecords() {
  const raw = storageGet(STORE.metrics);
  if (raw === null) return [];
  if (!Array.isArray(raw)) {
    storageIssues.push("corrupt");
    return [];
  }
  return raw.filter(isValidRecord).slice(-LIMITS.metricsMax);
}

function saveRecords() {
  const ok = storageSet(STORE.metrics, realRecords);
  if (!ok) {
    storageWriteFailed = true;
    renderStorageNotice();
  }
  return ok;
}

function addRecord(r) {
  realRecords.push(r);
  if (realRecords.length > LIMITS.metricsMax) realRecords = realRecords.slice(-LIMITS.metricsMax);
  saveRecords();
  renderMetrics();
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSimulatedRecords() {
  const rnd = mulberry32(20261);
  const between = (min, max) => Math.round(min + rnd() * (max - min));
  const now = Date.now();
  const out = [];
  for (let i = 0; i < 60; i++) {
    const variant = i % 2 === 0 ? "tradicional" : "adaptativa";
    const ts = Math.round(now - Math.floor(rnd() * 45) * DAY_MS - (rnd() * DAY_MS) / 2);
    const push = (scenarioId, extra) => out.push({
      id: "sim-" + out.length, runId: "sim-run-" + i, ts, scenarioId,
      type: SCENARIOS[scenarioId].type, level: SCENARIOS[scenarioId].defaultLevel, variant,
      strategy: "estandar", adapted: false, final: false, micro: null, simulated: true, ...extra,
    });

    ROUTINE_IDS.forEach((id) => push(id, { ms: between(500, 2000), decision: "aceptada" }));

    const finalId = FINAL_IDS[i % 3];
    const adapted = variant === "adaptativa" && rnd() < 0.8;
    if (adapted) {
      const ms = between(2500, 7500);
      const decision = rnd() < 0.65 ? "cancelada" : "aceptada";
      let micro = null;
      if (DEFAULT_CONFIG.micro[finalId]) {
        // Solo al cancelar se puede dejar sin responder ("Continuar" exige responder)
        const unanswered = decision === "cancelada" && rnd() < 0.25;
        micro = { correct: unanswered ? null : rnd() < 0.8 };
      }
      push(finalId, { final: true, adapted: true, strategy: "consecuencia", ms, decision, micro });
    } else {
      push(finalId, { final: true, ms: between(700, 2300), decision: rnd() < 0.3 ? "cancelada" : "aceptada" });
    }
  }
  return out;
}

function getFiltered() {
  const period = $("metricsPeriod").value;
  let from = 0;
  if (period === "hoy") from = new Date().setHours(0, 0, 0, 0);
  else if (period !== "todo") from = Date.now() - Number(period) * DAY_MS;
  const all = $("metricsSim").checked ? realRecords.concat(SIMULATED) : realRecords;
  return all.filter((r) => r.ts >= from);
}

/* "Rápida" se calcula al mostrar, con el umbral configurado en este momento (HU41) */
function summarize(recs) {
  const sum = (list) => list.reduce((a, r) => a + r.ms, 0);
  const n = recs.length;
  const fast = recs.filter((r) => r.ms < config.thresholds.fastMs).length;
  const sim = recs.filter((r) => r.simulated).length;
  const high = recs.filter((r) => isHighRisk(r.level));
  const micro = recs.filter((r) => r.micro);
  const answered = micro.filter((r) => r.micro.correct !== null); // la comprensión solo cuenta respuestas
  return {
    n,
    avgMs: n ? sum(recs) / n : 0,
    fast,
    fastRate: n ? fast / n : 0,
    real: n - sim,
    sim,
    high: { n: high.length, avgMs: high.length ? sum(high) / high.length : 0, cancelled: high.filter((r) => r.decision === "cancelada").length },
    micro: {
      shown: micro.length,
      answered: answered.length,
      correct: answered.filter((r) => r.micro.correct).length,
      unanswered: micro.length - answered.length,
    },
  };
}
const originText = (s) => `${s.real} reales · ${s.sim} simulados`;

function comprehensionText({ shown, answered, correct, unanswered }) {
  if (!shown) return "No aplica: sin microverificación";
  const result = answered ? `${correct} de ${answered} correctas (${fmtPct(correct / answered)})` : "Sin datos";
  return unanswered ? `${result} · ${unanswered} sin responder` : result;
}

function renderMetrics() {
  const records = getFiltered();
  const total = summarize(records);
  const threshold = fmtSec(config.thresholds.fastMs);

  $("metricsSimNotice").hidden = !$("metricsSim").checked;
  $("metricsSummary").textContent =
    `Mostrando ${total.n} respuestas (${total.real} reales, ${total.sim} simuladas) · Umbral de respuesta rápida: ${threshold}` +
    (total.micro.unanswered ? ` · Microverificaciones sin responder: ${total.micro.unanswered}` : "");
  $("metricsTypeCaption").textContent = `Resultados por tipo de alerta. Respuesta rápida: menos de ${threshold}`;

  const groups = Object.keys(TYPES)
    .map((type) => ({ type, s: summarize(records.filter((r) => r.type === type)) }))
    .filter((g) => g.s.n > 0)
    .sort((a, b) => b.s.fastRate - a.s.fastRate);
  const maxRate = groups.length ? groups[0].s.fastRate : 0;

  $("metricsTypeBody").replaceChildren(...groups.map(({ type, s }) => {
    const top = maxRate > 0 && s.fastRate === maxRate;
    const bar = el("span");
    bar.style.width = s.fastRate * 100 + "%";
    return el("tr", { class: top ? "is-top" : null },
      el("th", { scope: "row" }, TYPES[type],
        top ? el("span", { class: "badge badge--top" }, iconEl("top", "badge__icon"), el("span", { text: "Mayor incidencia" })) : null),
      el("td", { text: s.n }),
      el("td", { text: fmtSec(s.avgMs) }),
      el("td", { text: `${s.fast} de ${s.n}` }),
      el("td", {}, fmtPct(s.fastRate), el("span", { class: "meter", "aria-hidden": "true" }, bar)),
      el("td", { text: originText(s) }));
  }));
  $("metricsTypeTable").parentElement.hidden = groups.length === 0;
  $("metricsEmpty").hidden = groups.length > 0;

  renderComparison(records);
}

function renderComparison(records) {
  const [trad, adapt] = VARIANTS.map((v) => summarize(records.filter((r) => r.variant === v)));
  const ratio = (x, n) => `${x} de ${n} (${fmtPct(x / n)})`;
  const rows = [
    ["Respuestas registradas", (s) => String(s.n)],
    ["Tiempo medio de respuesta", (s) => fmtSec(s.avgMs)],
    ["Tiempo medio en acciones de riesgo alto o crítico", (s) => (s.high.n ? fmtSec(s.high.avgMs) : "Sin datos")],
    ["Tasa de respuestas rápidas", (s) => fmtPct(s.fastRate)],
    ["Acciones de riesgo alto o crítico canceladas", (s) => (s.high.n ? ratio(s.high.cancelled, s.high.n) : "Sin datos")],
    ["Comprensión verificada (microverificación)", (s) => comprehensionText(s.micro)],
    ["Origen de datos", originText],
  ];
  $("compareBody").replaceChildren(...rows.map(([label, value]) =>
    el("tr", {}, el("th", { scope: "row", text: label }),
      ...[trad, adapt].map((s) => el("td", { text: s.n ? value(s) : "Sin datos" })))));

  $("compareSummary").textContent = trad.high.n && adapt.high.n
    ? `En el periodo seleccionado, la variante adaptativa tuvo un tiempo medio de ${fmtSec(adapt.high.avgMs)} frente a ${fmtSec(trad.high.avgMs)} en acciones de riesgo alto o crítico, y canceló el ${fmtPct(adapt.high.cancelled / adapt.high.n)} frente al ${fmtPct(trad.high.cancelled / trad.high.n)}.`
    : "Faltan datos de alguna variante para comparar.";
}

function initMetrics() {
  $("metricsPeriod").addEventListener("change", renderMetrics);
  $("metricsSim").addEventListener("change", renderMetrics);
  $("metricsClear").addEventListener("click", () => {
    const status = $("metricsStatus");
    if (!realRecords.length) {
      status.textContent = "No tienes registros propios.";
      return;
    }
    if (!confirm(`¿Borrar tus ${realRecords.length} registros de la demo? No se puede deshacer. Los datos simulados no se ven afectados.`)) return;
    realRecords = [];
    const ok = saveRecords();
    renderMetrics();
    status.textContent = ok ? "Tus registros se borraron." : SAVE_FAILED;
  });
}

/* ---------- 4) Demo interactiva ---------- */
const ui = {
  start: $("demoStart"),
  box: $("alertBox"),
  icon: $("alertIcon"),
  badge: $("alertBadge"),
  title: $("alertTitle"),
  text: $("alertText"),
  consequence: $("alertConsequence"),
  consequenceText: $("alertConsequenceText"),
  reason: $("alertReason"),
  meta: $("alertMeta"),
  microForm: $("microForm"),
  microOptions: $("microOptions"),
  microError: $("microError"),
  microFeedback: $("microFeedback"),
  microCheck: $("btnMicroCheck"),
  hint: $("alertHint"),
  accept: $("btnAccept"),
  cancel: $("btnCancel"),
  count: $("demoCount"),
  time: $("demoTime"),
  final: $("demoFinal"),
  configSummary: $("demoConfigSummary"),
  result: $("demoResult"),
  resultTitle: $("resultTitle"),
  resultText: $("resultText"),
  resultList: $("resultList"),
  restart: $("btnRestart"),
  setup: $("btnSetup"),
};

let state;

function resetState() {
  state = {
    runId: newId(), step: 0, shownAt: 0, fastStreak: 0, responses: [], current: null,
    finalId: "compartir-externo", variant: "adaptativa",
    micro: { answered: false, correct: null }, microCorrectIndex: -1, busy: false,
  };
}

function renderDemoConfigSummary() {
  const { fastMs, streak } = config.thresholds;
  ui.configSummary.textContent =
    `Configuración activa: respuesta rápida < ${fmtSec(fastMs)} · habituación tras ${streak} respuestas rápidas seguidas.`;
}

function startDemo() {
  resetState();
  if (FINAL_IDS.includes(ui.final.value)) state.finalId = ui.final.value;
  const variant = document.querySelector('input[name="demoVariant"]:checked')?.value;
  if (VARIANTS.includes(variant)) state.variant = variant;
  ui.time.textContent = "—";
  ui.count.textContent = "0";
  ui.start.hidden = true;
  ui.result.hidden = true;
  nextAlert();
}

/* Vuelve a la pantalla inicial para elegir otro escenario o tipo de advertencia */
function showSetup() {
  ui.result.hidden = true;
  ui.start.hidden = false;
  ui.time.textContent = "—";
  ui.count.textContent = "0";
  ui.final.focus();
}

function nextAlert() {
  state.step++;
  const final = state.step > ROUTINE_ALERTS;
  const id = final ? state.finalId : ROUTINE_IDS[state.step - 1];
  const habituated = state.fastStreak >= config.thresholds.streak;
  const pres = resolvePresentation(id, state.variant, habituated);
  const model = buildAlertModel(id, pres, { habituated, streak: state.fastStreak });
  state.current = { id, pres, final };
  fillAlert(model);
}

/* Muestra una alerta y empieza a medir el tiempo de respuesta */
function fillAlert(m) {
  ui.box.hidden = false;
  ui.box.className = alertClassName(m);
  ui.badge.className = "badge badge--" + m.level;
  ui.badge.replaceChildren(...badgeContent(m.level));
  const bigIcon = m.adapted && isHighRisk(m.level);
  ui.icon.hidden = !bigIcon;
  ui.icon.replaceChildren(...(bigIcon ? [iconEl(m.level, "alert__icon-svg")] : []));
  ui.title.textContent = m.title;
  ui.text.textContent = m.text;
  ui.consequence.hidden = !m.consequence;
  ui.consequenceText.textContent = m.consequence || "";
  ui.reason.hidden = !m.reason;
  ui.reason.textContent = m.reason || "";
  ui.meta.hidden = m.meta.length === 0;
  ui.meta.replaceChildren(...metaNodes(m.meta));
  ui.box.setAttribute("aria-describedby", m.consequence ? "alertText alertConsequence" : "alertText");
  ui.cancel.textContent = m.cancelLabel;
  ui.accept.textContent = m.acceptLabel;
  setupMicro(m);
  ui.count.textContent = state.step;
  state.shownAt = performance.now();
  // La advertencia adaptada no enfoca "Aceptar": evita repetir el piloto automático
  (m.adapted ? ui.title : ui.accept).focus();
}

function setupMicro(m) {
  state.micro = { answered: false, correct: null };
  state.microCorrectIndex = -1;
  ui.microFeedback.textContent = "";
  ui.microError.textContent = "";
  ui.microError.hidden = true;
  ui.microCheck.disabled = false;
  ui.microForm.hidden = !m.micro;
  ui.hint.hidden = !m.micro;
  ui.accept.disabled = m.micro;
  if (!m.micro) {
    ui.microOptions.replaceChildren();
    ui.accept.removeAttribute("aria-describedby");
    return;
  }
  ui.accept.setAttribute("aria-describedby", "alertHint");

  const seen = new Set();
  const options = [m.consequence, ...SCENARIOS[state.current.id].distractors].filter((text) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  for (let i = options.length - 1; i > 0; i--) { // Fisher–Yates
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  state.microCorrectIndex = options.indexOf(m.consequence);
  ui.microOptions.replaceChildren(...options.map((text, i) =>
    el("label", { class: "check micro__option" },
      el("input", { type: "radio", name: "microAnswer", value: String(i) }),
      el("span", { text }))));
}

function checkMicro(event) {
  event.preventDefault();
  if (state.micro.answered) return;
  const radios = [...ui.microOptions.querySelectorAll('input[name="microAnswer"]')];
  const selected = radios.find((r) => r.checked);
  if (!selected) {
    ui.microError.textContent = "Selecciona una opción para continuar.";
    ui.microError.hidden = false;
    radios[0]?.focus();
    return;
  }
  ui.microError.hidden = true;
  state.micro.correct = Number(selected.value) === state.microCorrectIndex; // cuenta la primera respuesta
  state.micro.answered = true;
  ui.microFeedback.textContent = state.micro.correct
    ? "Respuesta correcta: identificaste la consecuencia."
    : `Respuesta incorrecta. La consecuencia real es: «${ui.consequenceText.textContent}». Revisa antes de decidir.`;
  radios.forEach((r) => { r.disabled = true; });
  ui.microCheck.disabled = true;
  ui.accept.disabled = false;
  ui.accept.removeAttribute("aria-describedby");
  ui.hint.hidden = true;
  ui.cancel.focus(); // la opción segura
}

function respond(decision) {
  if (state.busy || ui.box.hidden || !state.current) return;
  if (decision === "aceptada" && ui.accept.disabled) return;
  state.busy = true;

  const ms = Math.min(600000, Math.round(performance.now() - state.shownAt));
  ui.time.textContent = fmtSec(ms);

  const { id, pres, final } = state.current;
  const record = {
    id: newId(), runId: state.runId, ts: Date.now(), scenarioId: id, type: SCENARIOS[id].type,
    level: pres.level, variant: state.variant, strategy: pres.strategy, adapted: pres.adapted, final,
    ms, decision, micro: pres.micro ? { correct: state.micro.correct } : null, simulated: false, // correct null = sin responder
  };
  state.responses.push(record);
  addRecord(record);

  if (!final) state.fastStreak = ms < config.thresholds.fastMs ? state.fastStreak + 1 : 0;
  state.busy = false;
  if (final) finish(decision);
  else nextAlert();
}

function finish(decision) {
  ui.box.hidden = true;
  ui.result.hidden = false;

  const f = state.responses[state.responses.length - 1];
  const { pres } = state.current;
  const cancelled = decision === "cancelada";
  const levelText = LEVEL_LABEL[f.level].toLowerCase();
  let title;
  let text;

  if (f.adapted) {
    title = cancelled ? "Bien: detuviste una acción riesgosa" : "Continuaste después de revisar la advertencia";
    text = config.strategies[f.level].onlyIfHabituation
      ? "AlertReset AI detectó tu piloto automático y rompió el patrón visual justo cuando importaba."
      : "AlertReset AI rompió el patrón visual porque así lo define la política para este nivel de riesgo.";
  } else if (f.variant === "tradicional") {
    title = "Advertencia tradicional: siempre se ve igual";
    text = "Así se ve sin AlertReset AI. Compara los resultados en el panel.";
  } else {
    // Sin adaptación: por falta de habituación o porque el nivel usa la advertencia estándar
    const calm = !pres.conditionsMet;
    const policy = `La adaptación solo se activa si se cumplen las condiciones configuradas para el nivel de ${levelText}.`;
    if (cancelled) {
      title = "Detuviste la acción antes de continuar";
      text = (calm ? "Respondiste con calma y decidiste cancelar. " : "Decidiste cancelar. ") + policy;
    } else {
      title = "Esta vez no hubo adaptación";
      text = calm
        ? "Respondiste con calma, por eso no se activó la advertencia adaptativa. Prueba de nuevo aceptando más rápido."
        : policy;
    }
  }
  ui.resultTitle.textContent = title;
  ui.resultText.textContent = text;

  const { fastMs } = config.thresholds;
  const fastCount = state.responses.filter((r) => r.ms < fastMs).length;
  const avg = state.responses.reduce((a, r) => a + r.ms, 0) / state.responses.length;
  const item = (label, value) => el("li", {}, label + ": ", el("strong", { text: value }));

  const items = state.responses.map((r, i) =>
    el("li", { text: `Alerta ${i + 1} · ${SCENARIOS[r.scenarioId].name} · ${LEVEL_LABEL[r.level]}: ${fmtSec(r.ms)}${r.ms < fastMs ? " (rápida)" : ""}` }));
  items.push(
    item(`Respuestas rápidas (< ${fmtSec(fastMs)})`, `${fastCount} de ${state.responses.length}`),
    item("Tiempo promedio de respuesta", fmtSec(avg)),
    item("¿Se activó la alerta adaptativa?", f.adapted ? `Sí (estrategia: ${STRATEGIES[f.strategy]})` : "No")
  );
  if (f.micro) {
    items.push(item("Microverificación",
      !state.micro.answered ? "sin responder, no evidencia comprensión"
        : f.micro.correct ? "respuesta correcta, evidencia comprensión"
          : "respuesta incorrecta, no evidencia comprensión"));
  }
  items.push(el("li", {}, el("a", { href: "#metricas", text: "Ver estas respuestas en el panel de métricas" })));
  ui.resultList.replaceChildren(...items);

  ui.restart.focus();
}

$("btnStart").addEventListener("click", startDemo);
ui.restart.addEventListener("click", startDemo);
ui.setup.addEventListener("click", showSetup);
ui.accept.addEventListener("click", () => respond("aceptada"));
ui.cancel.addEventListener("click", () => respond("cancelada")); // siempre disponible (HU24)
ui.microForm.addEventListener("submit", checkMicro);
ui.box.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault();
  respond("cancelada");
});

/* ---------- 5) Panel del gestor ---------- */
function setFieldError(input, node, msg) {
  node.textContent = msg;
  node.hidden = !msg;
  if (msg) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

/* HU34: umbrales */
function initThresholdForm() {
  const fast = $("thFast");
  const streak = $("thStreak");
  const status = $("thStatus");
  const fill = ({ fastMs, streak: s }) => {
    fast.value = String(fastMs / 1000).replace(".", ",");
    streak.value = String(s);
  };
  const clearErrors = () => {
    setFieldError(fast, $("thFastError"), "");
    setFieldError(streak, $("thStreakError"), "");
  };
  fill(config.thresholds);

  $("thresholdForm").addEventListener("submit", (e) => {
    e.preventDefault();
    status.textContent = "";
    const f = parseDecimal(fast.value);
    const s = /^\d+$/.test(streak.value.trim()) ? Number(streak.value.trim()) : NaN;
    const fastOk = f >= LIMITS.fastMin / 1000 && f <= LIMITS.fastMax / 1000;
    const streakOk = s >= LIMITS.streakMin && s <= LIMITS.streakMax;
    setFieldError(fast, $("thFastError"), fastOk ? "" : "Ingresa un número entre 0,3 y 10 (por ejemplo 1,5).");
    setFieldError(streak, $("thStreakError"), streakOk ? "" : "Ingresa un número entero entre 2 y 4.");
    if (!fastOk) return fast.focus();
    if (!streakOk) return streak.focus();

    config.thresholds = { fastMs: Math.round(f * 1000), streak: s };
    status.textContent = saveConfig() ? "Umbrales guardados." : SAVE_FAILED;
    renderDemoConfigSummary();
    renderMetrics();
    renderStrategySummary();
  });

  $("thReset").addEventListener("click", () => {
    fill(DEFAULT_CONFIG.thresholds);
    clearErrors();
    status.textContent = "Valores por defecto cargados; pulsa Guardar para aplicarlos.";
  });
}

/* HU37: estrategia por nivel */
function readStrategyForm() {
  return Object.fromEntries(LEVELS.map((level) =>
    [level, { strategy: $("st-" + level).value, onlyIfHabituation: $("cond-" + level).checked }]));
}

function renderStrategySummary() {
  const rules = readStrategyForm();
  const { fastMs, streak } = config.thresholds;
  $("strategySummary").replaceChildren(...LEVELS.map((level) => {
    const { strategy, onlyIfHabituation } = rules[level];
    const condition = onlyIfHabituation
      ? `solo si hay ${streak} respuestas rápidas seguidas (< ${fmtSec(fastMs)})`
      : "siempre";
    return el("span", { class: "panel__line", text: `${LEVEL_LABEL[level]} → ${STRATEGIES[strategy]}, ${condition}.` });
  }));
}

function initStrategyForm() {
  $("strategyRows").replaceChildren(...LEVELS.map((level) => {
    const rule = config.strategies[level];
    const select = el("select", { id: "st-" + level },
      Object.entries(STRATEGIES).map(([value, text]) => el("option", { value, text })));
    select.value = rule.strategy;
    return el("tr", {},
      el("th", { scope: "row" }, el("span", { class: "badge badge--" + level }, badgeContent(level))),
      el("td", {}, el("label", { class: "sr-only", for: "st-" + level, text: "Estrategia para " + LEVEL_LABEL[level].toLowerCase() }), select),
      el("td", {}, el("label", { class: "check" },
        el("input", { type: "checkbox", id: "cond-" + level, checked: rule.onlyIfHabituation }),
        "Solo si se detecta habituación")));
  }));
  renderStrategySummary();

  const form = $("strategyForm");
  form.addEventListener("change", () => {
    $("stStatus").textContent = "";
    renderStrategySummary();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const rules = readStrategyForm();
    const valid = LEVELS.every((l) => has(STRATEGIES, rules[l].strategy) && typeof rules[l].onlyIfHabituation === "boolean");
    if (!valid) {
      $("stStatus").textContent = "Revisa las estrategias seleccionadas.";
      return;
    }
    config.strategies = rules;
    $("stStatus").textContent = saveConfig() ? "Estrategias guardadas. Se aplicarán en la próxima alerta de la demo." : SAVE_FAILED;
    renderScenarioStates();
  });
}

/* HU33 + HU35: nivel y microverificación por escenario */
function renderScenarioStates() {
  SCENARIO_IDS.forEach((id) => {
    $("mstate-" + id).textContent = microStatus(id, $("lvl-" + id).value, $("micro-" + id).checked);
  });
}

function initScenarioForm() {
  $("scenarioRows").replaceChildren(...SCENARIO_IDS.map((id) => {
    const { name, type } = SCENARIOS[id];
    const select = el("select", { id: "lvl-" + id },
      LEVELS.map((level) => el("option", { value: level, text: LEVEL_LABEL[level] })));
    select.value = config.levels[id];
    return el("tr", {},
      el("th", { scope: "row" }, name, el("span", { class: "muted", text: TYPES[type] })),
      el("td", {}, el("label", { class: "sr-only", for: "lvl-" + id, text: "Nivel de riesgo de " + name }), select),
      el("td", {}, el("label", { class: "check" },
        el("input", { type: "checkbox", id: "micro-" + id, checked: config.micro[id] }),
        "Activar", el("span", { class: "sr-only", text: " microverificación en " + name }))),
      el("td", {}, el("span", { id: "mstate-" + id })));
  }));
  renderScenarioStates();

  const form = $("scenarioForm");
  form.addEventListener("change", () => {
    $("scStatus").textContent = "";
    renderScenarioStates();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!SCENARIO_IDS.every((id) => LEVELS.includes($("lvl-" + id).value))) {
      $("scStatus").textContent = "Revisa los niveles seleccionados.";
      return;
    }
    SCENARIO_IDS.forEach((id) => {
      config.levels[id] = $("lvl-" + id).value;
      config.micro[id] = $("micro-" + id).checked;
    });
    $("scStatus").textContent = saveConfig() ? "Escenarios guardados." : SAVE_FAILED;
    renderScenarioStates();
  });
}

/* HU36: mensaje contextual */
let msgState = { previewed: false, id: null, main: "", consequence: "" };

function buildAlertPreview(m) {
  return el("div", { class: alertClassName(m) },
    el("div", { class: "alert__head" },
      isHighRisk(m.level) ? el("span", { class: "alert__icon", "aria-hidden": "true" }, iconEl(m.level, "alert__icon-svg")) : null,
      el("span", { class: "badge badge--" + m.level }, badgeContent(m.level))),
    el("p", { class: "alert__title-preview", text: m.title }),
    el("p", { text: m.text }),
    m.consequence ? el("div", { class: "alert__consequence" }, el("strong", { text: "Qué pasará si continúas:" }), " ", el("span", { text: m.consequence })) : null,
    m.reason ? el("p", { class: "alert__reason", text: m.reason }) : null,
    m.meta.length ? el("dl", { class: "alert__meta" }, metaNodes(m.meta)) : null,
    el("div", { class: "alert__actions", "aria-hidden": "true" },
      el("span", { class: "btn btn--outline", text: m.cancelLabel }),
      el("span", { class: "btn btn--primary", text: m.acceptLabel })));
}

function initMessageForm() {
  const select = $("msgScenario");
  const main = $("msgMain");
  const cons = $("msgCons");
  const publish = $("msgPublish");
  const status = $("msgStatus");

  const updateCounts = () => {
    $("msgMainCount").textContent = `${main.value.length}/${LIMITS.mainMax} caracteres`;
    $("msgConsCount").textContent = `${cons.value.length}/${LIMITS.consMax} caracteres`;
  };
  const invalidate = () => {
    msgState = { previewed: false, id: null, main: "", consequence: "" };
    publish.disabled = true;
    $("msgPreviewBody").replaceChildren(el("p", { class: "empty", text: "Pulsa «Vista previa» para ver cómo se mostrará la advertencia." }));
  };
  const load = () => {
    const msg = msgFor(select.value);
    main.value = msg.main;
    cons.value = msg.consequence;
    setFieldError(main, $("msgMainError"), "");
    setFieldError(cons, $("msgConsError"), "");
    invalidate();
    updateCounts();
  };

  select.replaceChildren(...SCENARIO_IDS.map((id) => el("option", { value: id, text: SCENARIOS[id].name })));
  load();
  select.addEventListener("change", () => {
    status.textContent = "";
    load();
  });
  [main, cons].forEach((field) => field.addEventListener("input", () => {
    status.textContent = "";
    invalidate();
    updateCounts();
  }));

  $("msgPreviewBtn").addEventListener("click", () => {
    const id = select.value;
    const text = cleanText(main.value);
    const consequence = cleanText(cons.value);
    const mainOk = validLength(text, LIMITS.mainMin, LIMITS.mainMax);
    const consOk = validLength(consequence, LIMITS.consMin, LIMITS.consMax);
    setFieldError(main, $("msgMainError"), mainOk ? "" : `El mensaje debe tener entre ${LIMITS.mainMin} y ${LIMITS.mainMax} caracteres.`);
    setFieldError(cons, $("msgConsError"), consOk ? "" : `La consecuencia debe tener entre ${LIMITS.consMin} y ${LIMITS.consMax} caracteres.`);
    if (!mainOk || !consOk) {
      invalidate();
      status.textContent = "";
      (mainOk ? cons : main).focus();
      return;
    }
    const model = buildAlertModel(id,
      { level: config.levels[id], strategy: "consecuencia", adapted: true, micro: false },
      { habituated: true, streak: config.thresholds.streak, override: { main: text, consequence } });
    $("msgPreviewBody").replaceChildren(buildAlertPreview(model));
    msgState = { previewed: true, id, main: text, consequence };
    publish.disabled = false;
    status.textContent = "Vista previa generada. Revisa el texto y pulsa Publicar.";
  });

  $("msgForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = select.value;
    const matches = msgState.previewed && msgState.id === id &&
      msgState.main === cleanText(main.value) && msgState.consequence === cleanText(cons.value);
    if (!matches) {
      status.textContent = "Genera la vista previa del texto actual antes de publicar.";
      return;
    }
    config.messages[id] = { main: msgState.main, consequence: msgState.consequence };
    status.textContent = saveConfig() ? "Mensaje publicado. La demo lo usará en la próxima advertencia adaptada." : SAVE_FAILED;
  });

  $("msgRestore").addEventListener("click", () => {
    delete config.messages[select.value];
    const ok = saveConfig();
    load();
    status.textContent = ok ? "Texto original restaurado." : SAVE_FAILED;
  });
}

/* Inicialización */
probeStorage();
config = loadConfig();
realRecords = loadRecords();
SIMULATED = buildSimulatedRecords();
renderStorageNotice();
resetState();
renderDemoConfigSummary();
initThresholdForm();
initStrategyForm();
initScenarioForm();
initMessageForm();
initMetrics();
renderMetrics();

/* ---------- 6) Inicio de sesión (demostrativo, sin servidor) ----------
   - Valida correo y contraseña (mín. 6 caracteres)
   - Guarda solo el correo en el navegador (nunca la contraseña)
   - Cambia el botón a "Cerrar sesión" y muestra el usuario */
const SESSION_KEY = "alertreset_user";
const MIN_PASS = 6;

const login = {
  btn: $("btnLogin"),
  user: $("navUser"),
  card: $("loginCard"),
  form: $("loginForm"),
  welcome: $("loginWelcome"),
  welcomeText: $("loginWelcomeText"),
  email: $("loginEmail"),
  pass: $("loginPass"),
  remember: $("loginRemember"),
  toggle: $("togglePass"),
  emailErr: $("emailError"),
  passErr: $("passError"),
  sessionEmail: null,
};

/* Almacenamiento seguro (puede fallar en modo privado) */
function readSession() {
  try {
    return localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  } catch (e) {
    return null;
  }
}
function saveSession(email, persist) {
  try {
    (persist ? localStorage : sessionStorage).setItem(SESSION_KEY, email);
  } catch (e) { /* sin almacenamiento: la sesión dura mientras la página esté abierta */ }
  login.sessionEmail = email;
}
function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch (e) { /* nada que borrar */ }
  login.sessionEmail = null;
}

/* Muestra el formulario o el mensaje de bienvenida según haya sesión */
function renderAuth() {
  const email = login.sessionEmail || readSession();
  login.sessionEmail = email;
  login.user.hidden = !email;
  login.user.textContent = email ? "Hola, " + email.split("@")[0] : "";
  login.btn.textContent = email ? "Cerrar sesión" : "Iniciar sesión";
  login.form.hidden = Boolean(email);
  login.welcome.hidden = !email;
  if (email) login.welcomeText.textContent = `Has iniciado sesión como ${email}. Ya puedes explorar AlertReset AI.`;
}

function focusLogin() {
  login.card.scrollIntoView({ behavior: "smooth", block: "center" });
  if (!login.sessionEmail) login.email.focus({ preventScroll: true });
}

function resetForm() {
  login.form.reset();
  [login.emailErr, login.passErr].forEach((n) => { n.hidden = true; n.textContent = ""; });
  [login.email, login.pass].forEach((i) => i.removeAttribute("aria-invalid"));
  login.pass.type = "password";
  login.toggle.textContent = "Mostrar";
  login.toggle.setAttribute("aria-pressed", "false");
}

function setError(input, node, msg) {
  node.textContent = msg;
  node.hidden = !msg;
  if (msg) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function validate() {
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(login.email.value.trim());
  const passOk = login.pass.value.length >= MIN_PASS;

  setError(login.email, login.emailErr, emailOk ? "" : "Ingresa un correo válido, por ejemplo nombre@correo.com.");
  setError(login.pass, login.passErr, passOk ? "" : `La contraseña debe tener al menos ${MIN_PASS} caracteres.`);

  if (!emailOk) login.email.focus();
  else if (!passOk) login.pass.focus();
  return emailOk && passOk;
}

login.form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validate()) return;
  saveSession(login.email.value.trim().toLowerCase(), login.remember.checked);
  login.pass.value = ""; // la contraseña nunca se conserva
  renderAuth();
});

login.btn.addEventListener("click", () => {
  setMenu(false);
  if (login.sessionEmail) {      // ya hay sesión → cerrar sesión
    clearSession();
    resetForm();
    renderAuth();
  }
  focusLogin();
});

login.toggle.addEventListener("click", () => {
  const show = login.pass.type === "password";
  login.pass.type = show ? "text" : "password";
  login.toggle.textContent = show ? "Ocultar" : "Mostrar";
  login.toggle.setAttribute("aria-pressed", String(show));
});

renderAuth();
