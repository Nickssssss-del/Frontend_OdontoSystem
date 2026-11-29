/**
 * Gestión: avisos para los usuarios (crear, ver, editar y eliminar) y umbrales de alerta.
 */
import * as React from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  UMBRALES_POR_DEFECTO,
  segundos,
  type Aviso,
  type AvisoNuevo,
  type TipoAviso,
  type Umbrales,
} from "@/lib/estado";
import { Mensaje, Tarjeta, Veredicto } from "./ui";
import {
  BOTON_PELIGRO,
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  CAMPO,
  COLOR,
  ETIQUETA_CAMPO,
  type Tono,
} from "./estilos";
import { AVISO_VACIO, validarAviso } from "./logica";

const TIPOS: Record<
  TipoAviso,
  { texto: string; tono: Tono; fondo: string; borde: string; letra: string }
> = {
  MANTENIMIENTO: {
    texto: "Mantenimiento",
    tono: "alerta",
    fondo: "#fef3c7",
    borde: "#f59e0b",
    letra: "#92400e",
  },
  INFORMATIVO: {
    texto: "Informativo",
    tono: "neutro",
    fondo: "#e0f7fa",
    borde: "#22d3ee",
    letra: "#155e75",
  },
  URGENTE: {
    texto: "Urgente",
    tono: "critico",
    fondo: "#ffe4e6",
    borde: "#f43f5e",
    letra: "#9f1239",
  },
};

const fecha = (v: string) =>
  v
    ? new Date(v).toLocaleString("es-PE", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function estadoAviso(a: Aviso, ahora = Date.now()): { texto: string; tono: Tono } {
  if (new Date(a.hasta).getTime() < ahora) return { texto: "Terminado", tono: "neutro" };
  if (new Date(a.desde).getTime() > ahora) return { texto: "Programado", tono: "neutro" };
  return { texto: "Activo", tono: "ok" };
}

type Ops = {
  crear: (a: AvisoNuevo) => Promise<void>;
  editar: (a: Aviso) => Promise<void>;
  borrar: (id: number) => Promise<void>;
};

export function SeccionAvisos({
  avisos,
  ops,
  borradorInicial,
  onBorradorUsado,
}: {
  avisos: Aviso[];
  ops: Ops;
  borradorInicial: AvisoNuevo | null;
  onBorradorUsado: () => void;
}) {
  const [form, setForm] = React.useState<(AvisoNuevo & { id?: number }) | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [mensaje, setMensaje] = React.useState<string | null>(null);
  const [confirmar, setConfirmar] = React.useState<number | null>(null);
  const [ocupado, setOcupado] = React.useState(false);
  const titulo = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (borradorInicial) {
      setForm({ ...borradorInicial });
      setMensaje(null);
      onBorradorUsado();
    }
  }, [borradorInicial, onBorradorUsado]);

  React.useEffect(() => {
    if (form) titulo.current?.focus();
    // Solo al abrir el formulario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form === null]);

  const campo =
    <K extends keyof AvisoNuevo>(k: K) =>
    (v: AvisoNuevo[K]) => {
      setForm((f) => (f ? { ...f, [k]: v } : f));
      setError(null);
    };

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form) return;
    const problema = validarAviso(form);
    if (problema) return setError(problema);
    setOcupado(true);
    try {
      const { id, ...datos } = form;
      if (id != null) await ops.editar({ id, ...datos });
      else await ops.crear(datos);
      setMensaje(id != null ? "Aviso actualizado." : "Aviso creado.");
      setForm(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el aviso.");
    } finally {
      setOcupado(false);
    }
  };

  const borrar = async (a: Aviso) => {
    setOcupado(true);
    try {
      await ops.borrar(a.id);
      setMensaje(`Aviso «${a.titulo}» eliminado.`);
      setConfirmar(null);
      if (form?.id === a.id) setForm(null);
    } catch (e) {
      setMensaje(null);
      setError(e instanceof Error ? e.message : "No se pudo eliminar.");
    } finally {
      setOcupado(false);
    }
  };

  const t = form ? TIPOS[form.tipo] : TIPOS.MANTENIMIENTO;

  return (
    <>
      <Tarjeta
        id="avisos"
        titulo="Avisos para usuarios"
        subtitulo="Aparecen como banner en la web y en la app, solo durante su vigencia."
        extra={
          <button
            type="button"
            className={BOTON_PRIMARIO}
            onClick={() => {
              setForm({ ...AVISO_VACIO });
              setMensaje(null);
              setError(null);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden /> Nuevo aviso
          </button>
        }
      >
        {mensaje ? <Mensaje tipo="ok">{mensaje}</Mensaje> : null}
        {avisos.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase tracking-[0.14em] text-panel-tenue">
                  <th scope="col" className="py-2 pr-2 font-normal">
                    Aviso
                  </th>
                  <th scope="col" className="px-2 py-2 font-normal">
                    Tipo
                  </th>
                  <th scope="col" className="px-2 py-2 font-normal">
                    Dónde
                  </th>
                  <th scope="col" className="px-2 py-2 font-normal">
                    Vigencia
                  </th>
                  <th scope="col" className="px-2 py-2 font-normal">
                    Estado
                  </th>
                  <th scope="col" className="py-2 pl-2 text-right font-normal">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {avisos.map((a) => {
                  const est = estadoAviso(a);
                  return (
                    <tr key={a.id} className="border-t border-panel-acento/[0.08] align-top">
                      <td className="max-w-72 py-3 pr-2">
                        <p className="m-0 font-medium text-panel-claro">{a.titulo}</p>
                        <p className="m-0 mt-0.5 text-xs text-panel-texto/75">{a.mensaje}</p>
                      </td>
                      <td className="px-2 py-3">
                        <Veredicto tono={TIPOS[a.tipo].tono}>{TIPOS[a.tipo].texto}</Veredicto>
                      </td>
                      <td className="px-2 py-3 text-panel-texto">
                        {[a.web && "Web", a.app && "App"].filter(Boolean).join(" y ")}
                      </td>
                      <td className="px-2 py-3 font-mono text-xs whitespace-nowrap text-panel-texto">
                        {fecha(a.desde)} → {fecha(a.hasta)}
                      </td>
                      <td className="px-2 py-3">
                        <Veredicto tono={est.tono}>{est.texto}</Veredicto>
                      </td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        {confirmar === a.id ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="text-[13px] text-rose-100">¿Eliminar?</span>
                            <button
                              type="button"
                              className={BOTON_PELIGRO}
                              disabled={ocupado}
                              onClick={() => void borrar(a)}
                            >
                              Sí, eliminar
                            </button>
                            <button
                              type="button"
                              className={BOTON_SECUNDARIO}
                              onClick={() => setConfirmar(null)}
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex gap-2">
                            <button
                              type="button"
                              className={BOTON_SECUNDARIO}
                              onClick={() => {
                                setForm({ ...a });
                                setMensaje(null);
                                setError(null);
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className={cn(BOTON_SECUNDARIO, "text-panel-critico-texto")}
                              onClick={() => {
                                setConfirmar(a.id);
                                setMensaje(null);
                              }}
                            >
                              Eliminar
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="m-0 text-sm text-panel-texto/85">
            No hay avisos. Crea uno para anunciar un mantenimiento o una novedad.
          </p>
        )}
      </Tarjeta>

      {form ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start gap-4">
          <form onSubmit={(ev) => void guardar(ev)} noValidate>
            <Tarjeta titulo={form.id != null ? "Editar aviso" : "Nuevo aviso"}>
              <label className={ETIQUETA_CAMPO}>
                Título
                <input
                  ref={titulo}
                  className={CAMPO}
                  value={form.titulo}
                  maxLength={80}
                  placeholder="Ej.: Mantenimiento programado"
                  onChange={(e) => campo("titulo")(e.target.value)}
                />
              </label>
              <label className={ETIQUETA_CAMPO}>
                Mensaje
                <textarea
                  className={CAMPO}
                  rows={3}
                  maxLength={280}
                  value={form.mensaje}
                  placeholder="Qué verán los usuarios"
                  onChange={(e) => campo("mensaje")(e.target.value)}
                />
              </label>
              <label className={ETIQUETA_CAMPO}>
                Tipo
                <select
                  className={CAMPO}
                  value={form.tipo}
                  onChange={(e) => campo("tipo")(e.target.value as TipoAviso)}
                >
                  {(Object.keys(TIPOS) as TipoAviso[]).map((k) => (
                    <option key={k} value={k}>
                      {TIPOS[k].texto}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="m-0 flex flex-wrap gap-5 border-0 p-0 text-sm text-panel-texto">
                <legend className="mb-1.5 text-[13px] font-medium">Mostrar en</legend>
                {(["web", "app"] as const).map((k) => (
                  <label key={k} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-4.5 w-4.5 accent-panel-boton"
                      checked={form[k]}
                      onChange={(e) => campo(k)(e.target.checked)}
                    />
                    {k === "web" ? "Web" : "App Android"}
                  </label>
                ))}
              </fieldset>
              <div className="grid grid-cols-2 gap-3">
                <label className={ETIQUETA_CAMPO}>
                  Desde
                  <input
                    type="datetime-local"
                    className={CAMPO}
                    value={form.desde}
                    onChange={(e) => campo("desde")(e.target.value)}
                  />
                </label>
                <label className={ETIQUETA_CAMPO}>
                  Hasta
                  <input
                    type="datetime-local"
                    className={CAMPO}
                    value={form.hasta}
                    onChange={(e) => campo("hasta")(e.target.value)}
                  />
                </label>
              </div>
              {error ? <Mensaje tipo="error">{error}</Mensaje> : null}
              <div className="flex flex-wrap gap-2.5">
                <button type="submit" className={BOTON_PRIMARIO} disabled={ocupado}>
                  {ocupado ? "Guardando…" : "Guardar aviso"}
                </button>
                <button
                  type="button"
                  className={BOTON_SECUNDARIO}
                  onClick={() => {
                    setForm(null);
                    setError(null);
                  }}
                >
                  Cancelar
                </button>
              </div>
            </Tarjeta>
          </form>
          <Tarjeta titulo="Vista previa en la app">
            <div className="rounded-3xl border border-slate-400/25 bg-[#f4f8f9] p-4 text-[#0f2b2e]">
              <div
                className="rounded-xl border px-3.5 py-3"
                style={{ background: t.fondo, borderColor: t.borde }}
              >
                <p className="m-0 text-sm font-semibold" style={{ color: t.letra }}>
                  {form.titulo || "Título del aviso"}
                </p>
                <p className="m-0 mt-1 text-[13px] text-slate-700">
                  {form.mensaje || "El mensaje aparecerá aquí."}
                </p>
              </div>
              <div className="mt-3 flex flex-col gap-2" aria-hidden>
                <div className="h-3 w-1/2 rounded bg-[#dbe7e9]" />
                <div className="h-14 rounded-xl bg-[#e6eff1]" />
                <div className="h-14 rounded-xl bg-[#e6eff1]" />
              </div>
            </div>
            <p className="m-0 text-xs text-panel-texto/80">
              {form.web || form.app
                ? `Se verá en: ${[form.web && "la web", form.app && "la app Android"].filter(Boolean).join(" y ")}.`
                : "Aún no elegiste dónde se verá."}
            </p>
          </Tarjeta>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Umbrales de alerta
// ---------------------------------------------------------------------------
export function SeccionUmbrales({
  actuales,
  p95Ahora,
  guardar,
}: {
  actuales: Umbrales;
  p95Ahora: number | null;
  guardar: (u: Umbrales) => Promise<void>;
}) {
  const [u, setU] = React.useState(actuales);
  const [error, setError] = React.useState<string | null>(null);
  const [mensaje, setMensaje] = React.useState<string | null>(null);
  const [ocupado, setOcupado] = React.useState(false);
  React.useEffect(() => setU(actuales), [actuales]);

  const cambiar = (k: keyof Umbrales) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setU((x) => ({ ...x, [k]: Number(e.target.value) }));
    setError(null);
    setMensaje(null);
  };

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (u.p95_critico_ms <= u.p95_alerta_ms || u.errores_critico_pct <= u.errores_alerta_pct) {
      return setError("El valor crítico debe ser mayor que el de alerta.");
    }
    if (u.p95_alerta_ms < 100 || u.errores_alerta_pct < 0)
      return setError("Revisa los valores: no pueden ser tan bajos.");
    setOcupado(true);
    try {
      await guardar(u);
      setMensaje("Umbrales guardados. El panel los usa desde la próxima revisión.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setOcupado(false);
    }
  };

  const tope = Math.max(u.p95_critico_ms * 1.25, 1);
  const hoy =
    p95Ahora == null
      ? "sin tráfico ahora"
      : p95Ahora >= u.p95_critico_ms
        ? "estaría en rojo"
        : p95Ahora >= u.p95_alerta_ms
          ? "estaría en amarillo"
          : "está en verde";

  const campos: { k: keyof Umbrales; t: string; paso: number }[] = [
    { k: "p95_alerta_ms", t: "Velocidad · amarillo desde (ms)", paso: 100 },
    { k: "p95_critico_ms", t: "Velocidad · rojo desde (ms)", paso: 100 },
    { k: "errores_alerta_pct", t: "Errores · amarillo desde (%)", paso: 0.5 },
    { k: "errores_critico_pct", t: "Errores · rojo desde (%)", paso: 0.5 },
  ];

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] items-start gap-4">
      <form onSubmit={(ev) => void enviar(ev)} noValidate>
        <Tarjeta
          id="ajustes"
          titulo="Umbrales de alerta"
          subtitulo="Cuándo el panel pasa a amarillo (revisar) o a rojo (grave)."
        >
          <div className="grid grid-cols-2 gap-3">
            {campos.map((c) => (
              <label key={c.k} className={ETIQUETA_CAMPO}>
                {c.t}
                <input
                  type="number"
                  min={0}
                  step={c.paso}
                  className={cn(CAMPO, "font-mono")}
                  value={u[c.k]}
                  onChange={cambiar(c.k)}
                />
              </label>
            ))}
          </div>
          {error ? <Mensaje tipo="error">{error}</Mensaje> : null}
          {mensaje ? <Mensaje tipo="ok">{mensaje}</Mensaje> : null}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" className={BOTON_PRIMARIO} disabled={ocupado}>
              Guardar cambios
            </button>
            <button
              type="button"
              className={BOTON_SECUNDARIO}
              onClick={() => {
                setU(UMBRALES_POR_DEFECTO);
                setMensaje(
                  "Se pusieron los valores por defecto. Pulsa «Guardar cambios» para aplicarlos.",
                );
              }}
            >
              Restablecer valores
            </button>
          </div>
        </Tarjeta>
      </form>
      <Tarjeta titulo="Cómo queda la escala de velocidad">
        <div className="flex h-3.5 overflow-hidden rounded-md" aria-hidden>
          <div style={{ width: `${(u.p95_alerta_ms / tope) * 100}%`, background: COLOR.ok }} />
          <div
            style={{
              width: `${((u.p95_critico_ms - u.p95_alerta_ms) / tope) * 100}%`,
              background: COLOR.alerta,
            }}
          />
          <div className="flex-1" style={{ background: COLOR.critico }} />
        </div>
        <div className="flex justify-between font-mono text-[11px] text-panel-suave">
          <span>0</span>
          <span>{segundos(u.p95_alerta_ms)}</span>
          <span>{segundos(u.p95_critico_ms)}</span>
        </div>
        <p className="m-0 text-[13px] text-panel-texto/90">
          Ahora responde en{" "}
          <span className="font-mono text-panel-ok-texto">{segundos(p95Ahora)}</span>: {hoy}.
        </p>
      </Tarjeta>
    </div>
  );
}
