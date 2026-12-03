import { describe, expect, it } from "vitest";
import {
  formatoNumero,
  formatoVencimiento,
  luhn,
  tarjetaValida,
  validarVencimiento,
} from "./tarjeta";

const hoy = new Date(2026, 11, 3); // 3 de diciembre de 2026

describe("tarjeta del pago simulado", () => {
  it("formatea el número y el vencimiento mientras se escribe", () => {
    expect(formatoNumero("4242424242424242999")).toBe("4242 4242 4242 4242");
    expect(formatoVencimiento("1230")).toBe("12/30");
    expect(formatoVencimiento("1")).toBe("1");
  });

  it("Luhn acepta las tarjetas de prueba y rechaza un dígito cambiado", () => {
    expect(luhn("4242 4242 4242 4242")).toBe(true);
    expect(luhn("4111 1111 1111 1111")).toBe(true);
    expect(luhn("4242 4242 4242 4241")).toBe(false);
  });

  it("vencimiento MM/AA: 12/12 es diciembre de 2012", () => {
    expect(validarVencimiento("12/12", hoy)).toBe("Tarjeta vencida");
    expect(validarVencimiento("12/26", hoy)).toBeUndefined();
    expect(validarVencimiento("08/30", hoy)).toBeUndefined();
    expect(validarVencimiento("13/28", hoy)).toBe("El mes va de 01 a 12");
    expect(validarVencimiento("01/99", hoy)).toBe("Año inválido");
  });

  it("solo es válida con los 4 datos bien", () => {
    const buena = {
      numero: "4242 4242 4242 4242",
      titular: "NICOLE G",
      vencimiento: "08/30",
      cvv: "123",
    };
    expect(tarjetaValida(buena)).toBe(true);
    expect(tarjetaValida({ ...buena, vencimiento: "12/12" })).toBe(false);
    expect(tarjetaValida({ ...buena, titular: "" })).toBe(false);
    expect(tarjetaValida({ ...buena, cvv: "1" })).toBe(false);
  });
});
