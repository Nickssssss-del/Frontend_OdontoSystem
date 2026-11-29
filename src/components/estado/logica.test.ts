import { describe, expect, it } from "vitest";
import {
  UMBRALES_POR_DEFECTO,
  duracion,
  hace,
  nombreMonitor,
  segundos,
  type EstadoSistema,
} from "@/lib/estado";
import { estadoDemo } from "./demo";
import {
  AVISO_VACIO,
  armarFilas,
  problemasDe,
  textoDisponibilidad,
  textoVelocidad,
  validarAviso,
} from "./logica";

const AHORA = Date.parse("2026-11-28T22:00:00Z");
const U = UMBRALES_POR_DEFECTO;

describe("formato", () => {
  it("muestra milisegundos como segundos legibles", () => {
    expect(segundos(5)).toBe("5 ms");
    expect(segundos(741)).toBe("0.74 s");
    expect(segundos(null)).toBe("—");
  });
  it("escribe duraciones y tiempos relativos", () => {
    expect(duracion(45)).toBe("45 s");
    expect(duracion(540)).toBe("9 min");
    expect(duracion(3 * 3600 + 600)).toBe("3 h 10 min");
    expect(hace(AHORA - 30_000, AHORA)).toBe("hace 30 s");
    expect(hace(AHORA - 5 * 60_000, AHORA)).toBe("hace 5 min");
  });
  it("quita el prefijo de los monitores", () => {
    expect(nombreMonitor("OdontoSystem API")).toBe("API");
    expect(nombreMonitor("Web")).toBe("Web");
  });
});

describe("armarFilas", () => {
  it("junta servicios, monitores y la app", () => {
    const filas = armarFilas(estadoDemo("normal", AHORA));
    expect(filas.map((f) => f.nombre)).toEqual([
      "API",
      "Base de datos",
      "Redis",
      "Buscador COP",
      "RENIEC (Factiliza)",
      "Web",
      "App Android",
    ]);
    expect(filas[0]!.detalle).toContain("en línea (30 días)");
  });

  it("marca la API en rojo si UptimeRobot la ve caída", () => {
    const e = estadoDemo("normal", AHORA);
    e.disponibilidad.monitores[0]!.estado = "CAIDO";
    expect(armarFilas(e)[0]!.nivel).toBe("CRITICO");
  });

  it("deja la app en gris si nadie entró en la semana", () => {
    const e = estadoDemo("normal", AHORA);
    e.canales!.app_android = 0;
    expect(armarFilas(e).find((f) => f.nombre === "App Android")!.nivel).toBe("SIN_DATOS");
  });
});

describe("problemasDe", () => {
  it("no encuentra nada cuando todo funciona", () => {
    expect(problemasDe(estadoDemo("normal", AHORA), null, U)).toEqual([]);
  });

  it("explica Redis caído, el COP y la lentitud", () => {
    const p = problemasDe(estadoDemo("alerta", AHORA), null, U);
    expect(p.map((x) => x.titulo)).toEqual([
      "Redis no responde",
      "La página del COP no carga",
      "El sistema responde lento (1.32 s)",
    ]);
    expect(p[2]!.hacer).toContain("cuando vuelva Redis");
  });

  it("si la API no responde, solo muestra eso", () => {
    const p = problemasDe(estadoDemo("normal", AHORA), { desde: AHORA }, U);
    expect(p[0]!.titulo).toBe("La API no responde");
    expect(p[0]!.tono).toBe("critico");
  });

  it("avisa los errores según los umbrales", () => {
    const e: EstadoSistema = estadoDemo("normal", AHORA);
    e.rendimiento.porcentaje_errores = 6;
    expect(problemasDe(e, null, U).at(-1)).toMatchObject({ tono: "critico" });
  });

  it("usa un texto genérico para servicios que no conoce", () => {
    const e = estadoDemo("normal", AHORA);
    e.servicios.push({ nombre: "Pasarela", nivel: "ALERTA", detalle: "Tarda en responder" });
    expect(problemasDe(e, null, U).at(-1)).toMatchObject({
      titulo: "Pasarela tiene problemas",
      efecto: "Tarda en responder",
    });
  });
});

describe("textos «Qué pasó»", () => {
  it("dice que todo está normal cuando no cruza la línea", () => {
    expect(textoVelocidad(estadoDemo("normal", AHORA), U)).toContain("Todo normal");
  });
  it("dice cuándo se puso lento", () => {
    expect(textoVelocidad(estadoDemo("alerta", AHORA), U)).toContain("se fue poniendo lento");
  });
  it("sin historial, describe el valor actual", () => {
    const e = estadoDemo("normal", AHORA);
    delete e.rendimiento.historial;
    expect(textoVelocidad(e, U)).toBe("ahora responde en 0.74 s.");
    e.rendimiento.p95_ms = null;
    expect(textoVelocidad(e, U)).toContain("no hubo tráfico");
  });
  it("cuenta las caídas de cada monitor", () => {
    const t = textoDisponibilidad(estadoDemo("normal", Date.now()).disponibilidad.monitores);
    expect(t).toContain("la API se cayó 2 veces");
    expect(t).toContain("la Web se cayó 1 vez");
    expect(t).toContain("volvieron solas");
  });
});

describe("validarAviso", () => {
  const bueno = {
    ...AVISO_VACIO,
    titulo: "Mantenimiento",
    mensaje: "Sin reservas de 2 a 3",
    desde: "2026-11-30T02:00",
    hasta: "2026-11-30T03:00",
  };
  it("acepta un aviso completo", () => expect(validarAviso(bueno)).toBeNull());
  it("pide título, mensaje y dónde mostrarlo", () => {
    expect(validarAviso({ ...bueno, titulo: " " })).toMatch(/título/);
    expect(validarAviso({ ...bueno, mensaje: "" })).toMatch(/mensaje/);
    expect(validarAviso({ ...bueno, web: false, app: false })).toMatch(/dónde/);
  });
  it("revisa que las fechas tengan sentido", () => {
    expect(validarAviso({ ...bueno, desde: "" })).toMatch(/fechas/);
    expect(validarAviso({ ...bueno, hasta: "2026-11-30T01:00" })).toMatch(/posterior/);
  });
});
