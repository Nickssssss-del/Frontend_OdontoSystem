/**
 * Lógica del panel de estado sin pantalla: arma la lista de servicios, detecta qué necesita
 * atención y escribe los textos «Qué pasó» a partir de los datos. Se prueba sin navegador.
 */
import {
  diaMes,
  duracion,
  hace,
  horaMinuto,
  nombreMonitor,
  porcentaje,
  segundos,
  type AvisoNuevo,
  type Caida,
  type EstadoSistema,
  type Monitor,
  type Nivel,
  type Umbrales,
} from "@/lib/estado";
import { tonoDe, type Tono } from "./estilos";

const TREINTA_DIAS = 30 * 24 * 3600 * 1000;

const SIETE_DIAS = 7 * 24 * 3600 * 1000;

const nivelMonitor = (e: Monitor["estado"]): Nivel =>
  e === "ARRIBA" ? "OK" : e === "CAIDO" ? "CRITICO" : "SIN_DATOS";

export type Fila = { nombre: string; nivel: Nivel; detalle: string; valor: string; nota?: string };

export function armarFilas(e: EstadoSistema): Fila[] {
  const monitores = e.disponibilidad.estado === "OK" ? e.disponibilidad.monitores : [];
  const usados = new Set<Monitor>();
  const buscar = (texto: string) => {
    const m = monitores.find((x) => !usados.has(x) && x.nombre.toLowerCase().includes(texto));
    if (m) usados.add(m);
    return m;
  };
  const enLinea = (m?: Monitor) =>
    m?.disponibilidad30d != null ? `${porcentaje(m.disponibilidad30d)} en línea (30 días)` : null;
  const caidaReciente = (m?: Monitor) => {
    const c = m?.ultima_caida;
    if (!c || Date.now() - new Date(c.inicio).getTime() > SIETE_DIAS) return undefined;
    return `Se cayó ${hace(c.inicio)} durante ${duracion(c.duracion_segundos)}`;
  };
  const conNota = (f: Omit<Fila, "nota">, nota?: string): Fila => (nota ? { ...f, nota } : f);

  const filas: Fila[] = e.servicios.map((s) => {
    if (s.nombre === "API") {
      const m = buscar("api");
      const nivel = m && nivelMonitor(m.estado) === "CRITICO" ? "CRITICO" : s.nivel;
      return conNota(
        {
          nombre: "API",
          nivel,
          detalle: enLinea(m) ?? s.detalle,
          valor: segundos(m?.respuesta_promedio_ms),
        },
        caidaReciente(m),
      );
    }
    return { nombre: s.nombre, nivel: s.nivel, detalle: s.detalle, valor: segundos(s.latencia_ms) };
  });
  const web = buscar("web");
  if (web) {
    filas.push(
      conNota(
        {
          nombre: "Web",
          nivel: nivelMonitor(web.estado),
          detalle: enLinea(web) ?? "Portal en Vercel",
          valor: segundos(web.respuesta_promedio_ms),
        },
        caidaReciente(web),
      ),
    );
  }
  const c = e.canales;
  if (c) {
    const activos =
      c.dispositivos_activos != null ? ` · ${c.dispositivos_activos} celulares activos` : "";
    filas.push({
      nombre: "App Android",
      // La app no tiene servidor propio: si nadie entra en la semana se marca en gris, sin alarmar.
      nivel: c.app_android > 0 ? "OK" : "SIN_DATOS",
      detalle: `${c.app_android} sesiones en ${c.ventana_dias} días${activos}`,
      valor: "vía API",
    });
  }
  for (const m of monitores.filter((x) => !usados.has(x))) {
    filas.push(
      conNota(
        {
          nombre: nombreMonitor(m.nombre),
          nivel: nivelMonitor(m.estado),
          detalle: enLinea(m) ?? "",
          valor: segundos(m.respuesta_promedio_ms),
        },
        caidaReciente(m),
      ),
    );
  }
  return filas;
}

export type Problema = {
  tono: Tono;
  titulo: string;
  efecto: string;
  hacer: string;
  desde?: string;
};

const EXPLICACION: { clave: string; titulo: string; efecto: string; hacer: string }[] = [
  {
    clave: "redis",
    titulo: "Redis no responde",
    efecto:
      "Las reservas y los inicios de sesión siguen funcionando, pero pasan todos por la base de datos y van más lentos.",
    hacer: "revisar el estado de Upstash y la variable REDIS_URL en Railway.",
  },
  {
    clave: "base de datos",
    titulo: "La base de datos no responde",
    efecto: "Nadie puede reservar, iniciar sesión ni ver sus citas.",
    hacer: "revisar el proyecto en Supabase y la conexión configurada en Railway.",
  },
  {
    clave: "cop",
    titulo: "La página del COP no carga",
    efecto:
      "Los odontólogos nuevos quedan esperando su verificación. No es un error nuestro: la página del Colegio está caída.",
    hacer: "nada por ahora; el sistema reintenta solo a la 1 h, 2 h, 4 h y 8 h.",
  },
  {
    clave: "reniec",
    titulo: "RENIEC (Factiliza) no responde",
    efecto: "Los odontólogos con nombre distinto al del COP quedan observados hasta que responda.",
    hacer: "revisar el cupo del mes y el token de Factiliza.",
  },
  {
    clave: "web",
    titulo: "La web no abre",
    efecto:
      "Los pacientes y odontólogos no pueden entrar desde el navegador. La app sigue funcionando.",
    hacer: "revisar el último despliegue en Vercel.",
  },
  {
    clave: "api",
    titulo: "La API no responde",
    efecto: "Nadie puede iniciar sesión, reservar ni pagar en la web ni en la app.",
    hacer: "abrir Railway → Deployments, revisar si el último despliegue falló y mirar los logs.",
  },
];

export function problemasDe(
  e: EstadoSistema | null,
  sinApi: { desde: number } | null,
  u: Umbrales,
): Problema[] {
  if (sinApi) {
    return [
      {
        tono: "critico",
        titulo: "La API no responde",
        efecto:
          "Nadie puede iniciar sesión, reservar ni pagar en la web ni en la app. Los pacientes ven pantallas de error.",
        hacer:
          "abrir Railway → Deployments, revisar si el último despliegue falló o se reinició y mirar los logs. UptimeRobot avisa por correo al equipo.",
        desde: `desde ${horaMinuto(new Date(sinApi.desde).toISOString())}`,
      },
      {
        tono: "neutro",
        titulo: "Lo demás no se puede comprobar",
        efecto:
          "La base de datos, Redis, el COP y el chatbot se revisan a través de la API. Mientras no responda, no se sabe cómo están.",
        hacer: "esperar a que vuelva la API; el panel vuelve a intentar solo cada 30 s.",
      },
    ];
  }
  if (!e) return [];
  const lista: Problema[] = [];
  for (const f of armarFilas(e)) {
    if (f.nivel !== "ALERTA" && f.nivel !== "CRITICO") continue;
    const nombre = f.nombre.toLowerCase();
    const x = EXPLICACION.find((d) => nombre.includes(d.clave));
    lista.push({
      tono: tonoDe(f.nivel),
      titulo: x?.titulo ?? `${f.nombre} tiene problemas`,
      efecto: x ? x.efecto : f.detalle,
      hacer: x?.hacer ?? "revisar los logs de Railway.",
    });
  }
  const r = e.rendimiento;
  const redisMal = lista.some((p) => p.titulo.startsWith("Redis"));
  if (r.p95_ms != null && r.p95_ms >= u.p95_alerta_ms) {
    lista.push({
      tono: r.p95_ms >= u.p95_critico_ms ? "critico" : "alerta",
      titulo: `El sistema responde lento (${segundos(r.p95_ms)})`,
      efecto: "Las pantallas tardan más en cargar para todos.",
      hacer: redisMal
        ? `se resuelve cuando vuelva Redis; si pasa de ${segundos(u.p95_critico_ms)}, avisar en el grupo.`
        : "revisar en Grafana qué rutas están más lentas y los logs de Railway.",
    });
  }
  if (r.porcentaje_errores >= u.errores_alerta_pct) {
    lista.push({
      tono: r.porcentaje_errores >= u.errores_critico_pct ? "critico" : "alerta",
      titulo: `Hay peticiones con error (${porcentaje(r.porcentaje_errores)})`,
      efecto: "Algunas acciones de los usuarios están fallando.",
      hacer: "revisar los logs de Railway para ver qué ruta falla.",
    });
  }
  return lista;
}

export function textoVelocidad(e: EstadoSistema, u: Umbrales) {
  const h = e.rendimiento.historial?.filter((f) => f.p95_ms != null) ?? [];
  if (h.length < 2) {
    return e.rendimiento.p95_ms == null
      ? "no hubo tráfico en los últimos 5 minutos, así que no hay nada que medir."
      : `ahora responde en ${segundos(e.rendimiento.p95_ms)}.`;
  }
  const v = h.map((f) => f.p95_ms!);
  const min = Math.min(...v);
  const max = Math.max(...v);
  const ultimo = v[v.length - 1]!;
  const pet = h.map((f) => f.peticiones_por_minuto);
  const uso = `El uso fue de ${Math.round(Math.min(...pet))} a ${Math.round(Math.max(...pet))} peticiones por minuto.`;
  if (max < u.p95_alerta_ms) {
    return `en los últimos 5 minutos respondió siempre entre ${segundos(min)} y ${segundos(max)}, por debajo de ${segundos(u.p95_alerta_ms)}. ${uso} Todo normal.`;
  }
  const primero = h.find((f) => f.p95_ms! >= u.p95_alerta_ms)!;
  return `se fue poniendo lento: pasó de ${segundos(v[0])} a ${segundos(ultimo)} y cruzó la línea amarilla ${hace(primero.en)}. ${uso}`;
}

export const caidasDe = (m: Monitor): Caida[] =>
  m.caidas?.length ? m.caidas : m.ultima_caida ? [m.ultima_caida] : [];

export function textoDisponibilidad(monitores: Monitor[]) {
  const partes = monitores.map((m) => {
    const caidas = caidasDe(m).filter(
      (c) => Date.now() - new Date(c.inicio).getTime() < TREINTA_DIAS,
    );
    const nombre = nombreMonitor(m.nombre);
    if (!caidas.length) return `la ${nombre} no se cayó`;
    const lista = caidas
      .map((c) => `el ${diaMes(c.inicio)} (${duracion(c.duracion_segundos)})`)
      .join(caidas.length > 2 ? ", " : " y ");
    return `la ${nombre} se cayó ${caidas.length === 1 ? "1 vez" : `${caidas.length} veces`}: ${lista}`;
  });
  const algunaCaida = monitores.some((m) => m.estado === "CAIDO");
  return `${partes.join("; ")}. ${
    algunaCaida
      ? "Ahora mismo hay un servicio caído."
      : "Todas las caídas volvieron solas y ahora todo está en línea."
  }`;
}

export const AVISO_VACIO: AvisoNuevo = {
  titulo: "",
  mensaje: "",
  tipo: "MANTENIMIENTO",
  web: true,
  app: true,
  desde: "",
  hasta: "",
};

export function validarAviso(a: AvisoNuevo): string | null {
  if (!a.titulo.trim()) return "Escribe un título.";
  if (!a.mensaje.trim()) return "Escribe el mensaje que verán los usuarios.";
  if (!a.web && !a.app) return "Elige dónde mostrarlo: web, app o ambas.";
  if (!a.desde || !a.hasta) return "Completa las fechas «Desde» y «Hasta».";
  if (a.hasta <= a.desde) return "La fecha «Hasta» debe ser posterior a «Desde».";
  return null;
}
