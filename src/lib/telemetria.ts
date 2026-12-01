import { API_URL } from "@/lib/api";

/**
 * Telemetría para el panel de estado (sección «Web y app»).
 *
 * - Velocidad: al salir de la página (o pasarla a segundo plano) manda cuánto tardó en verse (LCP), cuánto tardó
 *   en reaccionar al clic más lento (INP aproximado) y cuánto se movió (CLS). Una vez por carga de página.
 * - Errores: los de JavaScript que no se atraparon y los que muestran la pantalla de error. Como mucho 5 por carga
 *   y sin repetir el mismo mensaje.
 *
 * No manda nada del usuario: solo la ruta (el backend cambia los ids por :id) y el mensaje (el backend le quita
 * correos, números largos y URL). Va con sendBeacon y como text/plain, así el navegador no pide permiso CORS antes
 * y el envío no frena la página. No corre en desarrollo ni en /estado (el panel del equipo).
 */

const RUTA = `${API_URL}/api/public/telemetria`;
const MAX_ERRORES = 5;

type Evento =
  | { tipo: "vitals"; ruta: string; lcp_ms?: number; inp_ms?: number; cls?: number }
  | { tipo: "error"; ruta: string; mensaje: string };

let iniciada = false;
let medirVelocidad = true;
/** Ruta de la carga que se está midiendo; null hasta que arranca la medición. */
let rutaMedida: string | null = null;
const enviados = new Set<string>();

/** Arma el evento de velocidad; null si no se midió nada. Separado para poder probarlo. */
export function eventoVitals(
  ruta: string,
  medidas: { lcp: number | null; inp: number | null; cls: number },
): Evento | null {
  const e: Evento = { tipo: "vitals", ruta };
  if (medidas.lcp !== null) e.lcp_ms = Math.round(medidas.lcp);
  if (medidas.inp !== null) e.inp_ms = Math.round(medidas.inp);
  if (medidas.lcp !== null || medidas.cls > 0) e.cls = Math.round(medidas.cls * 1000) / 1000;
  return e.lcp_ms === undefined && e.inp_ms === undefined && e.cls === undefined ? null : e;
}

/** El texto del error en una línea, sin el stack. */
export function mensajeDeError(error: unknown): string {
  if (error === null || error === undefined) return "";
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 300);
  if (typeof error === "string") return error.slice(0, 300);
  try {
    return (JSON.stringify(error) ?? "").slice(0, 300);
  } catch {
    return "Error desconocido";
  }
}

function enviar(evento: Evento) {
  try {
    const cuerpo = JSON.stringify(evento);
    const blob = new Blob([cuerpo], { type: "text/plain" });
    if (navigator.sendBeacon?.(RUTA, blob)) return;
    void fetch(RUTA, {
      method: "POST",
      body: cuerpo,
      headers: { "Content-Type": "text/plain" },
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // la telemetría nunca rompe la página
  }
}

function activa() {
  return (
    typeof window !== "undefined" &&
    import.meta.env.PROD &&
    !window.location.pathname.startsWith("/estado")
  );
}

/**
 * true si la página actual es la que se está midiendo. La velocidad se mide solo para la primera página de la
 * visita; si la 404 aparece después (un clic a un enlace roto), esa primera medición es válida y no se descarta.
 * rutaMedida es null si la 404 se monta antes de que arranque la medición (es la primera página de la visita).
 */
export function esLaPaginaMedida(rutaMedida: string | null, rutaActual: string): boolean {
  return rutaMedida === null || rutaMedida === rutaActual;
}

/** La página 404 no manda su velocidad: rutas inventadas (bots, enlaces rotos) ensuciarían la lista de páginas. */
export function noMedirEstaPagina() {
  if (typeof window === "undefined") return;
  if (esLaPaginaMedida(rutaMedida, window.location.pathname)) medirVelocidad = false;
}

/** Para los errores que atrapa la pantalla de error de la app (no llegan a window.onerror). */
export function reportarError(error: unknown) {
  if (!activa()) return;
  const mensaje = mensajeDeError(error);
  if (!mensaje || enviados.has(mensaje) || enviados.size >= MAX_ERRORES) return;
  enviados.add(mensaje);
  enviar({ tipo: "error", ruta: window.location.pathname, mensaje });
}

function observar(tipo: string, alVer: (entradas: PerformanceEntry[]) => void, extra = {}) {
  try {
    const o = new PerformanceObserver((lista) => alVer(lista.getEntries()));
    o.observe({ type: tipo, buffered: true, ...extra });
  } catch {
    // navegador sin ese tipo de medición (Safari no tiene LCP ni INP): se manda lo que haya
  }
}

/** Empieza a medir. Se llama una vez al montar la app. */
export function iniciarTelemetria() {
  if (iniciada || !activa() || typeof PerformanceObserver === "undefined") return;
  iniciada = true;
  const ruta = window.location.pathname;
  rutaMedida = ruta;
  let lcp: number | null = null;
  let inp: number | null = null;
  let cls = 0;
  let mandado = false;

  observar("largest-contentful-paint", (entradas) => {
    const ultima = entradas[entradas.length - 1];
    if (ultima) lcp = ultima.startTime;
  });
  observar("layout-shift", (entradas) => {
    for (const e of entradas as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (!e.hadRecentInput) cls += e.value;
    }
  });
  observar(
    "event",
    (entradas) => {
      for (const e of entradas as (PerformanceEntry & { interactionId?: number })[]) {
        if (e.interactionId && (inp === null || e.duration > inp)) inp = e.duration;
      }
    },
    { durationThreshold: 40 },
  );

  // Se manda una sola vez: al pasar la pestaña a segundo plano o al cerrar/cambiar de página, lo que ocurra primero.
  const despedirse = (forzar: boolean) => {
    if (mandado || (!forzar && document.visibilityState !== "hidden")) return;
    mandado = true;
    if (!medirVelocidad) return;
    const evento = eventoVitals(ruta, { lcp, inp, cls });
    if (evento) enviar(evento);
  };
  document.addEventListener("visibilitychange", () => despedirse(false));
  window.addEventListener("pagehide", () => despedirse(true));

  window.addEventListener("error", (e) => reportarError(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => reportarError(e.reason));
}
