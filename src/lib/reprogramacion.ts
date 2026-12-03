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

/**
 * Cuántas veces el paciente ya reprogramó esta cita, recorriendo la cadena original → nueva. Los cambios que propuso
 * el odontólogo y el paciente aceptó no cuentan (igual que el backend). Si falta un eslabón en la lista, se cuenta:
 * mejor no mostrar el botón que mostrar uno que el backend rechace.
 */
export function reprogramacionesUsadas(cita: Cita, citas: readonly Cita[] = []): number {
  const porId = new Map(citas.map((c) => [c.id, c]));
  let usadas = 0;
  let actual: Cita | undefined = cita;
  for (let pasos = 0; actual?.cita_origen_id && pasos < 50; pasos++) {
    if (!actual.cambio_por_propuesta) usadas++;
    actual = porId.get(actual.cita_origen_id);
  }
  return usadas;
}
