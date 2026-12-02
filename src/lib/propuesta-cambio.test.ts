import { describe, expect, it } from "vitest";
import { alternarHorario, puedeProponerCambio } from "./propuesta-cambio";

describe("proponer otro horario (odontólogo)", () => {
  const ahora = Date.parse("2026-12-02T08:00:00-05:00");

  it("se puede en una cita confirmada o por confirmar con tiempo para que el paciente responda", () => {
    expect(puedeProponerCambio("CONFIRMED", "2026-12-03T10:00:00-05:00", ahora)).toBe(true);
    expect(puedeProponerCambio("VERIFYING", "2026-12-02T12:00:00-05:00", ahora)).toBe(true);
  });

  it("no se ofrece si el paciente no alcanzaría a responder (cierre 2 h antes, mínimo 2 h para responder)", () => {
    expect(puedeProponerCambio("CONFIRMED", "2026-12-02T11:59:00-05:00", ahora)).toBe(false);
    expect(puedeProponerCambio("CONFIRMED", "2026-12-02T09:00:00-05:00", ahora)).toBe(false);
  });

  it("no se ofrece en citas canceladas, atendidas o sin pagar, ni si ya hay una propuesta esperando", () => {
    for (const estado of ["CANCELLED", "COMPLETED", "PENDING_PAYMENT", "NO_SHOW"] as const) {
      expect(puedeProponerCambio(estado, "2026-12-03T10:00:00-05:00", ahora)).toBe(false);
    }
    expect(puedeProponerCambio("CONFIRMED", "2026-12-03T10:00:00-05:00", ahora, true)).toBe(false);
  });
});

describe("selección de horarios", () => {
  const h = (hora: string) => `2026-12-03T${hora}:00-05:00`;

  it("marca, desmarca y ordena por fecha", () => {
    let sel = alternarHorario([], h("16:00"));
    sel = alternarHorario(sel, h("09:00"));
    expect(sel).toEqual([h("09:00"), h("16:00")]);
    expect(alternarHorario(sel, h("16:00"))).toEqual([h("09:00")]);
  });

  it("no deja elegir más de 3", () => {
    const tres = [h("09:00"), h("10:00"), h("11:00")];
    expect(alternarHorario(tres, h("12:00"))).toEqual(tres);
  });
});
