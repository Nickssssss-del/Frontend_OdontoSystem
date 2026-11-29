/**
 * Secciones de monitoreo: disponibilidad de 30 días, uso por canal y caídas con notas del equipo.
 */
import * as React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2 } from "lucide-react";
import {
  diaCorto,
  diaLargo,
  diaMes,
  duracion,
  fechaCorta,
  hace,
  nombreMonitor,
  porcentaje,
  segundos,
  type Caida,
  type EstadoSistema,
  type Monitor,
} from "@/lib/estado";
import {
  BarraHorizontal,
  BarrasApiladas,
  Frescura,
  Leyenda,
  Mensaje,
  QuePaso,
  Tarjeta,
} from "./ui";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, COLOR, ETIQUETA_CAMPO } from "./estilos";
import { caidasDe, textoDisponibilidad } from "./logica";

/** Color de un día según cuánto tiempo estuvo en línea. */
function colorDia(d: number) {
  const minCaida = ((100 - d) / 100) * 24 * 60;
  if (minCaida < 1) return COLOR.ok;
  return minCaida < 15 ? COLOR.alerta : COLOR.critico;
}

export function Disponibilidad({ e }: { e: EstadoSistema }) {
  const d = e.disponibilidad;
  if (d.estado !== "OK" || !d.monitores.length) {
    return (
      <Tarjeta titulo="¿Estuvo en línea? · últimos 30 días">
        <p className="m-0 text-sm text-panel-texto/85">
          {d.estado === "NO_CONFIGURADO"
            ? "Falta configurar UptimeRobot (UPTIMEROBOT_API_KEY en Railway)."
            : "UptimeRobot no respondió; se reintenta en la próxima actualización."}
        </p>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta
      id="disponibilidad"
      titulo="¿Estuvo en línea? · últimos 30 días"
      subtitulo="Cada cuadrito es un día. Verde: funcionó todo el día. Amarillo: se cayó un rato corto. Rojo: se cayó más de 15 minutos."
      extra={
        <Frescura
          texto={d.consultado_en ? `UptimeRobot · ${hace(d.consultado_en)}` : "UptimeRobot"}
        />
      }
    >
      {d.monitores.map((m) => (
        <div key={m.nombre} className="flex flex-col gap-2">
          <div className="flex justify-between text-sm">
            <span className="font-medium text-panel-claro">{nombreMonitor(m.nombre)}</span>
            <span className="font-mono text-panel-ok-texto">{porcentaje(m.disponibilidad30d)}</span>
          </div>
          {m.dias?.length ? (
            <div
              className="flex gap-[3px]"
              role="img"
              aria-label={`${nombreMonitor(m.nombre)}: ${porcentaje(m.disponibilidad30d)} en línea en 30 días`}
            >
              {m.dias.map((dia) => (
                <span
                  key={dia.fecha}
                  title={`${diaMes(dia.fecha)}: ${dia.disponibilidad >= 99.99 ? "sin caídas" : `${porcentaje(dia.disponibilidad)} en línea`}`}
                  className="h-7 flex-1 rounded-[3px]"
                  style={{ background: colorDia(dia.disponibilidad) }}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 font-mono text-xs text-panel-texto/85">
              <span>24 h: {porcentaje(m.disponibilidad24h)}</span>
              <span>7 días: {porcentaje(m.disponibilidad7d)}</span>
              <span>30 días: {porcentaje(m.disponibilidad30d)}</span>
            </div>
          )}
        </div>
      ))}
      {d.monitores.some((m) => m.dias?.length) ? (
        <>
          <div className="flex justify-between font-mono text-[11px] text-panel-tenue">
            <span>hace 30 días</span>
            <span>hoy</span>
          </div>
          <Leyenda
            items={[
              { color: COLOR.ok, texto: "Sin caídas" },
              { color: COLOR.alerta, texto: "Caída de menos de 15 min" },
              { color: COLOR.critico, texto: "Caída más larga" },
            ]}
          />
        </>
      ) : null}
      <p className="m-0 text-[13px] text-panel-texto/90">
        Tiempo de respuesta medido desde afuera:{" "}
        <span className="font-mono text-panel-acento-claro">
          {d.monitores
            .map((m) => `${nombreMonitor(m.nombre)} ${segundos(m.respuesta_promedio_ms)}`)
            .join(" · ")}
        </span>
      </p>
      <QuePaso>
        {textoDisponibilidad(d.monitores)}
        {d.monitores.some((m) => m.dias?.length)
          ? " Pasa el mouse sobre un cuadrito para ver su fecha."
          : ""}
      </QuePaso>
    </Tarjeta>
  );
}

export function UsoPorCanal({ e }: { e: EstadoSistema }) {
  const c = e.canales;
  if (!c) {
    return (
      <Tarjeta titulo="¿Desde dónde entran?">
        <p className="m-0 text-sm text-panel-texto/85">
          Aparece cuando el backend envíe el bloque <code className="font-mono">canales</code> de
          /api/estado.
        </p>
      </Tarjeta>
    );
  }
  const total = c.web_computadora + c.web_celular + c.app_android;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const canales = [
    { texto: "Computadora", valor: c.web_computadora, color: COLOR.teal },
    { texto: "Web en celular", valor: c.web_celular, color: COLOR.acento },
    { texto: "App Android", valor: c.app_android, color: COLOR.ambar },
  ];
  const dias = c.por_dia ?? [];
  const totales = dias.map((d) => ({ d, t: d.web_computadora + d.web_celular + d.app_android }));
  const mas = totales.reduce<(typeof totales)[number] | null>(
    (a, b) => (!a || b.t > a.t ? b : a),
    null,
  );
  const menos = totales.reduce<(typeof totales)[number] | null>(
    (a, b) => (!a || b.t < a.t ? b : a),
    null,
  );
  const principal = [...canales].sort((a, b) => b.valor - a.valor)[0]!;

  return (
    <Tarjeta
      id="uso"
      titulo={`¿Desde dónde entran? · ${c.ventana_dias} días`}
      subtitulo={
        dias.length
          ? "Cada barra es un día; el número es cuántas veces inició sesión alguien. Los colores dicen desde dónde."
          : "Cuántas veces inició sesión alguien desde cada lugar."
      }
      extra={<Frescura texto={`${total} en total`} />}
    >
      {dias.length ? (
        <BarrasApiladas
          descripcion={`Inicios de sesión por día de los últimos ${c.ventana_dias} días`}
          columnas={dias.map((d) => ({
            etiqueta: diaCorto(d.fecha),
            detalle: `${diaCorto(d.fecha)}: ${d.web_computadora} computadora, ${d.web_celular} web en celular, ${d.app_android} app`,
            partes: [
              { valor: d.web_computadora, color: COLOR.teal },
              { valor: d.web_celular, color: COLOR.acento },
              { valor: d.app_android, color: COLOR.ambar },
            ],
          }))}
        />
      ) : null}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
        {canales.map((x) => (
          <div key={x.texto} className="rounded-xl bg-panel-acento/5 px-3 py-2.5">
            <p className="m-0 flex items-center gap-1.5 text-xs text-panel-texto">
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: x.color }}
              />
              {x.texto}
            </p>
            <p className="m-0 mt-1 font-mono text-lg font-semibold text-panel-claro">
              {x.valor}{" "}
              <span className="text-xs font-normal text-panel-suave">{pct(x.valor)} %</span>
            </p>
          </div>
        ))}
      </div>
      {c.dispositivos_app != null ? (
        <p className="m-0 text-xs text-panel-texto/80">
          App instalada en {c.dispositivos_app} celulares registrados
          {c.dispositivos_activos != null ? `, ${c.dispositivos_activos} activos esta semana` : ""}.
        </p>
      ) : null}
      <QuePaso>
        {mas && menos && mas !== menos
          ? `el ${diaLargo(mas.d.fecha)} fue el día con más ingresos (${mas.t}) y el ${diaLargo(menos.d.fecha)} el que menos (${menos.t}). `
          : ""}
        La mayoría entra desde {principal.texto.toLowerCase()} ({pct(principal.valor)} %)
        {principal.texto !== "App Android"
          ? `; la app representa el ${pct(c.app_android)} %.`
          : "."}
      </QuePaso>
    </Tarjeta>
  );
}

// ---------------------------------------------------------------------------
// Caídas con notas del equipo (crear, ver, editar y borrar)
// ---------------------------------------------------------------------------
type Notas = {
  guardar: (monitor: string, inicio: string, texto: string) => Promise<void>;
  borrar: (monitor: string, inicio: string) => Promise<void>;
};

function NotaCaida({ monitor, caida, notas }: { monitor: string; caida: Caida; notas: Notas }) {
  const [editando, setEditando] = React.useState(false);
  const [borrador, setBorrador] = React.useState(caida.nota ?? "");
  const [ocupado, setOcupado] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const id = React.useId();

  const correr = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      setEditando(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la nota.");
    } finally {
      setOcupado(false);
    }
  };

  if (editando) {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <label htmlFor={id} className={ETIQUETA_CAMPO}>
          Nota del equipo
        </label>
        <textarea
          id={id}
          rows={2}
          className={CAMPO}
          value={borrador}
          placeholder="Qué pasó y cómo se resolvió"
          maxLength={500}
          onChange={(ev) => setBorrador(ev.target.value)}
        />
        {error ? <Mensaje tipo="error">{error}</Mensaje> : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={BOTON_PRIMARIO}
            disabled={ocupado || !borrador.trim()}
            onClick={() => void correr(() => notas.guardar(monitor, caida.inicio, borrador.trim()))}
          >
            Guardar nota
          </button>
          <button
            type="button"
            className={BOTON_SECUNDARIO}
            disabled={ocupado}
            onClick={() => {
              setBorrador(caida.nota ?? "");
              setEditando(false);
            }}
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }
  if (caida.nota) {
    return (
      <div className="mt-2 rounded-xl border border-panel-acento/15 bg-panel-acento/[0.06] px-3 py-2.5">
        <p className="m-0 font-mono text-[10px] uppercase tracking-[0.16em] text-panel-tenue">
          Nota del equipo
        </p>
        <p className="m-0 mt-1 mb-2 text-[13px] text-panel-texto">{caida.nota}</p>
        {error ? <Mensaje tipo="error">{error}</Mensaje> : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={BOTON_SECUNDARIO}
            onClick={() => {
              setBorrador(caida.nota ?? "");
              setEditando(true);
            }}
          >
            Editar
          </button>
          <button
            type="button"
            className={cn(BOTON_SECUNDARIO, "text-panel-critico-texto")}
            disabled={ocupado}
            onClick={() => void correr(() => notas.borrar(monitor, caida.inicio))}
          >
            Eliminar
          </button>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={cn(BOTON_SECUNDARIO, "mt-2 text-panel-acento-claro")}
      onClick={() => setEditando(true)}
    >
      + Agregar nota
    </button>
  );
}

export function Caidas({ e, notas }: { e: EstadoSistema; notas: Notas }) {
  const d = e.disponibilidad;
  const lista = d.monitores
    .flatMap((m) => caidasDe(m).map((c) => ({ c, monitor: m.nombre })))
    .sort((a, b) => new Date(b.c.inicio).getTime() - new Date(a.c.inicio).getTime());
  const semana = lista.filter(
    (x) => Date.now() - new Date(x.c.inicio).getTime() < 7 * 24 * 3600 * 1000,
  );
  const minutos = Math.round(semana.reduce((s, x) => s + x.c.duracion_segundos, 0) / 60);

  return (
    <Tarjeta
      id="caidas"
      titulo="Caídas registradas"
      subtitulo="Cada punto rojo es una vez que la web o la API dejaron de responder. El equipo puede dejar una nota con qué pasó."
      extra={
        <Frescura
          texto={
            semana.length
              ? `${semana.length} en 7 días · ${minutos} min en total`
              : "según UptimeRobot"
          }
        />
      }
    >
      {d.estado !== "OK" ? (
        <p className="m-0 text-sm text-panel-texto/85">
          No hay datos de UptimeRobot en este momento; se reintenta en la próxima actualización.
        </p>
      ) : lista.length === 0 ? (
        <p className="m-0 flex items-center gap-2 text-sm text-panel-ok-texto">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          Sin caídas en el historial reciente.
        </p>
      ) : (
        <ol className="m-0 ml-1.5 flex list-none flex-col gap-5 border-l border-panel-critico/30 py-0 pr-0 pl-6">
          {lista.map(({ c, monitor }) => (
            <li key={`${monitor}-${c.inicio}`} className="relative flex justify-between gap-3">
              <span
                aria-hidden
                className="absolute top-1.5 -left-[29px] h-2.5 w-2.5 rounded-full bg-panel-critico shadow-[0_0_10px_var(--color-panel-critico)]"
              />
              <div className="min-w-0 flex-1">
                <p className="m-0 font-medium text-panel-claro">{nombreMonitor(monitor)}</p>
                <p className="m-0 mt-0.5 font-mono text-xs text-panel-suave">
                  {fechaCorta(c.inicio)}
                </p>
                {c.motivo ? (
                  <p className="m-0 mt-0.5 text-[13px] text-panel-texto/85">{c.motivo}</p>
                ) : null}
                <NotaCaida monitor={monitor} caida={c} notas={notas} />
              </div>
              <span className="self-start rounded-md border border-panel-critico/35 bg-panel-critico/10 px-2 py-0.5 font-mono text-xs text-panel-critico-texto">
                {duracion(c.duracion_segundos)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Tarjeta>
  );
}

export function BarrasSimples({
  filas,
}: {
  filas: {
    etiqueta: React.ReactNode;
    derecha: React.ReactNode;
    proporcion: number;
    color: string;
  }[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {filas.map((f, i) => (
        <BarraHorizontal key={i} {...f} />
      ))}
    </div>
  );
}
