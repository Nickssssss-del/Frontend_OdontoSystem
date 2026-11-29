/**
 * Datos de ejemplo del modo demostración (/estado?demo=1).
 *
 * Solo cambian lo que se ve: no llaman al backend ni pueden romper nada. Sirven para la exposición
 * (mostrar cómo avisa el panel cuando algo falla sin tener que romper producción) y para revisar
 * el diseño de las secciones que el backend todavía no envía.
 */
import type {
  Aviso,
  EstadoChatbot,
  EstadoCop,
  EstadoNotificaciones,
  EstadoSistema,
  EstadoWeb,
} from "@/lib/estado";

export type Escenario = "normal" | "alerta" | "caido" | "cargando";

export const ESCENARIOS: { valor: Escenario; texto: string; detalle: string }[] = [
  { valor: "normal", texto: "Todo bien", detalle: "Así se ve un día normal" },
  {
    valor: "alerta",
    texto: "Redis caído",
    detalle: "Algo falla pero el sistema sigue funcionando",
  },
  { valor: "caido", texto: "API caída", detalle: "Nadie puede usar la web ni la app" },
  { valor: "cargando", texto: "Cargando", detalle: "Mientras espera la primera respuesta" },
];

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
const iso = (ms: number) => new Date(ms).toISOString();
/** Mediodía de hace `n` días. */
const diaAtras = (n: number, ahora: number) => {
  const d = new Date(ahora - n * DIA);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};
/** Lista de `n` días, del más antiguo a hoy. */
const dias = (n: number, ahora: number) =>
  Array.from({ length: n }, (_, i) => diaAtras(n - 1 - i, ahora));

export function estadoDemo(escenario: Escenario, ahora = Date.now()): EstadoSistema {
  const alerta = escenario === "alerta";
  const p95 = alerta
    ? [640, 690, 720, 760, 850, 930, 1010, 1090, 1180, 1250, 1320]
    : [620, 655, 700, 690, 742, 810, 760, 705, 698, 720, 741];
  const pet = [36, 38, 41, 40, 44, 47, 45, 43, 40, 42, 43];
  const caidaWeb = {
    inicio: iso(ahora - 2 * DIA - 3 * MIN),
    duracion_segundos: 540,
    motivo: "Service Unavailable",
    nota: "Vercel reinició el despliegue; volvió sola en 9 minutos.",
  };
  const caidaApi1 = {
    inicio: iso(ahora - 4 * DIA - 12 * 60 * MIN),
    duracion_segundos: 540,
    motivo: "Service Unavailable",
  };
  const caidaApi2 = {
    inicio: iso(ahora - 6 * DIA + 25 * MIN),
    duracion_segundos: 300,
    motivo: "Connection Timeout",
  };
  const treinta = dias(30, ahora);
  const conCaidas = (malos: number[]) =>
    treinta.map((fecha, i) => ({ fecha, disponibilidad: malos.includes(29 - i) ? 99.4 : 100 }));
  const semana = dias(7, ahora);
  const canal = [
    [6, 1, 1],
    [9, 2, 2],
    [10, 1, 2],
    [8, 1, 1],
    [11, 2, 3],
    [9, 1, 2],
    [5, 1, 1],
  ];

  return {
    general: alerta ? "ALERTA" : "OK",
    generado_en: iso(ahora),
    servicios: [
      { nombre: "API", nivel: "OK", latencia_ms: null, detalle: "Spring Boot en Railway" },
      { nombre: "Base de datos", nivel: "OK", latencia_ms: 235, detalle: "PostgreSQL (Supabase)" },
      alerta
        ? {
            nombre: "Redis",
            nivel: "ALERTA",
            latencia_ms: null,
            detalle: "Sin conexión: las reservas usan solo la base de datos",
          }
        : {
            nombre: "Redis",
            nivel: "OK",
            latencia_ms: 5,
            detalle: "Upstash: candado de reservas y login",
          },
      alerta
        ? {
            nombre: "Buscador COP",
            nivel: "ALERTA",
            latencia_ms: null,
            detalle: "La página del COP no carga · 3 en espera",
          }
        : {
            nombre: "Buscador COP",
            nivel: "OK",
            latencia_ms: 1840,
            detalle: "Última consulta hace 38 min · respondió",
          },
      {
        nombre: "RENIEC (Factiliza)",
        nivel: "OK",
        latencia_ms: 410,
        detalle: "Cupo del mes: 37 de 100 consultas",
      },
    ],
    rendimiento: {
      nivel: alerta ? "ALERTA" : "OK",
      peticiones_por_minuto: 42.6,
      p95_ms: p95[p95.length - 1] ?? null,
      porcentaje_errores: 0,
      promedio_ms: alerta ? 610 : 312,
      ventana_segundos: 300,
      historial: p95.map((v, i) => ({
        en: iso(ahora - (p95.length - 1 - i) * 30_000),
        p95_ms: v,
        peticiones_por_minuto: pet[i] ?? 40,
      })),
    },
    disponibilidad: {
      estado: "OK",
      consultado_en: iso(ahora - 40_000),
      monitores: [
        {
          nombre: "OdontoSystem API",
          estado: "ARRIBA",
          disponibilidad24h: 100,
          disponibilidad7d: 99.86,
          disponibilidad30d: 99.92,
          respuesta_promedio_ms: 302,
          ultima_caida: caidaApi1,
          caidas: [caidaApi1, caidaApi2],
          dias: conCaidas([4, 6]),
        },
        {
          nombre: "OdontoSystem Web",
          estado: "ARRIBA",
          disponibilidad24h: 100,
          disponibilidad7d: 99.91,
          disponibilidad30d: 99.95,
          respuesta_promedio_ms: 227,
          ultima_caida: caidaWeb,
          caidas: [caidaWeb],
          dias: conCaidas([2]),
        },
      ],
    },
    canales: {
      ventana_dias: 7,
      web_computadora: 58,
      web_celular: 9,
      app_android: 12,
      dispositivos_app: 5,
      dispositivos_activos: 3,
      por_dia: semana.map((fecha, i) => {
        const [pc = 0, cel = 0, app = 0] = canal[i] ?? [];
        return { fecha, web_computadora: pc, web_celular: cel, app_android: app };
      }),
    },
    version: {
      commit: "9c24387",
      rama: "main",
      mensaje: "Merge pull request #27",
      arranco_en: iso(ahora - 9 * MIN),
      minutos_en_linea: 9,
    },
  };
}

export function copDemo(escenario: Escenario, ahora = Date.now()): EstadoCop {
  const alerta = escenario === "alerta";
  const semana = dias(7, ahora);
  const valores = [
    [4, 1, 0],
    [9, 0, 1],
    [7, 1, 0],
    [5, 0, 0],
    [8, 1, 1],
    [6, 0, 0],
    [3, 0, alerta ? 3 : 0],
  ];
  return {
    ventana_dias: 7,
    consultas: alerta ? 50 : 47,
    respondieron: 45,
    tiempo_promedio_ms: 1840,
    en_espera: alerta ? 3 : 1,
    cupo_reniec: { usadas: 37, limite: 100 },
    por_dia: semana.map((fecha, i) => {
      const [verificado = 0, no_encontrado = 0, sin_respuesta = 0] = valores[i] ?? [];
      return { fecha, verificado, no_encontrado, sin_respuesta };
    }),
    salud: {
      pagina_responde: !alerta,
      tabla_encontrada: !alerta,
      ultimo_tiempo_ms: alerta ? null : 1840,
      derivados_reniec: 1,
      revisado_en: iso(ahora - 38 * MIN),
    },
    recientes: [
      {
        odontologo_id: "d1",
        ejecutado_en: iso(ahora - 38 * MIN),
        odontologo: "Dra. R. Mendoza",
        cop: "0•••8",
        resultado: "VERIFICADO",
        detalle: "Identidad confirmada · Ica",
        reintentable: false,
      },
      {
        odontologo_id: "d2",
        ejecutado_en: iso(ahora - 3 * 60 * MIN),
        odontologo: "Dr. J. Quispe",
        cop: "1•••3",
        resultado: "SIN_RESPUESTA",
        detalle: "La página no respondió · intento 2 de 5",
        reintentable: true,
      },
      {
        odontologo_id: "d3",
        ejecutado_en: iso(ahora - DIA - 10 * 60 * MIN),
        odontologo: "Dra. L. Huamán",
        cop: "0•••1",
        resultado: "OBSERVADO",
        detalle: "Nombre distinto · se consultó RENIEC",
        reintentable: false,
      },
      {
        odontologo_id: "d4",
        ejecutado_en: iso(ahora - 2 * DIA - 5 * 60 * MIN),
        odontologo: "Dr. C. Rojas",
        cop: "2•••7",
        resultado: "VERIFICADO",
        detalle: "Identidad confirmada · Lima",
        reintentable: false,
      },
      {
        odontologo_id: "d5",
        ejecutado_en: iso(ahora - 2 * DIA - 12 * 60 * MIN),
        odontologo: "Dr. P. Salas",
        cop: "9•••0",
        resultado: "NO_ENCONTRADO",
        detalle: "El número no existe en el buscador",
        reintentable: false,
      },
    ],
  };
}

export function chatbotDemo(ahora = Date.now()): EstadoChatbot {
  const semana = dias(7, ahora);
  const valores = [
    [3, 2],
    [9, 4],
    [7, 3],
    [5, 4],
    [8, 5],
    [6, 3],
    [3, 2],
  ];
  return {
    ventana_dias: 7,
    conversaciones: 64,
    web: 41,
    movil: 23,
    mensajes: 312,
    por_dia: semana.map((fecha, i) => ({
      fecha,
      web: valores[i]?.[0] ?? 0,
      movil: valores[i]?.[1] ?? 0,
    })),
    intenciones: [
      { intencion: "BUSCAR_ODONTOLOGO", cantidad: 96 },
      { intencion: "AGENDAR_CITA", cantidad: 74 },
      { intencion: "SALUDO", cantidad: 58 },
      { intencion: "DESCONOCIDA", cantidad: 40 },
      { intencion: "CONSULTAR_PRECIO", cantidad: 31 },
      { intencion: "CONSULTAR_HISTORIAL", cantidad: 13 },
    ],
    embudo: { abrieron: 64, buscaron: 45, pidieron_agendar: 31, reservaron: 22 },
    no_entendidos: [
      { texto: "¿atienden los domingos?", veces: 6, revisado: false },
      { texto: "¿aceptan Yape?", veces: 5, revisado: false },
      { texto: "quiero cancelar mi cita", veces: 4, revisado: false },
      { texto: "tengo dolor de muela, qué hago", veces: 3, revisado: false },
      { texto: "¿dónde queda el consultorio?", veces: 3, revisado: true },
      { texto: "quiero hablar con una persona", veces: 2, revisado: false },
    ],
  };
}

export function webDemo(ahora = Date.now()): EstadoWeb {
  return {
    vitals: { lcp_ms: 1900, inp_ms: 140, cls: 0.04, muestras: 318 },
    paginas: [
      { ruta: "/paciente/catalogo", visitas: 412, carga_ms: 1700 },
      { ruta: "/paciente/agendar", visitas: 233, carga_ms: 2100 },
      { ruta: "/dentist/agenda", visitas: 180, carga_ms: 1600 },
      { ruta: "/dentist/dashboard", visitas: 150, carga_ms: 2800 },
      { ruta: "/", visitas: 98, carga_ms: 1200 },
    ],
    errores: [
      {
        mensaje: "TypeError: Cannot read properties of undefined (reading 'precio')",
        veces: 3,
        ruta: "/paciente/agendar",
        navegador: "Chrome Android",
        ultimo: iso(ahora - DIA),
      },
      {
        mensaje: "ChunkLoadError: Loading chunk 14 failed",
        veces: 1,
        ruta: "/dentist/agenda",
        navegador: "Edge",
        ultimo: iso(ahora - 2 * DIA),
      },
    ],
    versiones_app: [
      { version: "1.3.0", celulares: 3, actual: true },
      { version: "1.2.1", celulares: 2, actual: false },
    ],
  };
}

export function notificacionesDemo(ahora = Date.now()): EstadoNotificaciones {
  const semana = dias(7, ahora);
  const valores = [
    [14, 6],
    [34, 18],
    [31, 16],
    [27, 13],
    [36, 19],
    [29, 15],
    [15, 7],
  ];
  return {
    ventana_dias: 7,
    correos: 186,
    push: 94,
    fallidos: 2,
    constancias: 27,
    por_dia: semana.map((fecha, i) => ({
      fecha,
      correos: valores[i]?.[0] ?? 0,
      push: valores[i]?.[1] ?? 0,
    })),
    fallos: [
      {
        que: "Correo «Cita nueva» a un odontólogo",
        detalle: "SMTP 421",
        en: iso(ahora - DIA - 6 * 60 * MIN),
        reenviado: true,
      },
      {
        que: "Correo «Alerta de strike» a un paciente",
        detalle: "Buzón lleno",
        en: iso(ahora - 3 * DIA),
        reenviado: false,
      },
    ],
    dependencias: {
      analizado_en: iso(ahora - 17 * DIA),
      criticas: 0,
      altas: 0,
      medias: 2,
      bajas: 3,
      justificadas: 2,
    },
  };
}

export function avisosDemo(ahora = Date.now()): Aviso[] {
  const local = (ms: number) => {
    const d = new Date(ms);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };
  return [
    {
      id: 1,
      titulo: "Mantenimiento programado",
      mensaje: "El domingo de 2:00 a 3:00 a. m. no se podrán reservar citas.",
      tipo: "MANTENIMIENTO",
      web: true,
      app: true,
      desde: local(ahora + DIA),
      hasta: local(ahora + DIA + 60 * MIN),
    },
    {
      id: 2,
      titulo: "Nueva versión de la app",
      mensaje: "Actualiza la app para ver tus citas sin conexión.",
      tipo: "INFORMATIVO",
      web: false,
      app: true,
      desde: local(ahora - 3 * DIA),
      hasta: local(ahora + 7 * DIA),
    },
    {
      id: 3,
      titulo: "Lentitud en reservas",
      mensaje: "Las reservas tardaron más de lo normal; ya está resuelto.",
      tipo: "URGENTE",
      web: true,
      app: true,
      desde: local(ahora - 4 * DIA),
      hasta: local(ahora - 4 * DIA + 3 * 60 * MIN),
    },
  ];
}
