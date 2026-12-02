import type { Cita } from "@/lib/api";
import { fechaDe, fechaLarga, horaDe } from "@/lib/odontologos";

const cuando = (iso: string) => `${fechaLarga(fechaDe(iso))}, ${horaDe(iso)}`;

/**
 * Al reprogramar (el paciente o por propuesta del odontólogo) la cita original queda REPROGRAMADA y nace otra con
 * `cita_origen_id`. Esta nota une las dos para que no se confundan: "Se movió al…" / "Reprogramada desde el…".
 */
export function notasReprogramacion(citas: readonly Cita[]): Map<string, string> {
  const porId = new Map(citas.map((c) => [c.id, c]));
  const notas = new Map<string, string>();
  for (const nueva of citas) {
    const original = nueva.cita_origen_id ? porId.get(nueva.cita_origen_id) : undefined;
    if (!original) continue;
    notas.set(nueva.id, `Reprogramada desde el ${cuando(original.inicio)}`);
    if (original.estado === "REPROGRAMADA") {
      notas.set(original.id, `Se movió al ${cuando(nueva.inicio)}`);
    }
  }
  return notas;
}
