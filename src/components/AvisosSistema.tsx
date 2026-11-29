import * as React from "react";
import { AlertTriangle, Info, Wrench, X } from "lucide-react";
import { API_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Banner con los avisos que publica el equipo desde el panel de estado (mantenimientos, novedades, incidentes).
 * Lee GET /api/public/avisos?canal=web (público, sin sesión). Si falla, no muestra nada: nunca bloquea la página.
 * El usuario puede cerrar un aviso; queda cerrado mientras dure la pestaña.
 */
type Aviso = {
  id: number;
  titulo: string;
  mensaje: string;
  tipo: "MANTENIMIENTO" | "INFORMATIVO" | "URGENTE";
};

const CERRADOS = "odontosystem.avisos.cerrados";
const ESTILO = {
  URGENTE: {
    caja: "border-destructive/40 bg-destructive/10 text-destructive",
    Icono: AlertTriangle,
  },
  MANTENIMIENTO: { caja: "border-warning/40 bg-warning/10 text-warning-foreground", Icono: Wrench },
  INFORMATIVO: { caja: "border-primary/30 bg-primary/10 text-foreground", Icono: Info },
} as const;

export function AvisosSistema() {
  const [avisos, setAvisos] = React.useState<Aviso[]>([]);
  const [cerrados, setCerrados] = React.useState<number[]>([]);

  React.useEffect(() => {
    // El panel del equipo (/estado) tiene sus propios avisos.
    if (window.location.pathname.startsWith("/estado")) return;
    try {
      setCerrados(JSON.parse(sessionStorage.getItem(CERRADOS) ?? "[]") as number[]);
    } catch {
      setCerrados([]);
    }
    const control = new AbortController();
    fetch(`${API_URL}/api/public/avisos?canal=web`, { signal: control.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Aviso[]>) : []))
      .then(setAvisos)
      .catch(() => setAvisos([]));
    return () => control.abort();
  }, []);

  const visibles = avisos.filter((a) => !cerrados.includes(a.id));
  if (!visibles.length) return null;

  const cerrar = (id: number) => {
    const lista = [...cerrados, id];
    setCerrados(lista);
    try {
      sessionStorage.setItem(CERRADOS, JSON.stringify(lista));
    } catch {
      // sin almacenamiento: se cierra solo hasta recargar
    }
  };

  return (
    <div role="region" aria-label="Avisos del sistema" className="flex flex-col gap-2 px-4 pt-3">
      {visibles.map((a) => {
        const e = ESTILO[a.tipo] ?? ESTILO.INFORMATIVO;
        return (
          <div
            key={a.id}
            role={a.tipo === "URGENTE" ? "alert" : "status"}
            className={cn(
              "mx-auto flex w-full max-w-5xl items-start gap-3 rounded-xl border px-4 py-3",
              e.caja,
            )}
          >
            <e.Icono className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{a.titulo}</p>
              <p className="text-sm text-foreground/80">{a.mensaje}</p>
            </div>
            <button
              type="button"
              onClick={() => cerrar(a.id)}
              aria-label={`Cerrar aviso: ${a.titulo}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-foreground/5"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
