import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Database,
  GitCommit,
  Globe,
  Loader2,
  LogOut,
  RefreshCw,
  Server,
  ShieldCheck,
  Stethoscope,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_URL } from "@/lib/api";
import { fechaHora } from "@/lib/formato";

/**
 * Panel de estado del sistema (solo para el equipo).
 *
 * - Lee GET /api/estado del backend cada 30 s: servicios (API, base de datos, Redis), rendimiento de los
 *   últimos 5 minutos, disponibilidad según UptimeRobot, datos del negocio y la versión desplegada.
 * - El backend lo protege con el usuario del equipo (METRICAS_USUARIO / METRICAS_PASSWORD de Railway),
 *   no con las cuentas de pacientes u odontólogos. Las credenciales se guardan solo en esta pestaña
 *   (sessionStorage) y se borran al cerrarla o al pulsar «Salir».
 */
export const Route = createFileRoute("/estado")({
  head: () => ({ meta: [{ title: "Estado del sistema | OdontoSystem" }, { name: "robots", content: "noindex" }] }),
  component: PanelEstado,
});

// ---------------------------------------------------------------------------
// Contrato de GET /api/estado (snake_case, igual que el resto de la API)
// ---------------------------------------------------------------------------
type Nivel = "OK" | "ALERTA" | "CRITICO" | "SIN_DATOS";

type Servicio = { nombre: string; nivel: Nivel; latencia_ms: number | null; detalle: string };

type Rendimiento = {
  nivel: Nivel;
  peticiones_por_minuto: number;
  p95_ms: number | null;
  porcentaje_errores: number;
  promedio_ms: number;
  ventana_segundos: number;
};

type Monitor = {
  nombre: string;
  estado: "ARRIBA" | "CAIDO" | "PAUSADO" | "SIN_DATOS";
  disponibilidad24h: number | null;
  disponibilidad7d: number | null;
  disponibilidad30d: number | null;
  respuesta_promedio_ms: number | null;
  ultima_caida: { inicio: string; duracion_segundos: number; motivo: string } | null;
};

type EstadoSistema = {
  general: Nivel;
  generado_en: string;
  servicios: Servicio[];
  rendimiento: Rendimiento;
  disponibilidad: { estado: "OK" | "NO_CONFIGURADO" | "NO_DISPONIBLE"; monitores: Monitor[]; consultado_en: string | null };
  negocio: {
    citas_hoy: number | null;
    citas_proximas: number | null;
    odontologos_verificados: number | null;
    pacientes: number | null;
  };
  version: { commit: string; mensaje: string; rama: string; arranco_en: string; minutos_en_linea: number };
};

const CLAVE_SESION = "odontosystem.estado.credencial";
const CADA_MS = 30_000;

class SinAcceso extends Error {}

async function pedirEstado(credencial: string): Promise<EstadoSistema> {
  const r = await fetch(`${API_URL}/api/estado`, {
    headers: { Authorization: `Basic ${credencial}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new SinAcceso();
  if (!r.ok) throw new Error(`La API respondió ${r.status}`);
  return (await r.json()) as EstadoSistema;
}

// ---------------------------------------------------------------------------
// Pequeñas ayudas de formato y color
// ---------------------------------------------------------------------------
const ESTILO: Record<Nivel, { texto: string; clase: string; Icono: typeof CheckCircle2 }> = {
  OK: { texto: "Funciona", clase: "bg-success/10 text-success border-success/30", Icono: CheckCircle2 },
  ALERTA: { texto: "Alerta", clase: "bg-warning/10 text-warning-foreground border-warning/40", Icono: AlertTriangle },
  CRITICO: { texto: "Problema", clase: "bg-destructive/10 text-destructive border-destructive/30", Icono: XCircle },
  SIN_DATOS: { texto: "Sin datos", clase: "bg-muted text-muted-foreground border-border", Icono: Activity },
};

const nivelMonitor = (e: Monitor["estado"]): Nivel => (e === "ARRIBA" ? "OK" : e === "CAIDO" ? "CRITICO" : "SIN_DATOS");

const pct = (n: number | null) => (n == null ? "—" : `${n.toFixed(n >= 99.995 ? 0 : 2)} %`);
const ms = (n: number | null) => (n == null ? "—" : n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${Math.round(n)} ms`);
const num = (n: number | null) => (n == null ? "—" : n.toLocaleString("es-PE"));

function duracion(segundos: number) {
  if (segundos < 60) return `${segundos} s`;
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} días`;
}

function Estado({ nivel }: { nivel: Nivel }) {
  const { texto, clase, Icono } = ESTILO[nivel];
  return (
    <Badge variant="outline" className={`gap-1 ${clase}`}>
      <Icono className="h-3.5 w-3.5" aria-hidden />
      {texto}
    </Badge>
  );
}

function Dato({ etiqueta, valor, ayuda }: { etiqueta: string; valor: string; ayuda?: string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <p className="text-xl font-semibold tabular-nums">{valor}</p>
      {ayuda ? <p className="text-xs text-muted-foreground">{ayuda}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
function PanelEstado() {
  const [credencial, setCredencial] = React.useState<string | null>(null);
  const [estado, setEstado] = React.useState<EstadoSistema | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [cargando, setCargando] = React.useState(false);
  const [ultima, setUltima] = React.useState<number | null>(null);
  const [, setTic] = React.useState(0);

  // sessionStorage solo existe en el navegador (la página también se pinta en el servidor).
  React.useEffect(() => {
    setCredencial(sessionStorage.getItem(CLAVE_SESION));
  }, []);

  const cargar = React.useCallback(async (cred: string) => {
    setCargando(true);
    try {
      setEstado(await pedirEstado(cred));
      setUltima(Date.now());
      setError(null);
    } catch (e) {
      if (e instanceof SinAcceso) {
        sessionStorage.removeItem(CLAVE_SESION);
        setCredencial(null);
        setEstado(null);
        setError("Usuario o contraseña del equipo incorrectos.");
      } else {
        // La API no respondió: eso ya es información. Se mantiene lo último que se vio.
        setError("No se pudo contactar a la API. Puede estar caída o reiniciándose.");
      }
    } finally {
      setCargando(false);
    }
  }, []);

  React.useEffect(() => {
    if (!credencial) return;
    void cargar(credencial);
    const intervalo = setInterval(() => void cargar(credencial), CADA_MS);
    const reloj = setInterval(() => setTic((t) => t + 1), 5_000); // refresca «hace X s»
    return () => {
      clearInterval(intervalo);
      clearInterval(reloj);
    };
  }, [credencial, cargar]);

  if (!credencial) {
    return (
      <Acceso
        error={error}
        onEntrar={(c) => {
          sessionStorage.setItem(CLAVE_SESION, c);
          setError(null);
          setCredencial(c);
        }}
      />
    );
  }

  const salir = () => {
    sessionStorage.removeItem(CLAVE_SESION);
    setCredencial(null);
    setEstado(null);
  };

  const general = estado?.general ?? "SIN_DATOS";
  const titulo =
    !estado ? "Consultando…" : general === "OK" ? "Todo funciona" : general === "ALERTA" ? "Hay alertas" : "Hay un problema";

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">OdontoSystem · Panel del equipo</p>
            <h1 className="text-2xl font-bold">Estado del sistema</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {ultima ? `Actualizado hace ${Math.max(0, Math.round((Date.now() - ultima) / 1000))} s` : ""}
            </span>
            <Button variant="outline" size="sm" onClick={() => void cargar(credencial)} disabled={cargando}>
              <RefreshCw className={`mr-1 h-4 w-4 ${cargando ? "animate-spin" : ""}`} aria-hidden />
              Actualizar
            </Button>
            <Button variant="ghost" size="sm" onClick={salir}>
              <LogOut className="mr-1 h-4 w-4" aria-hidden />
              Salir
            </Button>
          </div>
        </header>

        <section
          className={`flex items-center gap-3 rounded-2xl border p-5 ${ESTILO[error && !estado ? "CRITICO" : general].clase}`}
          aria-live="polite"
        >
          {React.createElement(ESTILO[error && !estado ? "CRITICO" : general].Icono, { className: "h-8 w-8", "aria-hidden": true })}
          <div>
            <p className="text-lg font-semibold">{error && !estado ? "Sin respuesta de la API" : titulo}</p>
            <p className="text-sm opacity-80">
              {error ?? (estado ? `Revisado el ${fechaHora(estado.generado_en)}` : "Cargando datos del backend…")}
            </p>
          </div>
        </section>

        {estado ? (
          <>
            <Servicios servicios={estado.servicios} />
            <div className="grid gap-6 lg:grid-cols-2">
              <RendimientoCard r={estado.rendimiento} />
              <Disponibilidad d={estado.disponibilidad} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Negocio n={estado.negocio} />
              <Version v={estado.version} />
            </div>
          </>
        ) : !error ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label="Cargando" />
          </div>
        ) : null}
      </div>
    </main>
  );
}

function Acceso({ error, onEntrar }: { error: string | null; onEntrar: (credencial: string) => void }) {
  const [usuario, setUsuario] = React.useState("grafana");
  const [clave, setClave] = React.useState("");
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
            Estado del sistema
          </CardTitle>
          <CardDescription>Acceso solo para el equipo de OdontoSystem.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (usuario.trim() && clave) onEntrar(btoa(`${usuario.trim()}:${clave}`));
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="usuario">Usuario</Label>
              <Input id="usuario" autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="clave">Contraseña</Label>
              <Input
                id="clave"
                type="password"
                autoComplete="current-password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={!usuario.trim() || !clave}>
              Entrar
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

const ICONO_SERVICIO: Record<string, typeof Server> = { API: Server, "Base de datos": Database, Redis: Zap };

function Servicios({ servicios }: { servicios: Servicio[] }) {
  return (
    <section className="grid gap-4 sm:grid-cols-3">
      {servicios.map((s) => {
        const Icono = ICONO_SERVICIO[s.nombre] ?? Server;
        return (
          <Card key={s.nombre}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div className="flex items-start gap-3">
                <Icono className="mt-0.5 h-5 w-5 text-primary" aria-hidden />
                <div>
                  <p className="font-semibold">{s.nombre}</p>
                  <p className="text-sm text-muted-foreground">{s.detalle}</p>
                  {s.latencia_ms != null && s.nombre !== "API" ? (
                    <p className="text-xs text-muted-foreground">Responde en {s.latencia_ms} ms</p>
                  ) : null}
                </div>
              </div>
              <Estado nivel={s.nivel} />
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

function RendimientoCard({ r }: { r: Rendimiento }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">Rendimiento de la API</CardTitle>
          <CardDescription>Últimos {Math.round(r.ventana_segundos / 60) || 1} min · alerta si p95 ≥ 1 s o errores ≥ 1 %</CardDescription>
        </div>
        <Estado nivel={r.nivel} />
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        <Dato etiqueta="Tiempo de respuesta p95" valor={ms(r.p95_ms)} ayuda="Límite: 2 s" />
        <Dato etiqueta="Peticiones por minuto" valor={r.peticiones_por_minuto.toLocaleString("es-PE")} />
        <Dato etiqueta="Errores del servidor (5xx)" valor={`${r.porcentaje_errores} %`} />
        <Dato etiqueta="Tiempo promedio" valor={ms(r.p95_ms == null ? null : r.promedio_ms)} />
      </CardContent>
    </Card>
  );
}

function Disponibilidad({ d }: { d: EstadoSistema["disponibilidad"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Disponibilidad (UptimeRobot)</CardTitle>
        <CardDescription>Revisión cada 5 minutos desde fuera del servidor</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {d.estado !== "OK" ? (
          <p className="text-sm text-muted-foreground">
            {d.estado === "NO_CONFIGURADO"
              ? "Falta la variable UPTIMEROBOT_API_KEY en Railway."
              : "UptimeRobot no respondió; se reintenta en la próxima actualización."}
          </p>
        ) : null}
        {d.monitores.map((m) => (
          <div key={m.nombre} className="space-y-2 rounded-xl border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-medium">
                <Globe className="h-4 w-4 text-primary" aria-hidden />
                {m.nombre}
              </p>
              <Estado nivel={nivelMonitor(m.estado)} />
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-sm">
              {[
                ["24 h", pct(m.disponibilidad24h)],
                ["7 días", pct(m.disponibilidad7d)],
                ["30 días", pct(m.disponibilidad30d)],
                ["Respuesta", ms(m.respuesta_promedio_ms)],
              ].map(([e, v]) => (
                <div key={e} className="rounded-lg bg-muted/60 p-2">
                  <p className="text-xs text-muted-foreground">{e}</p>
                  <p className="font-semibold tabular-nums">{v}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {m.ultima_caida
                ? `Última caída: ${fechaHora(m.ultima_caida.inicio)}, duró ${duracion(m.ultima_caida.duracion_segundos)}${
                    m.ultima_caida.motivo ? ` (${m.ultima_caida.motivo})` : ""
                  }`
                : "Sin caídas registradas en el historial reciente"}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Negocio({ n }: { n: EstadoSistema["negocio"] }) {
  const datos: [string, number | null, typeof Users][] = [
    ["Citas de hoy", n.citas_hoy, CalendarCheck],
    ["Citas próximas", n.citas_proximas, CalendarCheck],
    ["Odontólogos verificados", n.odontologos_verificados, Stethoscope],
    ["Pacientes registrados", n.pacientes, Users],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Uso del sistema</CardTitle>
        <CardDescription>Datos reales de la base de datos</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {datos.map(([etiqueta, valor, Icono]) => (
          <div key={etiqueta} className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <Icono className="h-5 w-5 text-primary" aria-hidden />
            <div>
              <p className="text-xs text-muted-foreground">{etiqueta}</p>
              <p className="text-xl font-semibold tabular-nums">{num(valor)}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Version({ v }: { v: EstadoSistema["version"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Versión desplegada</CardTitle>
        <CardDescription>Backend en Railway</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="flex items-center gap-2">
          <GitCommit className="h-4 w-4 text-primary" aria-hidden />
          <code className="rounded bg-muted px-1.5 py-0.5">{v.commit}</code>
          {v.rama ? <span className="text-muted-foreground">en {v.rama}</span> : null}
        </p>
        {v.mensaje ? <p className="text-muted-foreground">«{v.mensaje.split("\n")[0]}»</p> : null}
        <p>
          En línea desde el {fechaHora(v.arranco_en)} ({duracion(v.minutos_en_linea * 60)})
        </p>
      </CardContent>
    </Card>
  );
}
