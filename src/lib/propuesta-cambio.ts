import type { AppointmentStatus } from "@/lib/app-state-types";
import { puedeCancelarCita } from "@/lib/atencion-cita";

/** Igual que PropuestaReprogramacionService del backend: el paciente responde hasta 2 h antes de la cita... */
export const CIERRE_ANTES_DE_LA_CITA_MS = 2 * 60 * 60 * 1000;
/** ...y necesita al menos 2 h para hacerlo (proponer 4 h antes como mínimo); con menos, conviene cancelar. */
export const MINIMO_PARA_RESPONDER_MS = 2 * 60 * 60 * 1000;
export const MAX_HORARIOS_PROPUESTOS = 3;
export const MENSAJE_PROPUESTA_MAX = 500;

/**
 * Si el odontólogo puede proponer otro horario: la cita se puede cancelar (pagada y sin empezar) y todavía le queda
 * tiempo al paciente para responder. Si ya hay una propuesta esperando, no se ofrece otra.
 */
export function puedeProponerCambio(
  status: AppointmentStatus,
  inicioIso: string,
  ahoraMs: number,
  yaTienePropuesta = false,
): boolean {
  if (yaTienePropuesta || !puedeCancelarCita(status, inicioIso, ahoraMs)) return false;
  const cierre = Date.parse(inicioIso) - CIERRE_ANTES_DE_LA_CITA_MS;
  return cierre >= ahoraMs + MINIMO_PARA_RESPONDER_MS;
}

/** Marca o desmarca un horario; no deja pasar de 3 y los mantiene en orden de fecha. */
export function alternarHorario(seleccionados: string[], inicio: string): string[] {
  if (seleccionados.includes(inicio)) return seleccionados.filter((h) => h !== inicio);
  if (seleccionados.length >= MAX_HORARIOS_PROPUESTOS) return seleccionados;
  return [...seleccionados, inicio].sort((a, b) => Date.parse(a) - Date.parse(b));
}
