import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leerSesion, usuariosApi } from "./api";

const CLAVE = "odontosystem.sesion";
const sesion = (access: string, refresh: string) => ({
  access_token: access,
  refresh_token: refresh,
  token_type: "Bearer",
  rol: "PACIENTE",
  nombre_completo: "Lucía",
});
const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

let almacen: Map<string, string>;

beforeEach(() => {
  almacen = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => void almacen.set(k, v),
      removeItem: (k: string) => void almacen.delete(k),
    },
    dispatchEvent: () => true,
  });
  almacen.set(CLAVE, JSON.stringify(sesion("acceso-viejo", "refresh-viejo")));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("renovación de la sesión con varias pestañas", () => {
  it("si otra pestaña ya renovó con el mismo token, usa la sesión nueva en vez de cerrar", async () => {
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/auth/refresh")) {
        // Mientras esta pestaña pedía la renovación, la otra ya guardó su sesión nueva
        almacen.set(CLAVE, JSON.stringify(sesion("acceso-nuevo", "refresh-nuevo")));
        return json(401, { status: 401, mensaje: "Refresh token ya renovado hace un momento" });
      }
      const token = (init?.headers as Record<string, string>)["Authorization"];
      return token === "Bearer acceso-nuevo"
        ? json(200, { id: "1", nombre_completo: "Lucía", correo: "lucia@correo.pe" })
        : json(401, { status: 401, mensaje: "Token vencido" });
    });
    vi.stubGlobal("fetch", fetch);

    const yo = await usuariosApi.yo();

    expect(yo.correo).toBe("lucia@correo.pe");
    expect(leerSesion()?.refresh_token).toBe("refresh-nuevo");
  });

  it("si el servidor rechaza la renovación y nadie más renovó, cierra la sesión", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/api/auth/refresh")
          ? json(401, { status: 401, mensaje: "Refresh token expirado" })
          : json(401, { status: 401, mensaje: "Token vencido" }),
      ),
    );

    const pedido = usuariosApi.yo().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(2500);

    expect(await pedido).toMatchObject({ status: 401 });
    expect(leerSesion()).toBeNull();
  });

  it("sin red no cierra la sesión", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/api/auth/refresh")) throw new TypeError("Failed to fetch");
        return json(401, { status: 401, mensaje: "Token vencido" });
      }),
    );

    await expect(usuariosApi.yo()).rejects.toMatchObject({ status: 401 });
    expect(leerSesion()?.refresh_token).toBe("refresh-viejo");
  });
});
