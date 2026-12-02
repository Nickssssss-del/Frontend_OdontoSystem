import * as React from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { odontologosApi, propuestasApi, type PropuestaCambio, type Turno } from "@/lib/api";
import { fechaDe, fechaLarga, fechaLima, horaDe } from "@/lib/odontologos";

type Vista = "propuestos" | "otro" | "rechazar";

type Props = {
  propuesta: PropuestaCambio | null;
  onClose: () => void;
  /** Se llama después de responder: el panel recarga las citas y las propuestas. */
  onRespondida: () => void;
};

const cuando = (iso: string) => `${fechaLarga(fechaDe(iso))}, ${horaDe(iso)}`;

/**
 * El paciente responde la propuesta del odontólogo: acepta uno de los horarios propuestos, pide otro turno libre
 * (queda por confirmar) o cancela con devolución completa. Mismas reglas que la app.
 */
export function ResponderPropuestaDialog({ propuesta, onClose, onRespondida }: Props) {
  const [vista, setVista] = React.useState<Vista>("propuestos");
  const [elegido, setElegido] = React.useState<string | null>(null);
  const [fecha, setFecha] = React.useState(() => fechaLima(0));
  const [turnos, setTurnos] = React.useState<Turno[]>([]);
  const [cargando, setCargando] = React.useState(false);
  const [errorTurnos, setErrorTurnos] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);
  const [recargarTurnos, setRecargarTurnos] = React.useState(0);

  React.useEffect(() => {
    if (!propuesta) return;
    setVista("propuestos");
    setElegido(null);
    setFecha(fechaLima(0));
  }, [propuesta]);

  React.useEffect(() => {
    if (!propuesta || vista !== "otro" || !fecha) return;
    let vigente = true;
    setCargando(true);
    setErrorTurnos(null);
    odontologosApi
      .disponibilidad(propuesta.odontologo_id, propuesta.servicio_id, fecha)
      .then((d) => {
        if (!vigente) return;
        const ahora = Date.now();
        const actual = Date.parse(propuesta.inicio_actual);
        setTurnos(
          d.turnos.filter((t) => Date.parse(t.inicio) > ahora && Date.parse(t.inicio) !== actual),
        );
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        setTurnos([]);
        setErrorTurnos(e instanceof Error ? e.message : "No se pudieron cargar los horarios.");
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [propuesta, vista, fecha, recargarTurnos]);

  const cambiarVista = (v: Vista) => {
    setVista(v);
    setElegido(null);
  };

  const cerrar = () => {
    if (!enviando) onClose();
  };

  const responder = async (accion: () => Promise<unknown>, exito: string) => {
    setEnviando(true);
    try {
      await accion();
      toast.success(exito);
      onRespondida();
      onClose();
    } catch (e) {
      toast.error("No se pudo enviar tu respuesta", {
        description: e instanceof Error ? e.message : undefined,
      });
      if (vista === "otro") setRecargarTurnos((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  };

  const aceptar = () => {
    if (!propuesta || !elegido) return;
    void responder(
      () => propuestasApi.aceptar(propuesta.cita_id, elegido),
      vista === "otro"
        ? "Pediste otro horario. Te avisaremos cuando el odontólogo lo confirme."
        : "Listo, tu cita quedó en el nuevo horario.",
    );
  };

  const rechazar = () => {
    if (!propuesta) return;
    void responder(
      () => propuestasApi.rechazar(propuesta.cita_id),
      "Cita cancelada. Te devolveremos el depósito completo.",
    );
  };

  const botonHorario = (inicio: string, etiqueta: string) => (
    <Button
      key={inicio}
      type="button"
      variant={elegido === inicio ? "default" : "outline"}
      aria-pressed={elegido === inicio}
      onClick={() => setElegido(inicio)}
    >
      {etiqueta}
    </Button>
  );

  return (
    <Dialog open={propuesta !== null} onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent className="max-h-[85vh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {vista === "rechazar" ? "Cancelar la cita" : "Elige tu nuevo horario"}
          </DialogTitle>
          <DialogDescription>
            {propuesta
              ? `${propuesta.odontologo} no podrá atenderte el ${cuando(propuesta.inicio_actual)} (${propuesta.servicio}). Tu cita sigue igual hasta que elijas.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {propuesta && vista === "propuestos" && (
          <div className="space-y-4">
            {propuesta.mensaje && (
              <blockquote className="rounded-lg border-l-4 border-primary/50 bg-primary/5 px-3 py-2 text-sm">
                “{propuesta.mensaje}”
              </blockquote>
            )}
            <div role="group" aria-label="Horarios propuestos" className="grid gap-2">
              {propuesta.horarios.map((h) => botonHorario(h, cuando(h)))}
            </div>
            <p className="text-xs text-muted-foreground">
              Tu depósito pasa a la nueva cita y no gasta tu reprogramación. Responde antes del{" "}
              {cuando(propuesta.vence_en)}; si no, la cita se cancela con devolución completa.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => cambiarVista("otro")}
              >
                Elegir otro horario
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => cambiarVista("rechazar")}
              >
                Ninguno me sirve
              </Button>
            </div>
          </div>
        )}

        {propuesta && vista === "otro" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Elige cualquier horario libre de {propuesta.odontologo}. El odontólogo deberá
              confirmarlo.
            </p>
            <div className="space-y-2">
              <Label htmlFor="respuesta-fecha">Día</Label>
              <Input
                id="respuesta-fecha"
                type="date"
                value={fecha}
                min={fechaLima(0)}
                max={fechaLima(60)}
                onChange={(e) => {
                  setFecha(e.target.value);
                  setElegido(null);
                }}
              />
            </div>
            {cargando ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Buscando horarios…
              </p>
            ) : errorTurnos ? (
              <p className="text-sm text-destructive">{errorTurnos}</p>
            ) : turnos.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                No hay horarios libres este día. Prueba otro día.
              </p>
            ) : (
              <div role="group" aria-label="Hora" className="flex flex-wrap gap-2">
                {turnos.map((t) => botonHorario(t.inicio, horaDe(t.inicio)))}
              </div>
            )}
            <Button
              type="button"
              variant="link"
              className="px-0"
              onClick={() => cambiarVista("propuestos")}
            >
              Ver los horarios propuestos
            </Button>
          </div>
        )}

        {propuesta && vista === "rechazar" && (
          <p className="text-sm text-muted-foreground">
            Si ningún horario te sirve, cancelamos tu cita del {cuando(propuesta.inicio_actual)}. Te
            devolvemos el depósito completo y no cuenta como falta.
          </p>
        )}

        <DialogFooter className="gap-2">
          {vista === "rechazar" ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => cambiarVista("propuestos")}
                disabled={enviando}
              >
                Volver
              </Button>
              <Button type="button" variant="destructive" onClick={rechazar} disabled={enviando}>
                {enviando && <Loader2 className="size-4 animate-spin" />}
                Cancelar con devolución
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={cerrar} disabled={enviando}>
                Responder después
              </Button>
              <Button type="button" onClick={aceptar} disabled={enviando || !elegido}>
                {enviando && <Loader2 className="size-4 animate-spin" />}
                {vista === "otro" ? "Pedir este horario" : "Aceptar horario"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Aviso en la tarjeta de la cita: el odontólogo propuso cambiarla. */
export function AvisoPropuesta({
  propuesta,
  onVer,
}: {
  propuesta: PropuestaCambio;
  onVer: () => void;
}) {
  return (
    <section
      aria-label="Cambio de horario propuesto"
      className="flex flex-col gap-3 rounded-xl border-2 border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-warning" />
        <div>
          <p className="font-semibold">Tu odontólogo propone cambiar esta cita</p>
          <p className="text-sm text-muted-foreground">
            Responde antes del {cuando(propuesta.vence_en)}. Si no respondes, se cancela con
            devolución completa.
          </p>
        </div>
      </div>
      <Button type="button" onClick={onVer} className="shrink-0">
        Ver horarios
      </Button>
    </section>
  );
}
