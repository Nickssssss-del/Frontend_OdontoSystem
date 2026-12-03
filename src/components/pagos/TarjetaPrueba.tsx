import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  formatoNumero,
  formatoVencimiento,
  tarjetaValida,
  validarCampo,
  type CampoTarjeta,
  type DatosTarjeta,
} from "@/lib/tarjeta";

type Props = {
  /** Texto del monto, ya formateado (S/ 18.00). */
  monto: string;
  enviando: boolean;
  onPagar: () => void;
};

const VACIA: DatosTarjeta = { numero: "", titular: "", vencimiento: "", cvv: "" };

/**
 * Tarjeta del pago simulado (sandbox): antes eran campos fijos de solo lectura y el botón pagaba siempre.
 * Ahora se escriben, se validan mientras se escribe y «Pagar» solo se habilita con los 4 datos válidos.
 * Los datos no salen de este formulario: el pago simulado no los necesita.
 */
export function TarjetaPrueba({ monto, enviando, onPagar }: Props) {
  const [datos, setDatos] = React.useState<DatosTarjeta>(VACIA);
  const [revisados, setRevisados] = React.useState<Partial<Record<CampoTarjeta, boolean>>>({});

  const cambiar = (campo: CampoTarjeta, valor: string) => {
    setDatos((d) => ({ ...d, [campo]: valor }));
    // El vencimiento se revisa apenas está completo (MM/AA), sin esperar a salir del campo.
    if (campo === "vencimiento" && valor.length === 5) revisar(campo);
  };
  const revisar = (campo: CampoTarjeta) => setRevisados((r) => ({ ...r, [campo]: true }));
  const error = (campo: CampoTarjeta) =>
    revisados[campo] ? validarCampo(campo, datos[campo]) : undefined;
  const valida = tarjetaValida(datos);

  const campo = (
    id: CampoTarjeta,
    etiqueta: string,
    props: React.ComponentProps<typeof Input>,
    formato: (v: string) => string = (v) => v,
    ayuda?: string,
  ) => {
    const mensaje = error(id);
    return (
      <div className="space-y-1.5">
        <Label htmlFor={`cc-${id}`}>{etiqueta}</Label>
        <Input
          id={`cc-${id}`}
          value={datos[id]}
          disabled={enviando}
          onChange={(e) => cambiar(id, formato(e.target.value))}
          onBlur={() => revisar(id)}
          aria-invalid={mensaje ? true : undefined}
          aria-describedby={mensaje ? `cc-${id}-error` : ayuda ? `cc-${id}-ayuda` : undefined}
          className={cn("rounded-xl", mensaje && "border-destructive")}
          {...props}
        />
        {mensaje ? (
          <p id={`cc-${id}-error`} role="alert" className="text-xs font-medium text-destructive">
            {mensaje}
          </p>
        ) : (
          ayuda && (
            <p id={`cc-${id}-ayuda`} className="text-xs text-muted-foreground">
              {ayuda}
            </p>
          )
        )}
      </div>
    );
  };

  return (
    <form
      className="space-y-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (valida && !enviando) onPagar();
        else setRevisados({ numero: true, titular: true, vencimiento: true, cvv: true });
      }}
    >
      {campo(
        "numero",
        "Número de tarjeta",
        { inputMode: "numeric", autoComplete: "cc-number", placeholder: "4242 4242 4242 4242" },
        formatoNumero,
        "Tarjeta de prueba: 4242 4242 4242 4242",
      )}
      {campo(
        "titular",
        "Nombre en la tarjeta",
        { autoComplete: "cc-name", placeholder: "Como aparece en la tarjeta" },
        (v) => v.toUpperCase(),
      )}
      <div className="grid grid-cols-2 gap-3">
        {campo(
          "vencimiento",
          "Vencimiento",
          { inputMode: "numeric", autoComplete: "cc-exp", placeholder: "MM/AA", maxLength: 5 },
          formatoVencimiento,
          "Mes y año, ej.: 08/30",
        )}
        {campo(
          "cvv",
          "CVV",
          { inputMode: "numeric", autoComplete: "cc-csc", placeholder: "123", maxLength: 4 },
          (v) => v.replace(/\D/g, "").slice(0, 4),
        )}
      </div>
      <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
        Pago de prueba del sandbox: el cargo de {monto} es simulado. No escribas datos de una
        tarjeta real; no se guardan ni se envían.
      </p>
      <Button type="submit" disabled={enviando || !valida} className="w-full rounded-full">
        {enviando && <Loader2 className="size-4 animate-spin" />}
        {enviando ? "Procesando pago…" : `Pagar ${monto} y confirmar`}
      </Button>
    </form>
  );
}
