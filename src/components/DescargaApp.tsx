// Tarjeta «App para Android» del login. Cambia según el dispositivo:
// - Android: botón que descarga el APK directamente.
// - iPhone/iPad: aviso de que la app es solo para Android y que usen la web.
// - Laptop/PC: código QR para abrir /app en el celular (el APK no sirve en la computadora).
// La plataforma se detecta en el navegador (después de montar) para no romper el SSR.

import { Link } from "@tanstack/react-router";
import { ArrowRight, Download, Smartphone } from "lucide-react";
import { ANDROID_MINIMO, TAMANO_APK, URL_APK, usePlataforma } from "@/lib/app-movil";
import { cn } from "@/lib/utils";

export function DescargaApp({ className }: { className?: string }) {
  const p = usePlataforma();

  return (
    <aside
      aria-label="App de OdontoSystem para Android"
      className={cn(
        "flex items-center gap-4 rounded-2xl border border-border/60 bg-card/80 p-4 shadow-sm",
        className,
      )}
    >
      {p === "escritorio" ? (
        <img
          src="/app-qr.svg"
          alt="Código QR para descargar la app de OdontoSystem en tu celular Android"
          width={88}
          height={88}
          className="size-22 shrink-0 rounded-lg border border-border/60 bg-white p-1"
        />
      ) : (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand-texto">
          <Smartphone className="size-5" aria-hidden />
        </span>
      )}

      <div className="min-w-0 flex-1 text-sm">
        <p className="m-0 font-semibold text-foreground">App para Android</p>

        {p === "android" ? (
          <>
            <p className="m-0 mt-0.5 text-muted-foreground">
              Agenda y revisa tus citas desde el celular.
            </p>
            <a
              href={URL_APK}
              download
              className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 font-semibold text-white shadow-md shadow-brand/25 transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Download className="size-4" aria-hidden />
              Descargar la app ({TAMANO_APK})
            </a>
            <Link
              to="/app"
              className="mt-1 block text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              ¿Cómo instalarla?
            </Link>
          </>
        ) : p === "ios" ? (
          <p className="m-0 mt-0.5 text-muted-foreground">
            Por ahora la app es solo para Android. En iPhone usa esta web desde Safari: tiene las
            mismas funciones.
          </p>
        ) : (
          <>
            <p className="m-0 mt-0.5 text-muted-foreground">
              {p === "escritorio"
                ? `Escanea el código con la cámara de tu celular (${ANDROID_MINIMO} o superior).`
                : `Disponible para celulares con ${ANDROID_MINIMO} o superior.`}
            </p>
            <Link
              to="/app"
              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Ver instrucciones
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
