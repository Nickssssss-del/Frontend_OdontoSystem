// Página pública /app: descarga e instalación de la app móvil de OdontoSystem (Android).
// A esta página apunta el código QR del login (public/app-qr.svg). La app no está en Google Play:
// se instala desde el archivo APK, así que se explican los pasos para permitir «origen desconocido».

import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  Download,
  FolderOpen,
  MapPin,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import { ANDROID_MINIMO, TAMANO_APK, URL_APK, VERSION_APP, usePlataforma } from "@/lib/app-movil";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "OdontoSystem · App para Android" },
      {
        name: "description",
        content:
          "Descarga la app de OdontoSystem para Android: agenda citas con odontólogos verificados, recibe avisos y revisa tus citas sin conexión.",
      },
      { property: "og:title", content: "OdontoSystem · App para Android" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PaginaApp,
});

const VENTAJAS = [
  { icono: CalendarCheck, texto: "Agenda y revisa tus citas en segundos" },
  { icono: Bell, texto: "Recibe avisos y recordatorios en el celular" },
  { icono: WifiOff, texto: "Mira tus citas aunque no tengas internet" },
  { icono: MapPin, texto: "Encuentra el consultorio en el mapa" },
];

const PASOS = [
  {
    titulo: "Descarga el archivo",
    texto: `Toca «Descargar la app». Se baja el archivo OdontoSystem.apk (${TAMANO_APK}). Si Chrome pregunta si quieres conservarlo, toca «Descargar de todas formas».`,
  },
  {
    titulo: "Ábrelo",
    texto:
      "Cuando termine, toca «Abrir» en el aviso de la descarga. Si ya lo cerraste, búscalo en la app «Archivos» → «Descargas».",
  },
  {
    titulo: "Permite la instalación",
    texto:
      "La primera vez Android dice que no puede instalar apps de esta fuente. Toca «Configuración», activa «Permitir de esta fuente» y vuelve atrás.",
  },
  {
    titulo: "Instala y entra",
    texto:
      "Toca «Instalar» y luego «Abrir». Inicia sesión con la misma cuenta que usas en la web y acepta los permisos de notificaciones.",
  },
];

function PaginaApp() {
  const p = usePlataforma();

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Volver al inicio
        </Link>

        <header className="mt-4 flex items-center gap-4">
          <img
            src="/odontosystem-logo.png"
            alt=""
            width={64}
            height={64}
            className="size-16 shrink-0 rounded-2xl border border-border/60 bg-card p-2 shadow-md shadow-primary/10"
          />
          <div>
            <h1 className="m-0 font-display text-3xl font-bold leading-tight text-foreground">
              App de OdontoSystem
            </h1>
            <p className="m-0 mt-1 text-sm text-muted-foreground">
              Para Android · versión {VERSION_APP} · {ANDROID_MINIMO} o superior
            </p>
          </div>
        </header>

        <section className="mt-8 rounded-2xl border border-border/60 bg-card p-5 shadow-sm sm:p-6">
          {p === "android" ? (
            <>
              <a
                href={URL_APK}
                download
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Download className="size-5" aria-hidden />
                Descargar la app ({TAMANO_APK})
              </a>
              <p className="m-0 mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden />
                Archivo oficial publicado por el equipo de OdontoSystem en GitHub.
              </p>
            </>
          ) : p === "ios" ? (
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 size-5 shrink-0 text-brand-texto" aria-hidden />
              <p className="m-0 text-sm text-foreground">
                Por ahora la app es solo para Android. En tu iPhone o iPad usa la web de
                OdontoSystem desde Safari: tiene las mismas funciones.{" "}
                <Link
                  to="/"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Ir a la web
                </Link>
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
              <img
                src="/app-qr.svg"
                alt="Código QR para abrir esta página en tu celular Android"
                width={160}
                height={160}
                className="size-40 shrink-0 rounded-xl border border-border/60 bg-white p-2"
              />
              <div className="text-sm">
                <p className="m-0 font-semibold text-foreground">Escanéalo con tu celular</p>
                <p className="m-0 mt-1 text-muted-foreground">
                  La app se instala en celulares Android, no en la computadora. Abre la cámara de tu
                  celular, apunta al código y sigue los pasos de abajo. En la computadora puedes
                  seguir usando la web normalmente.
                </p>
                <a
                  href={URL_APK}
                  download
                  className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline"
                >
                  <Download className="size-4" aria-hidden />
                  Descargar el APK aquí ({TAMANO_APK}) para pasarlo por cable
                </a>
              </div>
            </div>
          )}
        </section>

        <section className="mt-8">
          <h2 className="m-0 font-display text-xl font-semibold text-foreground">
            Cómo instalarla
          </h2>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            La app todavía no está en Google Play, por eso Android pide un permiso extra la primera
            vez.
          </p>
          <ol className="mt-4 flex list-none flex-col gap-3 p-0">
            {PASOS.map((paso, i) => (
              <li
                key={paso.titulo}
                className="flex gap-3 rounded-xl border border-border/60 bg-card p-4"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand-texto">
                  {i + 1}
                </span>
                <div className="text-sm">
                  <p className="m-0 font-semibold text-foreground">{paso.titulo}</p>
                  <p className="m-0 mt-0.5 text-muted-foreground">{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="m-0 mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <FolderOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Para actualizar, descarga e instala la nueva versión encima de la anterior: tus datos y
            tu sesión se conservan.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="m-0 font-display text-xl font-semibold text-foreground">
            Qué puedes hacer en la app
          </h2>
          <ul className="mt-4 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
            {VENTAJAS.map(({ icono: Icono, texto }) => (
              <li
                key={texto}
                className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm text-foreground"
              >
                <Icono className="size-5 shrink-0 text-brand-texto" aria-hidden />
                {texto}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
