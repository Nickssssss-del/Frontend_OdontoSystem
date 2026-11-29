/**
 * Piezas visuales del panel de estado: tarjetas, rótulos, veredictos y gráficas simples.
 * Las gráficas son barras hechas con divs (sin librería) para que se lean igual en web y celular.
 */
import * as React from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { BOTON_SECUNDARIO, CLASE_TARJETA, textoTono, type Tono } from "./estilos";

const PUNTO_TONO: Record<Tono, string> = {
  ok: "bg-panel-ok shadow-[0_0_10px_var(--color-panel-ok)]",
  alerta: "bg-panel-alerta shadow-[0_0_10px_var(--color-panel-alerta)]",
  critico: "bg-panel-critico shadow-[0_0_10px_var(--color-panel-critico)]",
  neutro: "bg-panel-gris",
};

export function Punto({ tono, className }: { tono: Tono; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", PUNTO_TONO[tono], className)}
    />
  );
}

export function Rotulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2
      className={cn(
        "m-0 font-mono text-[11px] font-normal uppercase tracking-[0.16em] text-panel-tenue",
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function Tarjeta({
  titulo,
  subtitulo,
  extra,
  children,
  className,
  id,
}: {
  titulo?: React.ReactNode;
  subtitulo?: React.ReactNode;
  extra?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn(CLASE_TARJETA, "flex flex-col gap-4", className)}>
      {titulo || extra ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            {titulo ? <Rotulo>{titulo}</Rotulo> : null}
            {subtitulo ? <p className="mt-1.5 text-sm text-panel-texto/85">{subtitulo}</p> : null}
          </div>
          {extra}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Caja «Qué pasó»: explica la gráfica en palabras. */
export function QuePaso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-panel-acento/20 bg-panel-acento/[0.07] px-3.5 py-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-panel-acento" aria-hidden />
      <p className="m-0 text-[13px] leading-relaxed text-panel-texto">
        <strong className="text-panel-acento-claro">Qué pasó: </strong>
        {children}
      </p>
    </div>
  );
}

const VEREDICTO: Record<Tono, string> = {
  ok: "border-panel-ok/40 bg-panel-ok/10 text-panel-ok-texto",
  alerta: "border-panel-alerta/45 bg-panel-alerta/12 text-panel-alerta-texto",
  critico: "border-panel-critico/45 bg-panel-critico/12 text-panel-critico-texto",
  neutro: "border-panel-gris/40 bg-panel-gris/10 text-panel-suave",
};

const ICONO_TONO: Record<Tono, string> = { ok: "✓", alerta: "!", critico: "✕", neutro: "·" };

export function Veredicto({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        VEREDICTO[tono],
      )}
    >
      <span aria-hidden>{ICONO_TONO[tono]}</span>
      {children}
    </span>
  );
}

export function Kpi({
  etiqueta,
  valor,
  nota,
  tono,
  veredicto,
}: {
  etiqueta: string;
  valor: string;
  nota: string;
  tono: Tono;
  veredicto?: string;
}) {
  return (
    <div className={cn(CLASE_TARJETA, "flex flex-col gap-2")}>
      <Rotulo>{etiqueta}</Rotulo>
      <p className={cn("m-0 font-mono text-[26px] font-semibold tabular-nums", textoTono(tono))}>
        {valor}
      </p>
      <p className="m-0 text-[13px] text-panel-texto/80">{nota}</p>
      {veredicto ? <Veredicto tono={tono}>{veredicto}</Veredicto> : null}
    </div>
  );
}

export function Leyenda({ items }: { items: { color: string; texto: string }[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-panel-texto/85">
      {items.map((i) => (
        <li key={i.texto} className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.texto}
        </li>
      ))}
    </ul>
  );
}

export type Columna = {
  etiqueta: string;
  /** Texto para lectores de pantalla y para el tooltip. */
  detalle: string;
  /** De abajo hacia arriba. */
  partes: { valor: number; color: string }[];
};

/** Barras apiladas por día, con el total encima de cada barra. */
export function BarrasApiladas({
  columnas,
  alto = 160,
  descripcion,
}: {
  columnas: Columna[];
  alto?: number;
  descripcion: string;
}) {
  const max = Math.max(1, ...columnas.map((c) => c.partes.reduce((s, p) => s + p.valor, 0)));
  return (
    <figure className="m-0" aria-label={descripcion}>
      <div
        className="flex items-end gap-2 border-b border-panel-borde sm:gap-3.5"
        style={{ height: alto }}
      >
        {columnas.map((c) => {
          const total = c.partes.reduce((s, p) => s + p.valor, 0);
          return (
            <div
              key={c.etiqueta}
              title={c.detalle}
              className="flex h-full flex-1 flex-col justify-end gap-0.5"
            >
              <span className="mb-1 text-center font-mono text-[13px] font-semibold text-panel-claro">
                {total}
              </span>
              {[...c.partes]
                .reverse()
                .map((p, i) =>
                  p.valor > 0 ? (
                    <div
                      key={i}
                      className={cn(i === 0 && "rounded-t")}
                      style={{ height: `${(p.valor / max) * (alto - 26)}px`, background: p.color }}
                    />
                  ) : null,
                )}
              <span className="sr-only">{c.detalle}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-2 font-mono text-[11px] text-panel-tenue sm:gap-3.5">
        {columnas.map((c) => (
          <span key={c.etiqueta} className="flex-1 text-center">
            {c.etiqueta}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function BarraHorizontal({
  etiqueta,
  derecha,
  proporcion,
  color,
  alto = 8,
}: {
  etiqueta: React.ReactNode;
  derecha: React.ReactNode;
  proporcion: number;
  color: string;
  alto?: number;
}) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm">
        <span className="min-w-0 text-panel-texto">{etiqueta}</span>
        <span className="shrink-0 font-mono text-panel-texto/85">{derecha}</span>
      </div>
      <div
        className="mt-1.5 overflow-hidden rounded bg-slate-700/40"
        style={{ height: alto }}
        aria-hidden
      >
        <div
          className="h-full rounded"
          style={{ width: `${Math.max(0, Math.min(1, proporcion)) * 100}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function Esqueleto({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-lg bg-gradient-to-r from-[#0e1d29] via-[#173445] to-[#0e1d29] motion-reduce:animate-none",
        className,
      )}
    />
  );
}

/** Esqueleto genérico de una sección: indicadores arriba y dos tarjetas. */
export function EsqueletoSeccion() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-col gap-4">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn(CLASE_TARJETA, "flex flex-col gap-3")}>
            <Esqueleto className="h-2.5 w-3/5" />
            <Esqueleto className="h-7 w-2/5" />
            <Esqueleto className="h-3 w-4/5" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
        {[0, 1].map((i) => (
          <div key={i} className={cn(CLASE_TARJETA, "flex flex-col gap-3")}>
            <Esqueleto className="h-2.5 w-2/5" />
            <Esqueleto className="h-40" />
            <Esqueleto className="h-10" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** La sección existe en el panel pero el backend desplegado aún no la envía. */
export function SinBackend({ que, ruta }: { que: string; ruta: string }) {
  return (
    <Tarjeta titulo="Todavía sin datos">
      <p className="m-0 text-sm text-panel-texto/85">
        {que} se muestra cuando el backend tenga la ruta <code className="font-mono">{ruta}</code>.
        Mientras tanto puedes verla con datos de ejemplo abriendo{" "}
        <code className="font-mono">/estado?demo=1</code>.
      </p>
    </Tarjeta>
  );
}

export function ErrorSeccion({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <Tarjeta titulo="No se pudo cargar">
      <p className="m-0 text-sm text-panel-critico-texto" role="alert">
        {mensaje}
      </p>
      <button type="button" className={BOTON_SECUNDARIO} onClick={reintentar}>
        Reintentar
      </button>
    </Tarjeta>
  );
}

export function Mensaje({ tipo, children }: { tipo: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p
      role={tipo === "ok" ? "status" : "alert"}
      className={cn(
        "m-0 rounded-xl border px-3 py-2.5 text-[13px]",
        tipo === "ok"
          ? "border-panel-ok/30 bg-panel-ok/10 text-panel-ok-texto"
          : "border-panel-critico/35 bg-panel-critico/10 text-panel-critico-texto",
      )}
    >
      {children}
    </p>
  );
}

/** «Datos de hace 30 s»: cada tarjeta dice de cuándo son sus datos. */
export function Frescura({ texto }: { texto: string }) {
  return <span className="shrink-0 font-mono text-[11px] text-panel-tenue">{texto}</span>;
}

/** Si una sección recibe datos con otra forma, muestra un aviso en vez de romper todo el panel. */
export class Protegido extends React.Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  override state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : "Error al mostrar la sección." };
  }
  override render() {
    if (this.state.error) {
      return (
        <Tarjeta titulo="No se pudo mostrar esta sección">
          <p className="m-0 text-sm text-panel-critico-texto" role="alert">
            Los datos que envió el backend no tienen la forma esperada ({this.state.error}).
          </p>
        </Tarjeta>
      );
    }
    return this.props.children;
  }
}
