/** Constantes de estilo del panel de estado: colores del tema y clases de botones y campos. */
import type { Nivel } from "@/lib/estado";

/** Colores del tema del panel (definidos en styles.css). */
export const COLOR = {
  ok: "var(--color-panel-ok)",
  alerta: "var(--color-panel-alerta)",
  critico: "var(--color-panel-critico)",
  gris: "var(--color-panel-gris)",
  acento: "var(--color-panel-acento)",
  teal: "var(--color-panel-teal)",
  boton: "var(--color-panel-boton)",
  ambar: "var(--color-panel-alerta)",
} as const;

export type Tono = "ok" | "alerta" | "critico" | "neutro";

export const tonoDe = (n: Nivel): Tono =>
  n === "OK" ? "ok" : n === "ALERTA" ? "alerta" : n === "CRITICO" ? "critico" : "neutro";

const TEXTO_TONO: Record<Tono, string> = {
  ok: "text-panel-ok-texto",
  alerta: "text-panel-alerta-texto",
  critico: "text-panel-critico-texto",
  neutro: "text-panel-acento-claro",
};

export const textoTono = (t: Tono) => TEXTO_TONO[t];

export const CLASE_TARJETA =
  "min-w-0 rounded-2xl border border-panel-borde bg-panel-tarjeta p-5 shadow-[0_24px_50px_-34px_rgba(45,212,191,0.45)]";

export const BOTON_PRIMARIO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-panel-boton px-4 text-sm font-semibold text-panel-boton-texto transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-panel-acento disabled:opacity-50";

export const BOTON_SECUNDARIO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-400/30 bg-transparent px-3.5 text-[13px] font-medium text-panel-texto transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-panel-acento disabled:opacity-50";

export const BOTON_PELIGRO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-panel-critico-texto/45 bg-panel-critico/15 px-3.5 text-[13px] font-medium text-rose-100 transition hover:bg-panel-critico/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-panel-critico disabled:opacity-50";

export const CAMPO =
  "box-border min-h-11 w-full rounded-xl border border-panel-acento/25 bg-panel-hundido px-3 py-2.5 text-sm text-panel-claro placeholder:text-panel-tenue focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-panel-acento";

export const ETIQUETA_CAMPO = "flex flex-col gap-1.5 text-[13px] font-medium text-panel-texto";
