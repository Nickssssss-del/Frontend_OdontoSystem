import { describe, expect, it } from "vitest";
import type { Cita } from "@/lib/api";
import { notasReprogramacion } from "./reprogramacion";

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
