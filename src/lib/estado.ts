/**
 * Contrato del panel de estado (/estado) con el backend.
 *
 * Todo va en snake_case y el backend omite los campos vacíos, por eso casi todo es opcional:
 * el panel muestra lo que llegue y explica lo que todavía no existe.
 *
 * Rutas (todas con el usuario del equipo, HTTP Basic):
 *   GET  /api/estado                      estado general, servicios, rendimiento, disponibilidad, uso
 *   GET  /api/estado/cop                  verificación de colegiaturas (scraping del COP)
 *   POST /api/estado/cop/{id}/reintentar  adelanta el siguiente intento de un odontólogo
 *   GET  /api/estado/chatbot              conversaciones, intenciones y mensajes no entendidos
 *   PUT  /api/estado/chatbot/no-entendidos   marca un mensaje como revisado
 *   GET  /api/estado/web                  velocidad de la web, errores del navegador, versiones de la app
 *   GET  /api/estado/notificaciones       correos, push, constancias y dependencias
 *   GET/POST/PUT/DELETE /api/estado/avisos   avisos para los usuarios
 *   PUT/DELETE /api/estado/notas          nota del equipo sobre una caída
 *   GET/PUT /api/estado/umbrales          desde cuándo el panel pasa a amarillo o rojo
 */
import { API_URL } from "@/lib/api";

// ---------------------------------------------------------------------------
// GET /api/estado
// ---------------------------------------------------------------------------
export type Nivel = "OK" | "ALERTA" | "CRITICO" | "SIN_DATOS";

export type Servicio = {
  nombre: string;
  nivel: Nivel;
  latencia_ms?: number | null;
  detalle: string;
};

export type Foto = { en: string; p95_ms?: number | null; peticiones_por_minuto: number };

export type Rendimiento = {
  nivel: Nivel;
  peticiones_por_minuto: number;
  p95_ms?: number | null;
  porcentaje_errores: number;
  promedio_ms: number;
  ventana_segundos: number;
  /** Una foto cada 30 s, de la más antigua a la más reciente. */
  historial?: Foto[];
};

export type Caida = {
  inicio: string;
  duracion_segundos: number;
  motivo: string;
  nota?: string | null;
};

export type Dia = { fecha: string; disponibilidad: number };

export type Monitor = {
  nombre: string;
  estado: "ARRIBA" | "CAIDO" | "PAUSADO" | "SIN_DATOS";
  disponibilidad24h?: number | null;
  disponibilidad7d?: number | null;
  disponibilidad30d?: number | null;
  respuesta_promedio_ms?: number | null;
  ultima_caida?: Caida | null;
  caidas?: Caida[];
  /** Disponibilidad de cada uno de los últimos 30 días, del más antiguo al de hoy. */
  dias?: Dia[];
};

export type CanalDia = {
  fecha: string;
  web_computadora: number;
  web_celular: number;
  app_android: number;
};

export type Canales = {
  ventana_dias: number;
  web_computadora: number;
  web_celular: number;
  app_android: number;
  dispositivos_app?: number | null;
  dispositivos_activos?: number | null;
  por_dia?: CanalDia[];
};

export type EstadoSistema = {
  general: Nivel;
  generado_en: string;
  servicios: Servicio[];
  rendimiento: Rendimiento;
  disponibilidad: {
    estado: "OK" | "NO_CONFIGURADO" | "NO_DISPONIBLE";
    monitores: Monitor[];
    consultado_en?: string | null;
  };
  negocio?: Record<string, number | null | undefined>;
  canales?: Canales | null;
  version: {
    commit: string;
    mensaje?: string;
    rama?: string;
    arranco_en: string;
    minutos_en_linea: number;
  };
};

// ---------------------------------------------------------------------------
// Secciones por módulo
// ---------------------------------------------------------------------------
export type ResultadoCop = "VERIFICADO" | "NO_ENCONTRADO" | "OBSERVADO" | "SIN_RESPUESTA";

export type EstadoCop = {
  ventana_dias: number;
  consultas: number;
  respondieron: number;
  tiempo_promedio_ms?: number | null;
  en_espera: number;
  cupo_reniec?: { usadas: number; limite: number } | null;
  por_dia: { fecha: string; verificado: number; no_encontrado: number; sin_respuesta: number }[];
  salud: {
    pagina_responde: boolean;
    tabla_encontrada: boolean;
    ultimo_tiempo_ms?: number | null;
    derivados_reniec: number;
    revisado_en?: string | null;
  };
  recientes: {
    odontologo_id: string;
    ejecutado_en: string;
    odontologo: string;
    cop: string;
    resultado: ResultadoCop;
    detalle: string;
    reintentable: boolean;
  }[];
};

export type EstadoChatbot = {
  ventana_dias: number;
  conversaciones: number;
  web: number;
  movil: number;
  mensajes: number;
  por_dia: { fecha: string; web: number; movil: number }[];
  intenciones: { intencion: string; cantidad: number }[];
  embudo: { abrieron: number; buscaron: number; pidieron_agendar: number; reservaron: number };
  no_entendidos: { texto: string; veces: number; revisado: boolean }[];
};

export type EstadoWeb = {
  vitals?: { lcp_ms: number; inp_ms: number; cls: number; muestras: number } | null;
  paginas: { ruta: string; visitas: number; carga_ms: number }[];
  errores: { mensaje: string; veces: number; ruta: string; navegador: string; ultimo: string }[];
  versiones_app: { version: string; celulares: number; actual: boolean }[];
};

export type EstadoNotificaciones = {
  ventana_dias: number;
  correos: number;
  push: number;
  fallidos: number;
  constancias: number;
  por_dia: { fecha: string; correos: number; push: number }[];
  fallos: { que: string; detalle: string; en: string; reenviado: boolean }[];
  dependencias?: {
    analizado_en: string;
    criticas: number;
    altas: number;
    medias: number;
    bajas: number;
    justificadas: number;
  } | null;
};

export type TipoAviso = "MANTENIMIENTO" | "INFORMATIVO" | "URGENTE";

export type Aviso = {
  id: number;
  titulo: string;
  mensaje: string;
  tipo: TipoAviso;
  web: boolean;
  app: boolean;
  desde: string;
  hasta: string;
};

export type AvisoNuevo = Omit<Aviso, "id">;

export type Umbrales = {
  p95_alerta_ms: number;
  p95_critico_ms: number;
  errores_alerta_pct: number;
  errores_critico_pct: number;
};

export const UMBRALES_POR_DEFECTO: Umbrales = {
  p95_alerta_ms: 1000,
  p95_critico_ms: 2000,
  errores_alerta_pct: 1,
  errores_critico_pct: 5,
};

// ---------------------------------------------------------------------------
// Llamadas
// ---------------------------------------------------------------------------
/** 401/403: la clave del equipo no es válida (o cambió). */
export class SinAcceso extends Error {}
/** 404: el backend desplegado todavía no tiene esta sección. */
export class SinBackend extends Error {}

async function llamar<T>(
  credencial: string,
  ruta: string,
  metodo: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  cuerpo?: unknown,
): Promise<T> {
  const r = await fetch(`${API_URL}${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Basic ${credencial}`,
      Accept: "application/json",
      ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: cuerpo === undefined ? null : JSON.stringify(cuerpo),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new SinAcceso();
  if (r.status === 404) throw new SinBackend();
  if (!r.ok) {
    const texto = await r.text().catch(() => "");
    throw new Error(texto || `La API respondió ${r.status}`);
  }
  if (r.status === 204) return undefined as T;
  return (await r.json()) as T;
}

export const estadoApi = {
  general: (c: string) => llamar<EstadoSistema>(c, "/api/estado"),
  cop: (c: string) => llamar<EstadoCop>(c, "/api/estado/cop"),
  reintentarCop: (c: string, odontologoId: string) =>
    llamar<void>(c, `/api/estado/cop/${encodeURIComponent(odontologoId)}/reintentar`, "POST"),
  chatbot: (c: string) => llamar<EstadoChatbot>(c, "/api/estado/chatbot"),
  marcarRevisado: (c: string, texto: string, revisado: boolean) =>
    llamar<void>(c, "/api/estado/chatbot/no-entendidos", "PUT", { texto, revisado }),
  web: (c: string) => llamar<EstadoWeb>(c, "/api/estado/web"),
  notificaciones: (c: string) => llamar<EstadoNotificaciones>(c, "/api/estado/notificaciones"),
  avisos: (c: string) => llamar<Aviso[]>(c, "/api/estado/avisos"),
  crearAviso: (c: string, a: AvisoNuevo) => llamar<Aviso>(c, "/api/estado/avisos", "POST", a),
  editarAviso: (c: string, a: Aviso) => llamar<Aviso>(c, `/api/estado/avisos/${a.id}`, "PUT", a),
  borrarAviso: (c: string, id: number) => llamar<void>(c, `/api/estado/avisos/${id}`, "DELETE"),
  guardarNota: (c: string, monitor: string, inicio: string, texto: string) =>
    llamar<void>(c, "/api/estado/notas", "PUT", { monitor, inicio, texto }),
  borrarNota: (c: string, monitor: string, inicio: string) =>
    llamar<void>(
      c,
      `/api/estado/notas?monitor=${encodeURIComponent(monitor)}&inicio=${encodeURIComponent(inicio)}`,
      "DELETE",
    ),
  umbrales: (c: string) => llamar<Umbrales>(c, "/api/estado/umbrales"),
  guardarUmbrales: (c: string, u: Umbrales) =>
    llamar<Umbrales>(c, "/api/estado/umbrales", "PUT", u),
};

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------
const NUM = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });

/** Milisegundos a texto corto: «0,74 s», «5 ms». */
export const segundos = (ms: number | null | undefined) =>
  ms == null
    ? "—"
    : ms < 100
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toLocaleString("es-PE", { maximumFractionDigits: 2 })} s`;

export const porcentaje = (n: number | null | undefined) =>
  n == null ? "—" : `${NUM.format(n)} %`;

export const numero = (n: number | null | undefined) => (n == null ? "—" : NUM.format(n));

export function duracion(seg: number) {
  if (seg < 60) return `${seg} s`;
  const min = Math.round(seg / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} h ${min % 60} min` : `${Math.floor(h / 24)} días`;
}

const ZONA = "America/Lima";

export const diaCorto = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, weekday: "short" })
    .format(new Date(iso))
    .replace(".", "")
    .replace(/^./, (l) => l.toUpperCase());

/** «jueves», para los textos «Qué pasó». */
export const diaLargo = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, weekday: "long" }).format(new Date(iso));

export const diaMes = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, day: "numeric", month: "short" })
    .format(new Date(iso))
    .replace(".", "");

export const horaMinuto = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );

export const fechaCorta = (iso: string) => `${diaMes(iso)} · ${horaMinuto(iso)}`;

/** «hace 30 s», «hace 5 min», «hace 2 h», «hace 3 días». */
export function hace(iso: string | number, ahora = Date.now()) {
  const seg = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000));
  if (seg < 60) return `hace ${seg} s`;
  const min = Math.round(seg / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
}

/** Quita el prefijo «OdontoSystem» de los nombres de los monitores de UptimeRobot. */
export const nombreMonitor = (n: string) => n.replace(/^OdontoSystem\s*[-·]?\s*/i, "") || n;
