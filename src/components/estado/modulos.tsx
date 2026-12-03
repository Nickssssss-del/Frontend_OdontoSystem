/**
 * Secciones por módulo: verificación COP (scraping), chatbot, web y app, notificaciones.
 */
import * as React from "react";
import { cn } from "@/lib/utils";
import {
  diaCorto,
  diaLargo,
  fechaCorta,
  hace,
  segundos,
  type EstadoChatbot,
  type EstadoCop,
  type EstadoNotificaciones,
  type EstadoWeb,
  type ResultadoCop,
} from "@/lib/estado";
import {
  BarraHorizontal,
  BarrasApiladas,
  Frescura,
  Kpi,
  Leyenda,
  Mensaje,
  Punto,
  QuePaso,
  Tarjeta,
  Veredicto,
} from "./ui";
import { BOTON_SECUNDARIO, COLOR, type Tono } from "./estilos";

function Responsable({ nombre }: { nombre: string }) {
  return <p className="m-0 px-1 text-xs text-panel-tenue">Responsable técnico: {nombre}</p>;
}

function Intro({
  titulo,
  texto,
  estado,
}: {
  titulo: string;
  texto: string;
  estado?: React.ReactNode;
}) {
  return <Tarjeta titulo={titulo} subtitulo={texto} extra={estado} />;
}

const Rejilla = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">{children}</div>
);
const Indicadores = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-4">{children}</div>
);

function Tabla({ cabeceras, children }: { cabeceras: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="text-left font-mono text-[10px] uppercase tracking-[0.14em] text-panel-tenue">
            {cabeceras.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={cn(
                  "py-2 font-normal",
                  i === 0 ? "pr-2" : "px-2",
                  i === cabeceras.length - 1 && "text-right",
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Verificación COP
// ---------------------------------------------------------------------------
const RESULTADO: Record<ResultadoCop, { texto: string; tono: Tono }> = {
  VERIFICADO: { texto: "Verificado", tono: "ok" },
  NO_ENCONTRADO: { texto: "No encontrado", tono: "alerta" },
  OBSERVADO: { texto: "Observado", tono: "alerta" },
  SIN_RESPUESTA: { texto: "Sin respuesta", tono: "critico" },
};

export function SeccionCop({
  d,
  reintentar,
}: {
  d: EstadoCop;
  reintentar: (odontologoId: string) => Promise<string>;
}) {
  const [mensaje, setMensaje] = React.useState<{ tipo: "ok" | "error"; texto: string } | null>(
    null,
  );
  const [ocupado, setOcupado] = React.useState<string | null>(null);
  const funciona = d.salud.pagina_responde && d.salud.tabla_encontrada;
  const pctResp = d.consultas ? Math.round((d.respondieron / d.consultas) * 100) : 100;
  const tot = d.por_dia.reduce(
    (a, x) => ({
      v: a.v + x.verificado,
      n: a.n + x.no_encontrado,
      s: a.s + x.sin_respuesta,
    }),
    { v: 0, n: 0, s: 0 },
  );
  const diasSin = d.por_dia.filter((x) => x.sin_respuesta > 0).map((x) => diaLargo(x.fecha));

  const pedir = async (id: string) => {
    setOcupado(id);
    setMensaje(null);
    try {
      setMensaje({ tipo: "ok", texto: await reintentar(id) });
    } catch (e) {
      setMensaje({
        tipo: "error",
        texto: e instanceof Error ? e.message : "No se pudo reintentar.",
      });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <>
      <Intro
        titulo="Verificación COP · scraping"
        texto="El backend lee el buscador público del Colegio Odontológico del Perú para validar cada colegiatura. Si el nombre no coincide, consulta RENIEC."
        estado={
          <Veredicto tono={funciona ? "ok" : "alerta"}>
            {funciona ? "Scraper funcionando" : "La página del COP no carga"}
          </Veredicto>
        }
      />
      <Indicadores>
        <Kpi
          etiqueta="Respuesta del COP"
          valor={`${pctResp} %`}
          tono={pctResp >= 90 ? "ok" : "alerta"}
          nota={`${d.respondieron} de ${d.consultas} búsquedas respondieron (${d.ventana_dias} días).`}
        />
        <Kpi
          etiqueta="Tiempo de búsqueda"
          valor={segundos(d.tiempo_promedio_ms)}
          tono="neutro"
          nota="Promedio. El backend corta a los 10 s."
        />
        <Kpi
          etiqueta="En espera"
          valor={String(d.en_espera)}
          tono={d.en_espera ? "alerta" : "ok"}
          nota="Odontólogos que esperan reintento porque la página no cargó."
        />
        {d.cupo_reniec ? (
          <Kpi
            etiqueta="Cupo RENIEC"
            valor={`${d.cupo_reniec.usadas} / ${d.cupo_reniec.limite}`}
            tono={d.cupo_reniec.usadas / d.cupo_reniec.limite > 0.8 ? "alerta" : "neutro"}
            nota="Consultas a Factiliza usadas este mes."
          />
        ) : null}
      </Indicadores>
      <Rejilla>
        <Tarjeta
          titulo={`Búsquedas en el COP por día · ${d.ventana_dias} días`}
          subtitulo="Cada barra es un día; el número es cuántas colegiaturas se buscaron. Los colores dicen qué respondió el COP."
        >
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
            {[
              {
                t: "Verificado",
                n: tot.v,
                c: COLOR.ok,
                d: "El odontólogo existe y su nombre coincide",
              },
              {
                t: "No coincide",
                n: tot.n,
                c: COLOR.alerta,
                d: "El número no existe o el nombre es distinto",
              },
              {
                t: "Sin respuesta",
                n: tot.s,
                c: COLOR.critico,
                d: "La página no cargó; se reintenta sola",
              },
            ].map((x) => (
              <div key={x.t} className="rounded-xl border px-3 py-2" style={{ borderColor: x.c }}>
                <p className="m-0 flex items-center gap-1.5 text-[13px] text-panel-claro">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ background: x.c }}
                  />
                  {x.t}
                  <span className="ml-auto font-mono">{x.n}</span>
                </p>
                <p className="m-0 mt-0.5 text-xs text-panel-texto/80">{x.d}</p>
              </div>
            ))}
          </div>
          <BarrasApiladas
            descripcion="Búsquedas en el COP por día"
            columnas={d.por_dia.map((x) => ({
              etiqueta: diaCorto(x.fecha),
              detalle: `${diaCorto(x.fecha)}: ${x.verificado} verificados, ${x.no_encontrado} no coinciden, ${x.sin_respuesta} sin respuesta`,
              partes: [
                { valor: x.verificado, color: COLOR.ok },
                { valor: x.no_encontrado, color: COLOR.alerta },
                { valor: x.sin_respuesta, color: COLOR.critico },
              ],
            }))}
          />
          <QuePaso>
            de {tot.v + tot.n + tot.s} búsquedas, {tot.v} confirmaron al odontólogo
            {tot.n ? ` y en ${tot.n} el número no existía o el nombre no coincidía` : ""}.
            {tot.s
              ? ` Las ${tot.s} en rojo fueron veces que la página del COP no cargó (${diasSin.join(", ")}): no es un error nuestro y el sistema las reintenta solo.`
              : " La página del COP respondió siempre."}
          </QuePaso>
        </Tarjeta>
        <Tarjeta
          titulo="Salud del scraper"
          subtitulo="Si el COP cambia su página, aquí aparece en rojo antes de que lo note un odontólogo."
          extra={d.salud.revisado_en ? <Frescura texto={hace(d.salud.revisado_en)} /> : undefined}
        >
          <ul className="m-0 list-none p-0">
            {[
              {
                t: "La página responde",
                ok: d.salud.pagina_responde,
                v: d.salud.pagina_responde ? "sí" : "no",
              },
              {
                t: "Encuentra la tabla de resultados",
                ok: d.salud.tabla_encontrada,
                v: d.salud.tabla_encontrada ? "sí" : "no",
              },
              {
                t: "Tiempo dentro del límite (10 s)",
                ok: d.salud.ultimo_tiempo_ms != null && d.salud.ultimo_tiempo_ms < 10_000,
                v: segundos(d.salud.ultimo_tiempo_ms),
              },
              {
                t: "Casos enviados a RENIEC esta semana",
                ok: true,
                v: String(d.salud.derivados_reniec),
              },
            ].map((x) => (
              <li
                key={x.t}
                className="flex items-center gap-2.5 border-t border-panel-acento/[0.07] py-2.5 first:border-t-0"
              >
                <Punto tono={x.ok ? "ok" : "critico"} />
                <span className="flex-1 text-sm text-panel-claro">{x.t}</span>
                <span className="font-mono text-xs text-panel-acento-claro">{x.v}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </Rejilla>
      <Tarjeta
        titulo="Verificaciones recientes"
        subtitulo="Las que quedaron sin respuesta se reintentan solas a la 1 h, 2 h, 4 h y 8 h (máximo 5 intentos). «Reintentar ahora» adelanta el siguiente."
      >
        {mensaje ? <Mensaje tipo={mensaje.tipo}>{mensaje.texto}</Mensaje> : null}
        <Tabla cabeceras={["Cuándo", "Odontólogo", "COP", "Resultado", "Detalle", "Acción"]}>
          {d.recientes.map((v) => (
            <tr
              key={`${v.odontologo_id}-${v.ejecutado_en}`}
              className="border-t border-panel-acento/[0.08]"
            >
              <td className="py-2.5 pr-2 font-mono text-xs whitespace-nowrap text-panel-texto">
                {fechaCorta(v.ejecutado_en)}
              </td>
              <td className="px-2 py-2.5 text-panel-claro">{v.odontologo}</td>
              <td className="px-2 py-2.5 font-mono text-[13px] text-panel-acento-claro">{v.cop}</td>
              <td className="px-2 py-2.5">
                <Veredicto tono={RESULTADO[v.resultado].tono}>
                  {RESULTADO[v.resultado].texto}
                </Veredicto>
              </td>
              <td className="px-2 py-2.5 text-[13px] text-panel-texto/85">{v.detalle}</td>
              <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                {v.reintentable ? (
                  <button
                    type="button"
                    className={cn(BOTON_SECUNDARIO, "text-panel-acento-claro")}
                    disabled={ocupado === v.odontologo_id}
                    onClick={() => void pedir(v.odontologo_id)}
                  >
                    {ocupado === v.odontologo_id ? "Consultando…" : "Reintentar ahora"}
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </Tabla>
      </Tarjeta>
      <Responsable nombre="Luana" />
    </>
  );
}

// ---------------------------------------------------------------------------
// Chatbot
// ---------------------------------------------------------------------------
const INTENCION: Record<string, string> = {
  BUSCAR_ODONTOLOGO: "Buscar odontólogo",
  AGENDAR_CITA: "Agendar cita",
  SALUDO: "Saludo",
  CONSULTAR_PRECIO: "Consultar precio",
  CONSULTAR_HISTORIAL: "Mis citas (historial)",
  DESCONOCIDA: "No entendió",
};

export function SeccionChatbot({
  d,
  marcar,
}: {
  d: EstadoChatbot;
  marcar: (texto: string, revisado: boolean) => Promise<void>;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const desconocidas = d.intenciones.find((i) => i.intencion === "DESCONOCIDA")?.cantidad ?? 0;
  const entendidos = d.mensajes
    ? Math.round(((d.mensajes - desconocidas) / d.mensajes) * 100)
    : 100;
  const maxIntencion = Math.max(1, ...d.intenciones.map((i) => i.cantidad));
  const pasos = [
    { t: "Abrieron el chat", n: d.embudo.abrieron },
    { t: "Buscaron odontólogo", n: d.embudo.buscaron },
    { t: "Pidieron agendar", n: d.embudo.pidieron_agendar },
    { t: "Reservaron una cita", n: d.embudo.reservaron },
  ];
  const caida = pasos.slice(1).reduce(
    (peor, p, i) => {
      const antes = pasos[i]!.n;
      const perdida = antes - p.n;
      return perdida > peor.perdida ? { paso: p.t, perdida } : peor;
    },
    { paso: "", perdida: 0 },
  );
  const porDia = d.por_dia.map((x) => ({ x, t: x.web + x.movil }));
  const mas = porDia.reduce<(typeof porDia)[number] | null>(
    (a, b) => (!a || b.t > a.t ? b : a),
    null,
  );
  const pendientes = d.no_entendidos.filter((m) => !m.revisado).length;

  return (
    <>
      <Intro
        titulo="Chatbot · asistente de citas"
        texto={`Qué le preguntan los pacientes al bot, cuánto entiende y hasta dónde llegan en la reserva. Últimos ${d.ventana_dias} días, web y app.`}
        estado={
          <Veredicto tono={entendidos >= 80 ? "ok" : "alerta"}>
            Entiende {entendidos} % de los mensajes
          </Veredicto>
        }
      />
      <Indicadores>
        <Kpi
          etiqueta="Conversaciones"
          valor={String(d.conversaciones)}
          tono="neutro"
          nota={`${d.web} en la web · ${d.movil} en la app`}
        />
        <Kpi
          etiqueta="Mensajes de usuarios"
          valor={String(d.mensajes)}
          tono="neutro"
          nota={`${(d.conversaciones ? d.mensajes / d.conversaciones : 0).toLocaleString("es-PE", { maximumFractionDigits: 1 })} mensajes por conversación`}
        />
        <Kpi
          etiqueta="Entendidos"
          valor={`${entendidos} %`}
          tono={entendidos >= 80 ? "ok" : "alerta"}
          nota={`${desconocidas} mensajes no reconocidos`}
        />
        <Kpi
          etiqueta="Reservaron por el chat"
          valor={String(d.embudo.reservaron)}
          tono="ok"
          nota={`${d.embudo.abrieron ? Math.round((d.embudo.reservaron / d.embudo.abrieron) * 100) : 0} % de las conversaciones`}
        />
      </Indicadores>
      <Rejilla>
        <Tarjeta
          titulo="Conversaciones por día"
          subtitulo="Cada barra es un día; el número es cuántas conversaciones se abrieron."
        >
          <Leyenda
            items={[
              { color: COLOR.teal, texto: `Web · ${d.web}` },
              { color: COLOR.ambar, texto: `App · ${d.movil}` },
            ]}
          />
          <BarrasApiladas
            descripcion="Conversaciones del chatbot por día"
            columnas={d.por_dia.map((x) => ({
              etiqueta: diaCorto(x.fecha),
              detalle: `${diaCorto(x.fecha)}: ${x.web} en la web, ${x.movil} en la app`,
              partes: [
                { valor: x.web, color: COLOR.teal },
                { valor: x.movil, color: COLOR.ambar },
              ],
            }))}
          />
          <QuePaso>
            {mas
              ? `el ${diaLargo(mas.x.fecha)} fue el día con más conversaciones (${mas.t}). `
              : ""}
            {d.conversaciones
              ? `${Math.round((d.web / d.conversaciones) * 100)} % empiezan en la web y ${Math.round((d.movil / d.conversaciones) * 100)} % en la app.`
              : "No hubo conversaciones."}
          </QuePaso>
        </Tarjeta>
        <Tarjeta
          titulo="¿Qué piden los usuarios?"
          subtitulo={`Intención que detectó el bot en cada mensaje (${d.mensajes} mensajes).`}
        >
          <div className="flex flex-col gap-3">
            {[...d.intenciones]
              .sort((a, b) => b.cantidad - a.cantidad)
              .map((i) => (
                <BarraHorizontal
                  key={i.intencion}
                  etiqueta={INTENCION[i.intencion] ?? i.intencion}
                  derecha={`${i.cantidad} · ${d.mensajes ? Math.round((i.cantidad / d.mensajes) * 100) : 0} %`}
                  proporcion={i.cantidad / maxIntencion}
                  color={
                    i.intencion === "DESCONOCIDA"
                      ? COLOR.alerta
                      : i.intencion === "SALUDO"
                        ? COLOR.gris
                        : COLOR.boton
                  }
                />
              ))}
          </div>
        </Tarjeta>
      </Rejilla>
      <Tarjeta
        titulo="Embudo de reserva"
        subtitulo={`De las ${d.embudo.abrieron} conversaciones, cuántas llegaron a cada paso. Donde la barra cae más es donde se pierden los pacientes.`}
      >
        <div className="flex flex-col gap-3">
          {pasos.map((p) => (
            <div key={p.t} className="flex flex-wrap items-center gap-3">
              <span className="w-44 shrink-0 text-sm text-panel-texto">{p.t}</span>
              <div
                className="h-6 min-w-40 flex-1 overflow-hidden rounded-md bg-slate-700/30"
                aria-hidden
              >
                <div
                  className="h-full rounded-md bg-gradient-to-r from-panel-teal to-panel-acento"
                  style={{ width: `${d.embudo.abrieron ? (p.n / d.embudo.abrieron) * 100 : 0}%` }}
                />
              </div>
              <span className="w-28 shrink-0 text-right font-mono text-[13px] text-panel-claro">
                {p.n}{" "}
                <span className="text-panel-suave">
                  {d.embudo.abrieron ? Math.round((p.n / d.embudo.abrieron) * 100) : 0} %
                </span>
              </span>
            </div>
          ))}
        </div>
        {caida.perdida ? (
          <QuePaso>
            donde más pacientes se pierden es al pasar a «{caida.paso.toLowerCase()}» (
            {caida.perdida} conversaciones no siguieron). Es el paso que más conviene mejorar.
          </QuePaso>
        ) : null}
      </Tarjeta>
      <Tarjeta
        titulo="Lo que el bot no entendió"
        subtitulo="Mensajes con intención DESCONOCIDA, agrupados. Son ideas para nuevas reglas del IntentDetector. Se muestran sin datos del usuario."
        extra={<Frescura texto={`${pendientes} por revisar`} />}
      >
        {error ? <Mensaje tipo="error">{error}</Mensaje> : null}
        <Tabla cabeceras={["Mensaje", "Veces", "Acción"]}>
          {d.no_entendidos.map((m) => (
            <tr
              key={m.texto}
              className={cn("border-t border-panel-acento/[0.08]", m.revisado && "opacity-55")}
            >
              <td className="py-2.5 pr-2 text-panel-claro">«{m.texto}»</td>
              <td className="px-2 py-2.5 font-mono text-panel-alerta-texto">{m.veces}</td>
              <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                {m.revisado ? (
                  <span className="mr-2 text-[13px] text-panel-ok-texto">Revisado</span>
                ) : null}
                <button
                  type="button"
                  className={BOTON_SECUNDARIO}
                  onClick={() =>
                    void marcar(m.texto, !m.revisado).catch((e: unknown) =>
                      setError(e instanceof Error ? e.message : "No se pudo guardar."),
                    )
                  }
                >
                  {m.revisado ? "Deshacer" : "Marcar revisado"}
                </button>
              </td>
            </tr>
          ))}
        </Tabla>
      </Tarjeta>
      <Responsable nombre="Luana" />
    </>
  );
}

// ---------------------------------------------------------------------------
// Web y app Android
// ---------------------------------------------------------------------------
export function SeccionWeb({ d }: { d: EstadoWeb }) {
  const v = d.vitals;
  const filas = v
    ? [
        {
          p: "¿Cuánto tarda en verse la página?",
          valor: segundos(v.lcp_ms),
          meta: "Meta: menos de 2,5 s",
          sigla: "LCP",
          ok: v.lcp_ms <= 2500,
          bien: "Rápido",
          mal: "Lento",
        },
        {
          p: "¿Cuánto tarda en reaccionar a un clic?",
          valor: segundos(v.inp_ms),
          meta: "Meta: menos de 0,2 s",
          sigla: "INP",
          ok: v.inp_ms <= 200,
          bien: "Rápido",
          mal: "Lento",
        },
        {
          p: "¿Los botones se mueven mientras carga?",
          valor: v.cls <= 0.1 ? "Casi nada" : "Bastante",
          meta: `Medida ${v.cls.toLocaleString("es-PE")} · meta: menos de 0,1`,
          sigla: "CLS",
          ok: v.cls <= 0.1,
          bien: "Estable",
          mal: "Se mueve",
        },
      ]
    : [];
  const maxVisitas = Math.max(1, ...d.paginas.map((p) => p.visitas));
  const totalCel = d.versiones_app.reduce((s, x) => s + x.celulares, 0);
  const viejos = d.versiones_app.filter((x) => !x.actual).reduce((s, x) => s + x.celulares, 0);
  const totalErrores = d.errores.reduce((s, e) => s + e.veces, 0);
  const conVersiones = d.versiones_app.length > 0;

  return (
    <>
      <Intro
        titulo="Web y app Android"
        texto="Cómo lo viven los usuarios en su navegador y en su celular: velocidad de carga, errores en pantalla y versiones de la app."
      />
      <Indicadores>
        <Kpi
          etiqueta="Carga de la web"
          valor={v ? segundos(v.lcp_ms) : "—"}
          tono={!v ? "neutro" : v.lcp_ms <= 2500 ? "ok" : "alerta"}
          nota={
            v
              ? `Medido en ${v.muestras} visitas reales.`
              : "Aparece cuando la web envíe sus mediciones."
          }
        />
        <Kpi
          etiqueta="Errores en pantalla"
          valor={String(totalErrores)}
          tono={totalErrores ? "alerta" : "ok"}
          nota={`En 7 días · ${d.errores.length} tipos distintos`}
        />
        <Kpi
          etiqueta="App Android"
          valor={conVersiones ? String(totalCel) : "—"}
          tono="neutro"
          nota={
            conVersiones
              ? "Celulares con la app registrada."
              : "La app todavía no informa su versión."
          }
        />
        <Kpi
          etiqueta="Con versión vieja"
          valor={conVersiones ? String(viejos) : "—"}
          tono={!conVersiones ? "neutro" : viejos ? "alerta" : "ok"}
          nota={
            !conVersiones
              ? "Aparece cuando la app informe su versión."
              : viejos
                ? "No reciben las últimas mejoras."
                : "Todos tienen la última versión."
          }
        />
      </Indicadores>
      <Rejilla>
        <Tarjeta
          titulo="Velocidad de la web"
          subtitulo="Medido en los navegadores de los usuarios reales. Las metas son las que recomienda Google."
        >
          {filas.length ? (
            <ul className="m-0 list-none p-0">
              {filas.map((f) => (
                <li
                  key={f.sigla}
                  className="flex flex-wrap items-center gap-3 border-t border-panel-acento/[0.07] py-3 first:border-t-0"
                >
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="m-0 text-[15px] text-panel-claro">{f.p}</p>
                    <p className="m-0 mt-0.5 text-xs text-panel-texto/75">
                      {f.meta} <span className="font-mono text-panel-tenue">· {f.sigla}</span>
                    </p>
                  </div>
                  <span className="font-mono text-xl font-semibold text-panel-claro">
                    {f.valor}
                  </span>
                  <Veredicto tono={f.ok ? "ok" : "alerta"}>{f.ok ? f.bien : f.mal}</Veredicto>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-panel-texto/85">
              Todavía no hay mediciones de los navegadores.
            </p>
          )}
        </Tarjeta>
        <Tarjeta
          titulo="Páginas más visitadas · 7 días"
          subtitulo="La barra es cuántas visitas tuvo; a la derecha, cuánto tardó en cargar."
        >
          {d.paginas.length ? (
            <div className="flex flex-col gap-3">
              {d.paginas.map((p) => (
                <BarraHorizontal
                  key={p.ruta}
                  etiqueta={<span className="font-mono text-[13px]">{p.ruta}</span>}
                  derecha={
                    <>
                      {p.visitas} ·{" "}
                      <span
                        className={
                          p.carga_ms > 2500 ? "text-panel-alerta-texto" : "text-panel-ok-texto"
                        }
                      >
                        {segundos(p.carga_ms)}
                      </span>
                    </>
                  }
                  proporcion={p.visitas / maxVisitas}
                  color="#f9a8d4"
                />
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-panel-texto/85">
              Todavía no hay visitas medidas esta semana.
            </p>
          )}
        </Tarjeta>
      </Rejilla>
      <Rejilla>
        <Tarjeta
          titulo="Errores en pantalla · 7 días"
          subtitulo="Errores de JavaScript que vieron los usuarios, agrupados."
        >
          {d.errores.length ? (
            <ul className="m-0 list-none p-0">
              {d.errores.map((e) => (
                <li
                  key={e.mensaje}
                  className="flex gap-3 border-t border-panel-acento/[0.07] py-2.5 first:border-t-0"
                >
                  <span className="self-start rounded-md border border-panel-critico/35 px-1.5 py-0.5 font-mono text-xs text-panel-critico-texto">
                    ×{e.veces}
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 font-mono text-[13px] break-words text-panel-claro">
                      {e.mensaje}
                    </p>
                    <p className="m-0 mt-0.5 text-xs text-panel-texto/75">
                      {e.ruta} · {e.navegador} · último {hace(e.ultimo)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-panel-ok-texto">Ningún error en pantalla esta semana.</p>
          )}
        </Tarjeta>
        <Tarjeta
          titulo="Versiones de la app instaladas"
          subtitulo="Celulares que abrieron la app en los últimos 30 días, según la versión que tienen."
        >
          {conVersiones ? (
            <div className="flex flex-col gap-3">
              {d.versiones_app.map((x) => (
                <BarraHorizontal
                  key={x.version}
                  etiqueta={<span className="font-mono">{x.version}</span>}
                  derecha={`${x.celulares} · ${x.actual ? "actual" : "vieja"}`}
                  proporcion={totalCel ? x.celulares / totalCel : 0}
                  color={x.actual ? COLOR.ok : COLOR.alerta}
                  alto={18}
                />
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-panel-texto/85">
              Ningún celular abrió la app en los últimos 30 días. Cada celular aparece aquí cuando
              abre la app.
            </p>
          )}
        </Tarjeta>
      </Rejilla>
      <Responsable nombre="Nicole" />
    </>
  );
}

// ---------------------------------------------------------------------------
// Notificaciones y constancias
// ---------------------------------------------------------------------------
export function SeccionNotificaciones({ d }: { d: EstadoNotificaciones }) {
  const porDia = d.por_dia.map((x) => ({ x, t: x.correos + x.push }));
  const mas = porDia.reduce<(typeof porDia)[number] | null>(
    (a, b) => (!a || b.t > a.t ? b : a),
    null,
  );
  const dep = d.dependencias;
  const maxDep = dep ? Math.max(1, dep.criticas, dep.altas, dep.medias, dep.bajas) : 1;
  return (
    <>
      <Intro
        titulo="Notificaciones y constancias"
        texto="Correos y avisos push que salen del sistema, constancias en PDF y el análisis de seguridad de las librerías del backend."
      />
      <Indicadores>
        <Kpi
          etiqueta="Correos enviados"
          valor={String(d.correos)}
          tono="neutro"
          nota={`${d.ventana_dias} días · ${d.fallidos} fallaron`}
        />
        <Kpi
          etiqueta="Avisos push"
          valor={String(d.push)}
          tono="neutro"
          nota={`Firebase · ${d.ventana_dias} días`}
        />
        <Kpi
          etiqueta="Envíos fallidos"
          valor={String(d.fallidos)}
          tono={d.fallidos ? "alerta" : "ok"}
          nota={`${d.fallos.filter((f) => f.reenviado).length} reenviados · ${d.fallos.filter((f) => !f.reenviado).length} no entregados`}
        />
        <Kpi
          etiqueta="Constancias PDF"
          valor={String(d.constancias)}
          tono="neutro"
          nota={`Pagos verificados en ${d.ventana_dias} días: cada uno tiene su PDF`}
        />
      </Indicadores>
      <Tarjeta
        titulo="Avisos enviados por día"
        subtitulo="Cada barra es un día; el número es el total de correos y notificaciones push."
      >
        <Leyenda
          items={[
            { color: "#fdba74", texto: `Correo · ${d.correos}` },
            { color: COLOR.acento, texto: `Push · ${d.push}` },
          ]}
        />
        <BarrasApiladas
          descripcion="Correos y avisos push por día"
          columnas={d.por_dia.map((x) => ({
            etiqueta: diaCorto(x.fecha),
            detalle: `${diaCorto(x.fecha)}: ${x.correos} correos, ${x.push} push`,
            partes: [
              { valor: x.correos, color: "#fdba74" },
              { valor: x.push, color: COLOR.acento },
            ],
          }))}
        />
        <QuePaso>
          {mas ? `el ${diaLargo(mas.x.fecha)} salieron más avisos (${mas.t}). ` : ""}
          {d.fallidos
            ? `De ${d.correos} correos fallaron ${d.fallidos}; abajo está el detalle.`
            : `Los ${d.correos} correos se entregaron sin fallos.`}
        </QuePaso>
      </Tarjeta>
      <Rejilla>
        <Tarjeta titulo="Envíos que fallaron">
          {d.fallos.length ? (
            <ul className="m-0 list-none p-0">
              {d.fallos.map((f) => (
                <li
                  key={`${f.que}-${f.en}`}
                  className="flex justify-between gap-3 border-t border-panel-acento/[0.07] py-2.5 first:border-t-0"
                >
                  <div className="min-w-0">
                    <p className="m-0 text-sm text-panel-claro">{f.que}</p>
                    <p className="m-0 mt-0.5 font-mono text-xs text-panel-texto/75">
                      {f.detalle} · {fechaCorta(f.en)}
                    </p>
                  </div>
                  <Veredicto tono={f.reenviado ? "ok" : "critico"}>
                    {f.reenviado ? "Reenviado" : "No entregado"}
                  </Veredicto>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-panel-ok-texto">Ningún envío falló.</p>
          )}
        </Tarjeta>
        <Tarjeta
          titulo="Seguridad de dependencias"
          subtitulo="Librerías del backend con vulnerabilidades conocidas, según el último análisis (OWASP dependency-check)."
          extra={dep ? <Frescura texto={hace(dep.analizado_en)} /> : undefined}
        >
          {dep ? (
            <>
              <div className="flex flex-col gap-3">
                {[
                  { t: "Críticas", n: dep.criticas, c: COLOR.critico },
                  { t: "Altas", n: dep.altas, c: "#fb923c" },
                  { t: "Medias", n: dep.medias, c: COLOR.alerta },
                  { t: "Bajas", n: dep.bajas, c: "#94a3b8" },
                ].map((x) => (
                  <BarraHorizontal
                    key={x.t}
                    etiqueta={x.t}
                    derecha={String(x.n)}
                    proporcion={x.n / maxDep}
                    color={x.c}
                    alto={12}
                  />
                ))}
              </div>
              <QuePaso>
                {dep.criticas + dep.altas === 0
                  ? `no hay vulnerabilidades críticas ni altas. ${dep.justificadas ? `${dep.justificadas} medias están revisadas y justificadas.` : ""}`
                  : `hay ${dep.criticas + dep.altas} vulnerabilidades críticas o altas: conviene actualizar esas librerías.`}
              </QuePaso>
            </>
          ) : (
            <p className="m-0 text-sm text-panel-texto/85">
              El análisis lo hace GitHub Actions en cada cambio (workflow «Seguridad»): el resultado
              está en la pestaña Actions del repositorio del backend.
            </p>
          )}
        </Tarjeta>
      </Rejilla>
      <Responsable nombre="Sebastián" />
    </>
  );
}
