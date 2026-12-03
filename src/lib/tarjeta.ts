/**
 * Validación de la tarjeta del pago simulado (sandbox). Los datos solo viven en el formulario: nunca se guardan ni
 * se envían al backend (en modo simulado el backend no los necesita; con Mercado Pago los tokeniza su SDK).
 * Mismas reglas que la app (APPFRONTENDODONTO, src/screens/checkout/cardUtils.ts).
 */

export type DatosTarjeta = { numero: string; titular: string; vencimiento: string; cvv: string };
export type CampoTarjeta = keyof DatosTarjeta;

/** Algoritmo de Luhn: detecta números mal tipeados. */
export function luhn(numero: string): boolean {
  const digitos = numero.replace(/\D/g, "");
  if (digitos.length < 13 || digitos.length > 19) return false;
  let suma = 0;
  let doble = false;
  for (let i = digitos.length - 1; i >= 0; i--) {
    let d = Number(digitos[i]);
    if (doble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
    doble = !doble;
  }
  return suma % 10 === 0;
}

/** "4242424242424242" → "4242 4242 4242 4242" */
export const formatoNumero = (valor: string) =>
  valor
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();

/** "1230" → "12/30" */
export function formatoVencimiento(valor: string): string {
  const d = valor.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}/${d.slice(2)}`;
}

/** MM/AA: mes y los 2 últimos dígitos del año (08/30 = agosto de 2030). */
export function validarVencimiento(valor: string, hoy: Date = new Date()): string | undefined {
  const [mm, aa] = valor.split("/");
  if (!mm || !aa || mm.length !== 2 || aa.length !== 2) return "Escribe mes y año: MM/AA";
  const mes = Number(mm);
  if (mes < 1 || mes > 12) return "El mes va de 01 a 12";
  const anio = 2000 + Number(aa);
  if (anio > hoy.getFullYear() + 20) return "Año inválido";
  if (anio < hoy.getFullYear() || (anio === hoy.getFullYear() && mes < hoy.getMonth() + 1)) {
    return "Tarjeta vencida";
  }
  return undefined;
}

/** Error de un dato, o undefined si está bien. */
export function validarCampo(campo: CampoTarjeta, valor: string): string | undefined {
  switch (campo) {
    case "numero": {
      const digitos = valor.replace(/\s/g, "");
      if (!digitos) return "Ingresa el número de tarjeta";
      if (digitos.length < 13) return "Número incompleto";
      return luhn(digitos) ? undefined : "Número de tarjeta inválido";
    }
    case "titular":
      if (!valor.trim()) return "Ingresa el nombre del titular";
      return valor.trim().length < 3 ? "Nombre demasiado corto" : undefined;
    case "vencimiento":
      return valor ? validarVencimiento(valor) : "Ingresa la fecha de vencimiento";
    case "cvv":
      if (!valor) return "Ingresa el CVV";
      return valor.length < 3 ? "El CVV tiene 3 o 4 dígitos" : undefined;
  }
}

export const tarjetaValida = (t: DatosTarjeta) =>
  (Object.keys(t) as CampoTarjeta[]).every((c) => !validarCampo(c, t[c]));
