import * as React from "react";

/**
 * App móvil de OdontoSystem (repo Nickssssss-del/APPFRONTENDODONTO, Android con Capacitor).
 *
 * El APK no vive en este repositorio: se publica en GitHub Releases del repo de la app con el nombre fijo
 * «OdontoSystem.apk». El enlace «releases/latest/download/…» siempre entrega la última versión publicada,
 * así que al sacar una versión nueva de la app no hay que tocar la web; solo VERSION_APP y TAMANO_APK
 * son informativos (ver DESPLIEGUE_APP.md del repo de la app).
 */

export const URL_APK =
  "https://github.com/Nickssssss-del/APPFRONTENDODONTO/releases/latest/download/OdontoSystem.apk";

/** Versión que se muestra en /app (versionName de android/app/build.gradle). */
export const VERSION_APP = "1.5";

/** Tamaño aproximado del APK firmado; se muestra junto al botón de descarga. */
export const TAMANO_APK = "10 MB";

/** Android mínimo que soporta la app (minSdk 24). */
export const ANDROID_MINIMO = "Android 7.0";

/** Página con las instrucciones; a ella apunta el código QR de public/app-qr.svg. */
export const RUTA_PAGINA_APP = "/app";

export type Plataforma = "android" | "ios" | "escritorio";

/**
 * Deduce el tipo de dispositivo a partir del user agent.
 * - Android: puede instalar el APK.
 * - iOS (iPhone, iPad; el iPad moderno se presenta como Mac con pantalla táctil): no hay app, usa la web.
 * - Escritorio: se le muestra el QR para abrir la descarga en el celular.
 */
export function plataforma(userAgent: string, puntosTactiles = 0): Plataforma {
  const ua = userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("macintosh") && puntosTactiles > 1) return "ios";
  return "escritorio";
}

/** Plataforma del navegador actual; null en el servidor (SSR) o antes de montar. */
export function usePlataforma(): Plataforma | null {
  const [valor, setValor] = React.useState<Plataforma | null>(null);
  React.useEffect(() => {
    setValor(plataforma(navigator.userAgent, navigator.maxTouchPoints ?? 0));
  }, []);
  return valor;
}
