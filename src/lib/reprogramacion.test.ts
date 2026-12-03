import { describe, expect, it } from "vitest";
import type { Cita } from "@/lib/api";
import { notasReprogramacion, reprogramacionesUsadas } from "./reprogramacion";

const cita = (id: string, inicio: string, estado: Cita["estado"], origen?: string) =>
  ({ id, inicio, fin: inicio, estado, cita_origen_id: origen ?? null }) as Cita;

describe("notasReprogramacion", () => {
  it("une la cita original con la nueva en toda la cadena", () => {
    const notas = notasReprogramacion([
      cita("a", "2026-12-03T08:30:00-05:00", "REPROGRAMADA"),
      cita("b", "2026-12-04T15:00:00-05:00", "REPROGRAMADA", "a"),
      cita("c", "2026-12-04T09:00:00-05:00", "CONFIRMADA", "b"),
    ]);
    expect(notas.get("a")).toMatch(/^Se movió al .*4 de diciembre, 15:00$/);
    expect(notas.get("b")).toMatch(/^Se movió al .*4 de diciembre, 09:00$/);
    expect(notas.get("c")).toMatch(/^Reprogramada desde el .*4 de diciembre, 15:00$/);
  });

  it("sin reprogramación no hay nota", () => {
    expect(notasReprogramacion([cita("a", "2026-12-03T08:30:00-05:00", "CONFIRMADA")]).size).toBe(
      0,
    );
  });
});

describe("reprogramacionesUsadas", () => {
  const c = (id: string, origen?: string, porPropuesta = false) =>
    ({
      id,
      inicio: "2026-12-04T09:00:00-05:00",
      estado: "CONFIRMADA",
      cita_origen_id: origen ?? null,
      cambio_por_propuesta: porPropuesta,
    }) as Cita;

  it("una cita sin cambios no gastó nada", () => {
    expect(reprogramacionesUsadas(c("a"))).toBe(0);
  });

  it("un cambio propuesto por el odontólogo y aceptado no gasta la reprogramación", () => {
    const a = c("a");
    const b = c("b", "a", true);
    expect(reprogramacionesUsadas(b, [a, b])).toBe(0);
  });

  it("si el paciente reprogramó antes de aceptar una propuesta, ya la usó", () => {
    const a = c("a");
    const b = c("b", "a");
    const d = c("d", "b", true);
    expect(reprogramacionesUsadas(d, [a, b, d])).toBe(1);
  });

  it("sin la lista completa cuenta el cambio desconocido", () => {
    expect(reprogramacionesUsadas(c("b", "a"))).toBe(1);
  });
});
