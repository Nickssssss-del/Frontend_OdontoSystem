/**
 * Portada del panel: aviso general, «Necesita atención», indicadores, velocidad y servicios.
 * Los textos se arman con los datos que llegan, así que siempre describen lo que pasa de verdad.
 */
import * as React from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  duracion,
  hace,
  horaMinuto,
  nombreMonitor,
  porcentaje,
  segundos,
  type EstadoSistema,
  type Monitor,
  type Nivel,
  type Umbrales,
} from "@/lib/estado";
import { Frescura, Kpi, Punto, QuePaso, Rotulo, Tarjeta } from "./ui";
import { BOTON_PRIMARIO, CLASE_TARJETA, COLOR, tonoDe, type Tono } from "./estilos";
import { armarFilas, textoVelocidad, type Problema } from "./logica";

// ---------------------------------------------------------------------------
// Servicios: junta lo que mide el backend con los monitores de UptimeRobot
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// «Necesita atención»: cada problema con qué pasa, a quién afecta y qué hacer
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Aviso general
// ---------------------------------------------------------------------------
const BANNER: Record<Tono, { caja: string; texto: string; Icono: typeof CheckCircle2 }> = {
  ok: {
    caja: "border-panel-ok/35 from-panel-ok/15 shadow-[0_0_44px_-16px_rgba(52,211,153,0.6)]",
    texto: "text-panel-ok-texto",
    Icono: CheckCircle2,
  },
  alerta: {
    caja: "border-panel-alerta/45 from-panel-alerta/15 shadow-[0_0_44px_-16px_rgba(251,191,36,0.55)]",
    texto: "text-panel-alerta-texto",
    Icono: AlertTriangle,
  },
  critico: {
    caja: "border-panel-critico/50 from-panel-critico/20 shadow-[0_0_44px_-16px_rgba(244,63,94,0.6)]",
    texto: "text-panel-critico-texto",
    Icono: XCircle,
  },
  neutro: {
    caja: "border-panel-borde from-panel-gris/10",
    texto: "text-panel-suave",
    Icono: CheckCircle2,
  },
};

export function AvisoGeneral({
  estado,
  problemas,
  sinApi,
  ultima,
}: {
  estado: EstadoSistema | null;
  problemas: Problema[];
  sinApi: { desde: number } | null;
  ultima: number | null;
}) {
  const filas = estado ? armarFilas(estado) : [];
  const enVerde = filas.filter((f) => f.nivel === "OK").length;
  const tono: Tono = sinApi
    ? "critico"
    : problemas.some((p) => p.tono === "critico")
      ? "critico"
      : problemas.length
        ? "alerta"
        : estado
          ? "ok"
          : "neutro";
  const b = BANNER[tono];
  const titulo = sinApi
    ? "La API no responde"
    : !estado
      ? "Consultando…"
      : problemas.length === 0
        ? "Todo funciona"
        : problemas.length === 1
          ? "Hay 1 cosa que revisar"
          : `Hay ${problemas.length} cosas que revisar`;
  const sub = sinApi
    ? `Desde las ${horaMinuto(new Date(sinApi.desde).toISOString())} · la web y la app no pueden cargar datos${
        ultima
          ? ` · abajo, los últimos datos recibidos (${horaMinuto(new Date(ultima).toISOString())})`
          : ""
      }`
    : !estado
      ? "Esperando la primera respuesta del backend…"
      : `${enVerde} de ${filas.length} servicios en verde${
          problemas.length && tono !== "critico" ? " · el sistema sigue funcionando" : ""
        }${ultima ? ` · revisado ${hace(ultima)}` : ""}`;
  return (
    <section
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-2xl border bg-gradient-to-r to-panel-tarjeta/85 px-5 py-5",
        b.caja,
      )}
    >
      <div
        className={cn(
          "flex h-13 w-13 shrink-0 items-center justify-center rounded-full border border-current/40",
          b.texto,
        )}
      >
        <b.Icono className="h-7 w-7" aria-hidden />
      </div>
      <div className="min-w-0 flex-1 basis-64">
        <p className={cn("m-0 font-display text-[22px] font-bold", b.texto)}>{titulo}</p>
        <p className="m-0 mt-0.5 text-sm text-panel-texto/90">{sub}</p>
      </div>
    </section>
  );
}

export function NecesitaAtencion({
  problemas,
  sinApi,
  onAvisar,
}: {
  problemas: Problema[];
  sinApi: boolean;
  onAvisar: () => void;
}) {
  if (!problemas.length) return null;
  const grave = problemas.some((p) => p.tono === "critico");
  return (
    <section
      aria-label="Necesita atención"
      className={cn(
        CLASE_TARJETA,
        "flex flex-col gap-1",
        grave ? "border-panel-critico/45" : "border-panel-alerta/35",
      )}
    >
      <Rotulo className={grave ? "text-panel-critico-texto" : "text-panel-alerta-texto"}>
        Necesita atención
      </Rotulo>
      <ul className="m-0 mt-1 list-none p-0">
        {problemas.map((p) => (
          <li
            key={p.titulo}
            className="flex gap-3.5 border-t border-panel-alerta/15 py-3 first:border-t-0"
          >
            <Punto tono={p.tono} className="mt-1.5" />
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[15px] font-semibold text-panel-claro">{p.titulo}</p>
              <p className="m-0 mt-1 text-[13px] text-panel-texto/90">{p.efecto}</p>
              <p className="m-0 mt-1.5 text-[13px] text-panel-acento-claro">
                <strong>Qué hacer:</strong> {p.hacer}
              </p>
            </div>
            {p.desde ? (
              <span className="shrink-0 font-mono text-xs text-panel-suave">{p.desde}</span>
            ) : null}
          </li>
        ))}
      </ul>
      {sinApi ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-panel-critico/20 pt-3">
          <button type="button" className={BOTON_PRIMARIO} onClick={onAvisar}>
            Publicar aviso para los usuarios
          </button>
          <span className="text-[13px] text-panel-texto/85">
            Así los pacientes ven un mensaje en vez de un error.
          </span>
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Indicadores, velocidad y servicios
// ---------------------------------------------------------------------------
export function Indicadores({ e, u }: { e: EstadoSistema; u: Umbrales }) {
  const api = e.disponibilidad.monitores.find((m) => /api/i.test(m.nombre));
  const d30 = e.disponibilidad.estado === "OK" ? api?.disponibilidad30d : null;
  const minCaida = d30 == null ? null : Math.round(((100 - d30) / 100) * 30 * 24 * 60);
  const r = e.rendimiento;
  const sinTrafico = r.p95_ms == null;
  const tonoVel: Tono = sinTrafico
    ? "neutro"
    : r.p95_ms! >= u.p95_critico_ms
      ? "critico"
      : r.p95_ms! >= u.p95_alerta_ms
        ? "alerta"
        : "ok";
  const tonoErr: Tono =
    r.porcentaje_errores >= u.errores_critico_pct
      ? "critico"
      : r.porcentaje_errores >= u.errores_alerta_pct
        ? "alerta"
        : "ok";
  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4"
    >
      <Kpi
        etiqueta="Tiempo en línea"
        valor={porcentaje(d30)}
        tono={d30 == null ? "neutro" : d30 >= 99.5 ? "ok" : d30 >= 98 ? "alerta" : "critico"}
        veredicto={d30 == null ? "Sin datos" : d30 >= 99.5 ? "Bien" : "Revisar"}
        nota={
          minCaida == null
            ? "Se muestra cuando UptimeRobot esté configurado."
            : minCaida === 0
              ? "La API no se cayó en los últimos 30 días."
              : `En los últimos 30 días la API estuvo caída unos ${duracion(minCaida * 60)} en total.`
        }
      />
      <Kpi
        etiqueta="Velocidad de respuesta"
        valor={sinTrafico ? "—" : segundos(r.p95_ms)}
        tono={tonoVel}
        veredicto={
          sinTrafico
            ? "Sin tráfico"
            : tonoVel === "ok"
              ? "Rápido"
              : tonoVel === "alerta"
                ? "Lento"
                : "Muy lento"
        }
        nota={
          sinTrafico
            ? "Nadie usó la web ni la app en los últimos 5 minutos."
            : `Casi todas las peticiones se responden en menos de esto. Lento es más de ${segundos(u.p95_alerta_ms)}.`
        }
      />
      <Kpi
        etiqueta="Uso ahora"
        valor={`${Math.round(r.peticiones_por_minuto)} / min`}
        tono="neutro"
        veredicto={r.peticiones_por_minuto > 0 ? "En uso" : "Sin uso"}
        nota="Peticiones por minuto que llegan de la web y la app."
      />
      <Kpi
        etiqueta="Peticiones con error"
        valor={porcentaje(r.porcentaje_errores)}
        tono={tonoErr}
        veredicto={tonoErr === "ok" ? "Sin errores" : "Revisar"}
        nota={
          r.porcentaje_errores === 0
            ? "Ninguna petición falló en los últimos 5 minutos."
            : `Se revisa desde ${porcentaje(u.errores_alerta_pct)}.`
        }
      />
    </section>
  );
}

export function GraficaVelocidad({ e, u }: { e: EstadoSistema; u: Umbrales }) {
  const h = e.rendimiento.historial ?? [];
  const ancho = 600;
  const alto = 200;
  const valores = h.map((f) => f.p95_ms ?? 0);
  const tope = Math.max(u.p95_critico_ms * 1.1, ...valores);
  const y = (ms: number) => alto - (ms / tope) * (alto - 10);
  const puntos = valores
    .map(
      (v, i) => `${((i * ancho) / Math.max(1, valores.length - 1)).toFixed(1)},${y(v).toFixed(1)}`,
    )
    .join(" ");
  const ultimo = e.rendimiento.p95_ms ?? 0;
  const color =
    ultimo >= u.p95_critico_ms
      ? COLOR.critico
      : ultimo >= u.p95_alerta_ms
        ? COLOR.alerta
        : COLOR.ok;
  const maxPet = Math.max(1, ...h.map((f) => f.peticiones_por_minuto));

  return (
    <Tarjeta
      id="rendimiento"
      titulo="¿Qué tan rápido responde? · últimos 5 min"
      subtitulo="La línea es cuánto tarda el sistema en responder. Mientras quede debajo de la línea amarilla, va bien."
      extra={<Frescura texto="cada 30 s" />}
    >
      {h.length >= 2 ? (
        <>
          <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-panel-texto/90">
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="h-[3px] w-3.5" style={{ background: color }} />
              Ahora: {segundos(e.rendimiento.p95_ms)}
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="w-3.5 border-t-2 border-dashed border-panel-alerta" />
              {segundos(u.p95_alerta_ms)}: lento
            </li>
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="w-3.5 border-t-2 border-dashed border-panel-critico-texto"
              />
              {segundos(u.p95_critico_ms)}: muy lento
            </li>
          </ul>
          <svg
            viewBox={`0 0 ${ancho} ${alto}`}
            preserveAspectRatio="none"
            className="h-[180px] w-full"
            role="img"
            aria-label={`Tiempo de respuesta de los últimos 5 minutos: ${textoVelocidad(e, u)}`}
          >
            {[u.p95_alerta_ms, u.p95_critico_ms].map((lim, i) => (
              <line
                key={lim}
                x1="0"
                x2={ancho}
                y1={y(lim)}
                y2={y(lim)}
                stroke={i === 0 ? COLOR.alerta : "var(--color-panel-critico-texto)"}
                strokeOpacity="0.6"
                strokeDasharray="6 6"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polygon
              points={`${puntos} ${ancho},${alto} 0,${alto}`}
              fill={color}
              fillOpacity="0.13"
            />
            <polyline
              points={puntos}
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div>
            <Rotulo>¿Cuánta gente lo está usando?</Rotulo>
            <p className="mt-1.5 mb-2 text-[13px] text-panel-texto/85">
              Cada barra es medio minuto: más alta significa más peticiones de la web y la app.
            </p>
            <div className="flex h-16 items-end gap-1.5" aria-hidden>
              {h.map((f) => (
                <div
                  key={f.en}
                  title={`${Math.round(f.peticiones_por_minuto)} peticiones por minuto`}
                  className="flex-1 rounded-t bg-gradient-to-b from-panel-acento to-panel-teal/40"
                  style={{ height: `${(f.peticiones_por_minuto / maxPet) * 100}%` }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between font-mono text-[11px] text-panel-tenue">
              <span>hace 5 min</span>
              <span>ahora</span>
            </div>
          </div>
        </>
      ) : (
        <p className="m-0 text-sm text-panel-texto/85">
          Ahora responde en <strong className="font-mono">{segundos(e.rendimiento.p95_ms)}</strong>.
          La gráfica aparece cuando el backend envíe el historial de los últimos 5 minutos.
        </p>
      )}
      <QuePaso>{textoVelocidad(e, u)}</QuePaso>
    </Tarjeta>
  );
}

export function ListaServicios({ e }: { e: EstadoSistema }) {
  const filas = armarFilas(e);
  return (
    <Tarjeta
      id="servicios"
      titulo="Servicios"
      extra={<Frescura texto={`revisado ${hace(e.generado_en)}`} />}
      className="gap-1"
    >
      <ul className="m-0 list-none p-0">
        {filas.map((f) => {
          const tono = tonoDe(f.nivel);
          return (
            <li
              key={f.nombre}
              className="flex items-center gap-3 border-t border-panel-acento/[0.07] py-3 first:border-t-0"
            >
              <Punto tono={tono} />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-sm font-medium text-panel-claro">
                  {f.nombre}
                  <span className="sr-only">
                    :{" "}
                    {tono === "ok" ? "funciona" : tono === "neutro" ? "sin datos" : "con problemas"}
                  </span>
                </p>
                <p
                  className={cn(
                    "m-0 text-xs",
                    tono === "alerta"
                      ? "text-panel-alerta-texto"
                      : tono === "critico"
                        ? "text-panel-critico-texto"
                        : "text-panel-texto/75",
                  )}
                >
                  {f.detalle}
                </p>
                {f.nota ? <p className="m-0 text-[11px] text-panel-tenue">{f.nota}</p> : null}
              </div>
              <span className="shrink-0 font-mono text-[13px] text-panel-acento-claro">
                {f.valor}
              </span>
            </li>
          );
        })}
      </ul>
      {e.disponibilidad.estado !== "OK" ? (
        <p className="m-0 pt-2 text-xs text-panel-tenue">
          {e.disponibilidad.estado === "NO_CONFIGURADO"
            ? "La disponibilidad de UptimeRobot no está configurada (UPTIMEROBOT_API_KEY)."
            : "UptimeRobot no respondió; se reintenta en la próxima actualización."}
        </p>
      ) : null}
    </Tarjeta>
  );
}

export function Resumen({ e, u }: { e: EstadoSistema; u: Umbrales }) {
  return (
    <>
      <Indicadores e={e} u={u} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
        <GraficaVelocidad e={e} u={u} />
        <ListaServicios e={e} />
      </div>
    </>
  );
}
