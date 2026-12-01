import { describe, expect, it } from "vitest";
import { esLaPaginaMedida, eventoVitals, mensajeDeError } from "./telemetria";

describe("telemetría de la web", () => {
  it("arma el evento de velocidad con valores redondeados", () => {
    expect(eventoVitals("/paciente/catalogo", { lcp: 1834.6, inp: 96.2, cls: 0.04217 })).toEqual({
      tipo: "vitals",
      ruta: "/paciente/catalogo",
      lcp_ms: 1835,
      inp_ms: 96,
      cls: 0.042,
    });
  });

  it("sin clics ni desplazamiento manda solo lo que midió", () => {
    expect(eventoVitals("/", { lcp: 1200, inp: null, cls: 0 })).toEqual({
      tipo: "vitals",
      ruta: "/",
      lcp_ms: 1200,
      cls: 0,
    });
  });

  it("si no midió nada no manda evento", () => {
    expect(eventoVitals("/", { lcp: null, inp: null, cls: 0 })).toBeNull();
  });

  it("el mensaje del error va en una línea y sin stack", () => {
    expect(mensajeDeError(new TypeError("x is undefined"))).toBe("TypeError: x is undefined");
    expect(mensajeDeError("falló")).toBe("falló");
    expect(mensajeDeError({ codigo: 1 })).toBe('{"codigo":1}');
    expect(mensajeDeError(undefined)).toBe("");
    expect(mensajeDeError("a".repeat(500))).toHaveLength(300);
  });

  it("la 404 como primera página no manda su velocidad", () => {
    // la 404 puede montarse antes o después de que arranque la medición
    expect(esLaPaginaMedida(null, "/ruta-que-no-existe")).toBe(true);
    expect(esLaPaginaMedida("/ruta-que-no-existe", "/ruta-que-no-existe")).toBe(true);
  });

  it("un enlace roto después de entrar no borra la medición de la primera página", () => {
    expect(esLaPaginaMedida("/paciente/catalogo", "/enlace-roto")).toBe(false);
  });
});
