import * as React from "react";
import { CalendarClock, Loader2, X } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { odontologosApi, propuestasApi, type PropuestaCambio, type Turno } from "@/lib/api";
import { fechaDe, fechaLarga, fechaLima, horaDe } from "@/lib/odontologos";
import {
  alternarHorario,
  MAX_HORARIOS_PROPUESTOS,
  MENSAJE_PROPUESTA_MAX,
} from "@/lib/propuesta-cambio";
import type { Appointment } from "@/lib/app-state-types";

type Props = {
  cita: Appointment | null;
  onClose: () => void;
  onPropuesta: (propuesta: PropuestaCambio) => void;
};

/**
 * El odontólogo elige de 1 a 3 horarios libres (de uno o varios días) y un mensaje opcional. La cita no cambia:
 * el paciente recibe correo y push, y acepta uno, elige otro o cancela con devolución completa.
 */
export function ProponerHorarioDialog({ cita, onClose, onPropuesta }: Props) {
  const [fecha, setFecha] = React.useState(() => fechaLima(1));
  const [turnos, setTurnos] = React.useState<Turno[]>([]);
  const [cargando, setCargando] = React.useState(false);
  const [errorTurnos, setErrorTurnos] = React.useState<string | null>(null);
  const [seleccionados, setSeleccionados] = React.useState<string[]>([]);
  const [mensaje, setMensaje] = React.useState("");
  const [enviando, setEnviando] = React.useState(false);

  // Al abrir para otra cita se empieza de cero
  React.useEffect(() => {
    if (!cita) return;
    setFecha(fechaLima(1));
    setSeleccionados([]);
    setMensaje("");
  }, [cita]);

  React.useEffect(() => {
    if (!cita?.serviceId || !fecha) return;
    let vigente = true;
    setCargando(true);
    setErrorTurnos(null);
    odontologosApi
      .disponibilidad(cita.dentistId, cita.serviceId, fecha)
      .then((d) => {
        if (!vigente) return;
        // El horario actual de la cita no se ofrece (el backend lo rechaza)
        setTurnos(d.turnos.filter((t) => Date.parse(t.inicio) !== Date.parse(cita.inicio)));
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
  }, [cita, fecha]);

  const cerrar = () => {
    if (!enviando) onClose();
  };

  const enviar = async () => {
    if (!cita || seleccionados.length === 0 || enviando) return;
    setEnviando(true);
    try {
      const propuesta = await propuestasApi.proponer(
        cita.id,
        seleccionados,
        mensaje.trim() || undefined,
      );
      toast.success("Propuesta enviada", {
        description: `${cita.patient} recibirá un correo y una notificación para elegir el nuevo horario.`,
      });
      onPropuesta(propuesta);
      onClose();
    } catch (e) {
      toast.error("No se pudo enviar la propuesta", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setEnviando(false);
    }
  };

  const lleno = seleccionados.length >= MAX_HORARIOS_PROPUESTOS;

  return (
    <Dialog open={cita !== null} onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent className="max-h-[85vh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Proponer otro horario</DialogTitle>
          <DialogDescription>
            {cita
              ? `${cita.patient} · ${cita.service} · ${fechaLarga(cita.date)}, ${cita.time}. La cita no cambia hasta que el paciente elija. Si no responde 2 h antes, se cancela con devolución completa.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {cita && !cita.serviceId ? (
          <p className="text-sm text-destructive">
            Esta cita no trae el servicio; recarga la agenda e inténtalo de nuevo.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="propuesta-fecha">Día</Label>
              <Input
                id="propuesta-fecha"
                type="date"
                value={fecha}
                min={fechaLima(0)}
                max={fechaLima(60)}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">
                Horarios libres{" "}
                <span className="font-normal text-muted-foreground">
                  (elige hasta {MAX_HORARIOS_PROPUESTOS}; puedes cambiar de día)
                </span>
              </p>
              {cargando ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Buscando horarios…
                </p>
              ) : errorTurnos ? (
                <p className="text-sm text-destructive">{errorTurnos}</p>
              ) : turnos.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                  No tienes horarios libres este día para este servicio. Prueba otro día.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {turnos.map((t) => {
                    const marcado = seleccionados.includes(t.inicio);
                    return (
                      <Button
                        key={t.inicio}
                        type="button"
                        size="sm"
                        variant={marcado ? "default" : "outline"}
                        aria-pressed={marcado}
                        disabled={!marcado && lleno}
                        onClick={() => setSeleccionados((s) => alternarHorario(s, t.inicio))}
                      >
                        {horaDe(t.inicio)}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>

            {seleccionados.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Vas a proponer</p>
                <ul className="space-y-1">
                  {seleccionados.map((h) => (
                    <li
                      key={h}
                      className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-1.5 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <CalendarClock className="size-4 text-primary" />
                        {fechaLarga(fechaDe(h))}, {horaDe(h)}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label={`Quitar ${fechaLarga(fechaDe(h))}, ${horaDe(h)}`}
                        onClick={() => setSeleccionados((s) => alternarHorario(s, h))}
                      >
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="propuesta-mensaje">Mensaje para el paciente (opcional)</Label>
              <Textarea
                id="propuesta-mensaje"
                value={mensaje}
                maxLength={MENSAJE_PROPUESTA_MAX}
                placeholder="Ej.: tuve una emergencia, disculpa las molestias."
                onChange={(e) => setMensaje(e.target.value)}
              />
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={cerrar} disabled={enviando}>
            Volver
          </Button>
          <Button
            type="button"
            onClick={() => void enviar()}
            disabled={enviando || seleccionados.length === 0}
          >
            {enviando && <Loader2 className="size-4 animate-spin" />}
            {seleccionados.length > 1
              ? `Proponer ${seleccionados.length} horarios`
              : "Proponer horario"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
