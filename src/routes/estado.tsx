import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Menu,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA_CAMPO } from "@/components/estado/estilos";
import {
  SinAcceso,
  SinBackend,
  UMBRALES_POR_DEFECTO,
  duracion,
  estadoApi,
  hace,
  type Aviso,
  type AvisoNuevo,
  type EstadoChatbot,
  type EstadoCop,
  type EstadoNotificaciones,
  type EstadoSistema,
  type EstadoWeb,
  type Umbrales,
} from "@/lib/estado";
import {
  ESCENARIOS,
  avisosDemo,
  chatbotDemo,
  copDemo,
  estadoDemo,
  notificacionesDemo,
  webDemo,
  type Escenario,
} from "@/components/estado/demo";
import {
  ErrorSeccion,
  EsqueletoSeccion,
  Protegido,
  SinBackend as AvisoSinBackend,
} from "@/components/estado/ui";
import { AvisoGeneral, NecesitaAtencion, Resumen } from "@/components/estado/resumen";
import { problemasDe } from "@/components/estado/logica";
import { Caidas, Disponibilidad, UsoPorCanal } from "@/components/estado/monitoreo";
import {
  SeccionChatbot,
  SeccionCop,
  SeccionNotificaciones,
  SeccionWeb,
} from "@/components/estado/modulos";
import { SeccionAvisos, SeccionUmbrales } from "@/components/estado/gestion";

/**
 * Panel de estado del sistema (solo para el equipo).
 *
 * - Abre en «Resumen»: un aviso general, lo que necesita atención, los indicadores y los servicios.
 * - El menú lleva a cada parte: disponibilidad, uso, caídas, COP, chatbot, web y app, notificaciones,
 *   y a la gestión de avisos para usuarios y umbrales.
 * - Lee GET /api/estado cada 30 s; las demás secciones se piden al abrirlas.
 * - El backend lo protege con el usuario del equipo (METRICAS_USUARIO / METRICAS_PASSWORD de Railway).
 *   Las credenciales se guardan solo en esta pestaña (sessionStorage) y se borran al cerrarla o al salir.
 * - /estado?demo=1 abre el modo demostración: datos de ejemplo y escenarios (todo bien, Redis caído,
 *   API caída, cargando) sin llamar al backend. Sirve para la exposición.
 */
export const Route = createFileRoute("/estado")({
  head: () => ({
    meta: [{ title: "Estado del sistema | OdontoSystem" }, { name: "robots", content: "noindex" }],
  }),
  component: PanelEstado,
});

const CLAVE_SESION = "odontosystem.estado.credencial";
const CADA_MS = 30_000;

type Seccion =
  | "resumen"
  | "disponibilidad"
  | "uso"
  | "caidas"
  | "cop"
  | "chatbot"
  | "web"
  | "notificaciones"
  | "avisos"
  | "umbrales";

const MENU: { grupo: string; items: { id: Seccion; texto: string }[] }[] = [
  {
    grupo: "Sistema",
    items: [
      { id: "resumen", texto: "Resumen" },
      { id: "disponibilidad", texto: "Disponibilidad" },
      { id: "uso", texto: "Uso por canal" },
      { id: "caidas", texto: "Caídas" },
    ],
  },
  {
    grupo: "Módulos",
    items: [
      { id: "cop", texto: "Verificación COP" },
      { id: "chatbot", texto: "Chatbot" },
      { id: "web", texto: "Web y app Android" },
      { id: "notificaciones", texto: "Notificaciones" },
    ],
  },
  {
    grupo: "Gestión",
    items: [
      { id: "avisos", texto: "Avisos para usuarios" },
      { id: "umbrales", texto: "Umbrales de alerta" },
    ],
  },
];
const SECCIONES = MENU.flatMap((g) => g.items.map((i) => i.id));

/** Estado de una sección que se pide al abrirla. */
type Carga<T> =
  | { tipo: "cargando" }
  | { tipo: "ok"; datos: T; en: number }
  | { tipo: "sin-backend" }
  | { tipo: "error"; mensaje: string };

function PanelEstado() {
  // El modo demostración y la sección se leen de la URL solo en el navegador.
  const [demo, setDemo] = React.useState(false);
  const [listo, setListo] = React.useState(false);
  const [credencial, setCredencial] = React.useState<string | null>(null);
  const [errorAcceso, setErrorAcceso] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDemo(new URLSearchParams(window.location.search).get("demo") === "1");
    setCredencial(sessionStorage.getItem(CLAVE_SESION));
    setListo(true);
  }, []);

  if (!listo) return <main className="min-h-screen bg-panel" />;
  if (!demo && !credencial) {
    return (
      <Acceso
        error={errorAcceso}
        onEntrar={(c) => {
          sessionStorage.setItem(CLAVE_SESION, c);
          setErrorAcceso(null);
          setCredencial(c);
        }}
      />
    );
  }
  return (
    <Tablero
      demo={demo}
      credencial={credencial ?? ""}
      onSalir={(motivo) => {
        sessionStorage.removeItem(CLAVE_SESION);
        setErrorAcceso(motivo ?? null);
        setCredencial(null);
        if (demo) window.location.assign("/estado");
      }}
    />
  );
}

function Tablero({
  demo,
  credencial,
  onSalir,
}: {
  demo: boolean;
  credencial: string;
  onSalir: (motivo?: string) => void;
}) {
  const [seccion, setSeccionEstado] = React.useState<Seccion>("resumen");
  const [menuAbierto, setMenuAbierto] = React.useState(false);
  const [escenario, setEscenario] = React.useState<Escenario>("normal");
  const [estado, setEstado] = React.useState<EstadoSistema | null>(null);
  const [ultima, setUltima] = React.useState<number | null>(null);
  const [sinApi, setSinApi] = React.useState<{ desde: number } | null>(null);
  const [cargando, setCargando] = React.useState(false);
  const [umbrales, setUmbrales] = React.useState<Umbrales>(UMBRALES_POR_DEFECTO);
  const [borradorAviso, setBorradorAviso] = React.useState<AvisoNuevo | null>(null);
  const [, setTic] = React.useState(0);
  const principal = React.useRef<HTMLDivElement>(null);

  // La sección va en el hash (#cop) para que al recargar se quede donde estabas.
  React.useEffect(() => {
    const leer = () => {
      const h = window.location.hash.slice(1) as Seccion;
      if (SECCIONES.includes(h)) setSeccionEstado(h);
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
  }, []);
  const irA = React.useCallback((s: Seccion) => {
    setSeccionEstado(s);
    setMenuAbierto(false);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#${s}`,
    );
    principal.current?.focus();
  }, []);

  // ---- Estado general (cada 30 s) -----------------------------------------
  const cargarGeneral = React.useCallback(async () => {
    if (demo) return;
    setCargando(true);
    try {
      setEstado(await estadoApi.general(credencial));
      setUltima(Date.now());
      setSinApi(null);
    } catch (e) {
      if (e instanceof SinAcceso) onSalir("Usuario o contraseña del equipo incorrectos.");
      // La API no respondió: eso ya es información. Se mantiene lo último que se vio.
      else setSinApi((s) => s ?? { desde: Date.now() });
    } finally {
      setCargando(false);
    }
  }, [demo, credencial, onSalir]);

  React.useEffect(() => {
    if (demo) return;
    void cargarGeneral();
    const id = setInterval(() => void cargarGeneral(), CADA_MS);
    return () => clearInterval(id);
  }, [demo, cargarGeneral]);

  React.useEffect(() => {
    const id = setInterval(() => setTic((t) => t + 1), 5_000); // refresca «hace X s»
    return () => clearInterval(id);
  }, []);

  React.useEffect(() => {
    if (demo || !credencial) return;
    estadoApi
      .umbrales(credencial)
      .then(setUmbrales)
      .catch(() => setUmbrales(UMBRALES_POR_DEFECTO));
  }, [demo, credencial]);

  // ---- Modo demostración ----------------------------------------------------
  const [demoAvisos, setDemoAvisos] = React.useState<Aviso[]>(() => avisosDemo());
  const [demoChat, setDemoChat] = React.useState<EstadoChatbot>(() => chatbotDemo());
  const [demoCop, setDemoCop] = React.useState<EstadoCop>(() => copDemo("normal"));
  const [demoEstado, setDemoEstado] = React.useState<EstadoSistema | null>(null);

  React.useEffect(() => {
    if (!demo) return;
    const ahora = Date.now();
    if (escenario === "cargando") {
      setDemoEstado(null);
      setSinApi(null);
      setUltima(null);
      return;
    }
    setDemoEstado(estadoDemo(escenario === "caido" ? "normal" : escenario, ahora));
    setDemoCop(copDemo(escenario));
    setUltima(escenario === "caido" ? ahora - 90_000 : ahora);
    setSinApi(escenario === "caido" ? { desde: ahora - 60_000 } : null);
  }, [demo, escenario]);

  const e = demo ? demoEstado : estado;

  // ---- Secciones que se piden al abrirlas -------------------------------------
  const cop = useSeccion(
    seccion === "cop",
    demo,
    React.useCallback(() => estadoApi.cop(credencial), [credencial]),
    demoCop,
  );
  const chat = useSeccion(
    seccion === "chatbot",
    demo,
    React.useCallback(() => estadoApi.chatbot(credencial), [credencial]),
    demoChat,
  );
  const web = useSeccion<EstadoWeb>(
    seccion === "web",
    demo,
    React.useCallback(() => estadoApi.web(credencial), [credencial]),
    React.useMemo(() => webDemo(), []),
  );
  const notif = useSeccion<EstadoNotificaciones>(
    seccion === "notificaciones",
    demo,
    React.useCallback(() => estadoApi.notificaciones(credencial), [credencial]),
    React.useMemo(() => notificacionesDemo(), []),
  );
  const avisos = useSeccion(
    seccion === "avisos",
    demo,
    React.useCallback(() => estadoApi.avisos(credencial), [credencial]),
    demoAvisos,
  );

  // ---- Acciones (CRUD) ---------------------------------------------------------
  const opsAvisos = {
    crear: async (a: AvisoNuevo) => {
      if (demo) return setDemoAvisos((l) => [{ ...a, id: Date.now() }, ...l]);
      await estadoApi.crearAviso(credencial, a);
      avisos.recargar();
    },
    editar: async (a: Aviso) => {
      if (demo) return setDemoAvisos((l) => l.map((x) => (x.id === a.id ? a : x)));
      await estadoApi.editarAviso(credencial, a);
      avisos.recargar();
    },
    borrar: async (id: number) => {
      if (demo) return setDemoAvisos((l) => l.filter((x) => x.id !== id));
      await estadoApi.borrarAviso(credencial, id);
      avisos.recargar();
    },
  };

  const cambiarNota = (monitor: string, inicio: string, nota: string | null) =>
    setDemoEstado((s) =>
      s
        ? {
            ...s,
            disponibilidad: {
              ...s.disponibilidad,
              monitores: s.disponibilidad.monitores.map((m) =>
                m.nombre !== monitor
                  ? m
                  : {
                      ...m,
                      caidas: (m.caidas ?? []).map((c) =>
                        c.inicio === inicio ? { ...c, nota } : c,
                      ),
                    },
              ),
            },
          }
        : s,
    );
  const notas = {
    guardar: async (monitor: string, inicio: string, texto: string) => {
      if (demo) return cambiarNota(monitor, inicio, texto);
      await estadoApi.guardarNota(credencial, monitor, inicio, texto);
      await cargarGeneral();
    },
    borrar: async (monitor: string, inicio: string) => {
      if (demo) return cambiarNota(monitor, inicio, null);
      await estadoApi.borrarNota(credencial, monitor, inicio);
      await cargarGeneral();
    },
  };

  const reintentarCop = async (id: string) => {
    if (demo) {
      const quien =
        demoCop.recientes.find((r) => r.odontologo_id === id)?.odontologo ?? "El odontólogo";
      setDemoCop((d) => ({
        ...d,
        en_espera: Math.max(0, d.en_espera - 1),
        recientes: d.recientes.map((r) =>
          r.odontologo_id === id
            ? {
                ...r,
                ejecutado_en: new Date().toISOString(),
                resultado: "VERIFICADO",
                detalle: "Identidad confirmada · reintento manual",
                reintentable: false,
              }
            : r,
        ),
      }));
      return `${quien}: verificado en 2,1 s.`;
    }
    await estadoApi.reintentarCop(credencial, id);
    cop.recargar();
    return "Listo: se volvió a consultar al COP. El resultado aparece en la tabla.";
  };

  const marcarRevisado = async (texto: string, revisado: boolean) => {
    if (demo) {
      return setDemoChat((d) => ({
        ...d,
        no_entendidos: d.no_entendidos.map((m) => (m.texto === texto ? { ...m, revisado } : m)),
      }));
    }
    await estadoApi.marcarRevisado(credencial, texto, revisado);
    chat.recargar();
  };

  const guardarUmbrales = async (u: Umbrales) => {
    if (!demo) await estadoApi.guardarUmbrales(credencial, u);
    setUmbrales(u);
  };

  const avisarUsuarios = React.useCallback(() => {
    const ahora = new Date();
    const local = (d: Date) => {
      const x = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
      return x.toISOString().slice(0, 16);
    };
    setBorradorAviso({
      titulo: "Estamos teniendo problemas",
      mensaje: "Algunas funciones no están disponibles en este momento. Ya lo estamos resolviendo.",
      tipo: "URGENTE",
      web: true,
      app: true,
      desde: local(ahora),
      hasta: local(new Date(ahora.getTime() + 2 * 3600_000)),
    });
    irA("avisos");
  }, [irA]);

  // ---- Pantalla -------------------------------------------------------------
  const problemas = problemasDe(e, sinApi, umbrales);
  const actual = MENU.flatMap((g) => g.items).find((i) => i.id === seccion)!;

  const contenido = (() => {
    if (!e) return <EsqueletoSeccion />;
    switch (seccion) {
      case "resumen":
        return <Resumen e={e} u={umbrales} />;
      case "disponibilidad":
        return <Disponibilidad e={e} />;
      case "uso":
        return <UsoPorCanal e={e} />;
      case "caidas":
        return <Caidas e={e} notas={notas} />;
      case "cop":
        return (
          <Vista
            c={cop.carga}
            que="La verificación COP"
            ruta="/api/estado/cop"
            recargar={cop.recargar}
          >
            {(d) => <SeccionCop d={d} reintentar={reintentarCop} />}
          </Vista>
        );
      case "chatbot":
        return (
          <Vista
            c={chat.carga}
            que="El chatbot"
            ruta="/api/estado/chatbot"
            recargar={chat.recargar}
          >
            {(d) => <SeccionChatbot d={d} marcar={marcarRevisado} />}
          </Vista>
        );
      case "web":
        return (
          <Vista
            c={web.carga}
            que="La sección de web y app"
            ruta="/api/estado/web"
            recargar={web.recargar}
          >
            {(d) => <SeccionWeb d={d} />}
          </Vista>
        );
      case "notificaciones":
        return (
          <Vista
            c={notif.carga}
            que="La sección de notificaciones"
            ruta="/api/estado/notificaciones"
            recargar={notif.recargar}
          >
            {(d) => <SeccionNotificaciones d={d} />}
          </Vista>
        );
      case "avisos":
        return (
          <Vista
            c={avisos.carga}
            que="La gestión de avisos"
            ruta="/api/estado/avisos"
            recargar={avisos.recargar}
          >
            {(d) => (
              <SeccionAvisos
                avisos={d}
                ops={opsAvisos}
                borradorInicial={borradorAviso}
                onBorradorUsado={() => setBorradorAviso(null)}
              />
            )}
          </Vista>
        );
      case "umbrales":
        return (
          <SeccionUmbrales
            actuales={umbrales}
            p95Ahora={e.rendimiento.p95_ms ?? null}
            guardar={guardarUmbrales}
          />
        );
    }
  })();

  return (
    <div className="min-h-screen bg-panel bg-[radial-gradient(ellipse_60%_40%_at_55%_-10%,rgba(45,212,191,0.18),transparent_70%),linear-gradient(rgba(45,212,191,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(45,212,191,0.045)_1px,transparent_1px)] bg-[size:auto,40px_40px,40px_40px] font-sans text-panel-texto">
      {demo ? (
        <div className="border-b border-panel-alerta/35 bg-[#1a1405] px-4 py-2.5">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2">
            <p className="m-0 text-[13px] font-semibold text-panel-alerta-texto">
              Modo demostración · datos simulados, no es el estado real
            </p>
            <div role="radiogroup" aria-label="Escenario" className="flex flex-wrap gap-1.5">
              {ESCENARIOS.map((x) => (
                <button
                  key={x.valor}
                  type="button"
                  role="radio"
                  aria-checked={escenario === x.valor}
                  title={x.detalle}
                  onClick={() => setEscenario(x.valor)}
                  className={cn(
                    "min-h-9 rounded-lg border px-3 text-xs font-medium transition",
                    escenario === x.valor
                      ? "border-panel-alerta bg-panel-alerta text-[#1a1405]"
                      : "border-panel-alerta/40 text-panel-alerta-texto hover:bg-panel-alerta/10",
                  )}
                >
                  {x.texto}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        {/* Menú: lateral en computadora, desplegable en celular */}
        <aside className="shrink-0 px-4 pt-4 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:overflow-y-auto lg:px-5 lg:py-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/odontosystem-logo.png"
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 rounded-full shadow-[0_0_24px_rgba(45,212,191,0.45)]"
              />
              <div>
                <p className="m-0 font-display text-[17px] font-bold text-panel-claro">
                  OdontoSystem
                </p>
                <p className="m-0 font-mono text-[10px] uppercase tracking-[0.16em] text-panel-tenue">
                  Centro de control
                </p>
              </div>
            </div>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-panel-borde px-3 text-sm text-panel-texto lg:hidden"
              aria-expanded={menuAbierto}
              aria-controls="menu-panel"
              onClick={() => setMenuAbierto((v) => !v)}
            >
              {menuAbierto ? (
                <X className="h-4 w-4" aria-hidden />
              ) : (
                <Menu className="h-4 w-4" aria-hidden />
              )}
              {menuAbierto ? "Cerrar" : actual.texto}
            </button>
          </div>

          <div
            id="menu-panel"
            className={cn("mt-6 flex-col gap-5", menuAbierto ? "flex" : "hidden lg:flex")}
          >
            <nav aria-label="Secciones del panel" className="flex flex-col gap-3">
              {MENU.map((g) => (
                <div key={g.grupo}>
                  <p className="m-0 mb-1 ml-3 font-mono text-[10px] uppercase tracking-[0.16em] text-panel-tenue">
                    {g.grupo}
                  </p>
                  <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {g.items.map((i) => {
                      const activo = i.id === seccion;
                      return (
                        <li key={i.id}>
                          <button
                            type="button"
                            aria-current={activo ? "page" : undefined}
                            onClick={() => irA(i.id)}
                            className={cn(
                              "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium transition lg:min-h-9 focus-visible:outline-2 focus-visible:outline-panel-acento",
                              activo
                                ? "bg-panel-acento/10 text-cyan-50 shadow-[inset_2px_0_0_var(--color-panel-acento)]"
                                : "text-panel-suave hover:bg-white/5 hover:text-panel-texto",
                            )}
                          >
                            <span
                              aria-hidden
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                activo ? "bg-panel-acento" : "bg-slate-400/45",
                              )}
                            />
                            {i.texto}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            {e ? (
              <div className="flex flex-col gap-1.5 rounded-xl border border-panel-borde bg-panel-tarjeta/70 p-3.5">
                <p className="m-0 font-mono text-[10px] uppercase tracking-[0.16em] text-panel-tenue">
                  Versión en producción
                </p>
                <p className="m-0 font-mono text-[13px] text-panel-acento-claro">
                  {e.version.commit}
                  {e.version.rama ? ` · ${e.version.rama}` : ""}
                </p>
                <p className="m-0 text-xs text-panel-suave">
                  En línea desde hace {duracion(e.version.minutos_en_linea * 60)}
                </p>
              </div>
            ) : null}

            <section
              aria-label="Sesión del equipo"
              className="flex flex-col gap-3 rounded-2xl border border-panel-acento/20 bg-gradient-to-b from-panel-acento/[0.08] to-panel-tarjeta/85 p-3.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-panel-acento/40 bg-[#0f3b40] font-mono text-sm font-semibold text-panel-acento-claro">
                  EQ
                </div>
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-panel-claro">Equipo OdontoSystem</p>
                  <p className="m-0 truncate font-mono text-xs text-panel-suave">
                    {demo ? "modo demostración" : `usuario: ${usuarioDe(credencial)}`}
                  </p>
                </div>
              </div>
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-panel-suave">
                <dt>Rol</dt>
                <dd className="m-0 text-right text-panel-texto">Monitoreo y avisos</dd>
                <dt>Sesión</dt>
                <dd className="m-0 text-right text-panel-texto">Solo esta pestaña</dd>
              </dl>
              <button
                type="button"
                onClick={() => onSalir()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-panel-critico-texto/35 bg-panel-critico/[0.08] text-sm font-medium text-rose-100 transition hover:bg-panel-critico/15"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                {demo ? "Salir de la demo" : "Cerrar sesión"}
              </button>
            </section>
          </div>
        </aside>

        <main
          ref={principal}
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-6 pb-12 outline-none sm:px-8 lg:pt-7"
        >
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="m-0 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-panel-tenue">
                <span
                  aria-hidden
                  className={cn(
                    "h-2 w-2 rounded-full",
                    sinApi
                      ? "bg-panel-critico"
                      : "bg-panel-acento shadow-[0_0_10px_var(--color-panel-acento)]",
                  )}
                />
                {sinApi
                  ? "Sin conexión con la API"
                  : ultima
                    ? `En vivo · actualizado ${hace(ultima)}`
                    : "Conectando con la API…"}
              </p>
              <h1 className="m-0 mt-1.5 font-display text-[28px] font-bold tracking-tight text-white">
                {seccion === "resumen" ? "Estado del sistema" : actual.texto}
              </h1>
            </div>
            <div className="flex items-center gap-2.5">
              {demo ? (
                <span className="rounded-full border border-panel-alerta/40 px-2.5 py-1 font-mono text-[11px] text-panel-alerta-texto">
                  Datos de ejemplo
                </span>
              ) : null}
              <button
                type="button"
                aria-label="Actualizar ahora"
                title="Actualizar ahora"
                disabled={cargando || demo}
                onClick={() => void cargarGeneral()}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-panel-acento/25 bg-panel-acento/[0.08] text-panel-acento-claro transition hover:bg-panel-acento/15 disabled:opacity-50"
              >
                <RefreshCw className={cn("h-4 w-4", cargando && "animate-spin")} aria-hidden />
              </button>
            </div>
          </header>

          {seccion === "resumen" || sinApi || problemas.some((p) => p.tono === "critico") ? (
            <>
              <AvisoGeneral estado={e} problemas={problemas} sinApi={sinApi} ultima={ultima} />
              <NecesitaAtencion
                problemas={problemas}
                sinApi={Boolean(sinApi)}
                onAvisar={avisarUsuarios}
              />
            </>
          ) : null}

          {/* Si la API no responde, lo de abajo son los últimos datos recibidos: se atenúa. */}
          <div
            className={cn(
              "flex flex-col gap-5",
              sinApi && seccion !== "avisos" && "opacity-45 grayscale-[0.5]",
            )}
          >
            {contenido}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Pide los datos de una sección al abrirla (o usa los de ejemplo en modo demostración). */
function useSeccion<T>(activa: boolean, demo: boolean, pedir: () => Promise<T>, demoDatos: T) {
  const [carga, setCarga] = React.useState<Carga<T>>({ tipo: "cargando" });
  const [vez, setVez] = React.useState(0);
  React.useEffect(() => {
    if (demo) {
      setCarga({ tipo: "ok", datos: demoDatos, en: Date.now() });
      return;
    }
    if (!activa) return;
    let vigente = true;
    setCarga((c) => (c.tipo === "ok" ? c : { tipo: "cargando" }));
    pedir()
      .then((datos) => vigente && setCarga({ tipo: "ok", datos, en: Date.now() }))
      .catch((e: unknown) => {
        if (!vigente) return;
        // 404 o 401/403 en una sección: el backend desplegado todavía no la tiene (la ruta cae en la
        // seguridad general). No se cierra la sesión: eso solo lo decide GET /api/estado.
        if (e instanceof SinBackend || e instanceof SinAcceso) setCarga({ tipo: "sin-backend" });
        else
          setCarga({
            tipo: "error",
            mensaje: e instanceof Error ? e.message : "Error desconocido.",
          });
      });
    return () => {
      vigente = false;
    };
  }, [activa, demo, pedir, demoDatos, vez]);
  return { carga, recargar: React.useCallback(() => setVez((v) => v + 1), []) };
}

function Vista<T>({
  c,
  que,
  ruta,
  recargar,
  children,
}: {
  c: Carga<T>;
  que: string;
  ruta: string;
  recargar: () => void;
  children: (d: T) => React.ReactNode;
}) {
  if (c.tipo === "cargando") return <EsqueletoSeccion />;
  if (c.tipo === "sin-backend") return <AvisoSinBackend que={que} ruta={ruta} />;
  if (c.tipo === "error") return <ErrorSeccion mensaje={c.mensaje} reintentar={recargar} />;
  return <Protegido>{children(c.datos)}</Protegido>;
}

function usuarioDe(credencial: string) {
  try {
    return atob(credencial).split(":")[0] || "equipo";
  } catch {
    return "equipo";
  }
}

function Acceso({
  error,
  onEntrar,
}: {
  error: string | null;
  onEntrar: (credencial: string) => void;
}) {
  const [usuario, setUsuario] = React.useState("");
  const [clave, setClave] = React.useState("");
  const [verClave, setVerClave] = React.useState(false);
  const [entrando, setEntrando] = React.useState(false);
  const completo = usuario.trim() !== "" && clave !== "";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-panel p-4 font-sans text-panel-texto">
      {/* Fondo: rejilla tenue y dos halos, igual que el tablero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgb(103_232_249/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(103_232_249/0.06)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[620px] -translate-x-1/2 rounded-full bg-panel-boton/15 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 right-[-120px] h-[360px] w-[460px] rounded-full bg-panel-acento/10 blur-[120px]"
      />

      <div className="relative w-full max-w-[400px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <img
            src="/odontosystem-logo.png"
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 rounded-full shadow-[0_0_36px_rgba(45,212,191,0.5)]"
          />
          <p className="m-0 mt-4 font-display text-2xl font-bold text-panel-claro">OdontoSystem</p>
          <p className="m-0 mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-panel-acento">
            Centro de control
          </p>
        </div>

        <div className="rounded-2xl border border-panel-borde bg-panel-tarjeta/85 p-6 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] backdrop-blur sm:p-7">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-panel-boton/15 text-panel-acento">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h1 className="m-0 font-display text-lg font-semibold text-panel-claro">
                Estado del sistema
              </h1>
              <p className="m-0 mt-1 text-sm text-panel-suave">
                Acceso solo para el equipo de OdontoSystem.
              </p>
            </div>
          </div>

          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!completo) return;
              setEntrando(true);
              onEntrar(btoa(`${usuario.trim()}:${clave}`));
            }}
          >
            <label className={ETIQUETA_CAMPO}>
              Usuario
              <span className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-panel-tenue"
                  aria-hidden
                />
                <input
                  className={cn(CAMPO, "pl-9")}
                  autoComplete="username"
                  autoFocus
                  spellCheck={false}
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                />
              </span>
            </label>

            <label className={ETIQUETA_CAMPO}>
              Contraseña
              <span className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-panel-tenue"
                  aria-hidden
                />
                <input
                  className={cn(CAMPO, "pr-11 pl-9")}
                  type={verClave ? "text" : "password"}
                  autoComplete="current-password"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                />
                <button
                  type="button"
                  className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-panel-tenue transition hover:text-panel-claro focus-visible:outline-2 focus-visible:outline-panel-acento"
                  aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-pressed={verClave}
                  onClick={() => setVerClave((v) => !v)}
                >
                  {verClave ? (
                    <EyeOff className="h-4 w-4" aria-hidden />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </span>
            </label>

            {error ? (
              <p
                className="m-0 flex items-start gap-2 rounded-xl border border-panel-critico/30 bg-panel-critico/10 px-3 py-2.5 text-sm text-panel-critico-texto"
                role="alert"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className={cn(BOTON_PRIMARIO, "mt-1 w-full")}
              disabled={!completo || entrando}
            >
              {entrando ? (
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden />
              )}
              {entrando ? "Entrando…" : "Entrar"}
            </button>
          </form>

          <div className="mt-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-panel-tenue">
            <span className="h-px flex-1 bg-panel-borde" />o
            <span className="h-px flex-1 bg-panel-borde" />
          </div>

          <a
            href="/estado?demo=1"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-panel-borde text-sm font-medium text-panel-texto transition hover:border-panel-acento/40 hover:text-panel-claro focus-visible:outline-2 focus-visible:outline-panel-acento"
          >
            <PlayCircle className="h-4 w-4 text-panel-acento" aria-hidden />
            Ver modo demostración
          </a>
        </div>

        <p className="m-0 mt-5 flex items-center justify-center gap-1.5 text-xs text-panel-tenue">
          <Lock className="h-3.5 w-3.5" aria-hidden />
          Conexión cifrada · la sesión se cierra al cerrar la pestaña
        </p>
      </div>
    </main>
  );
}
