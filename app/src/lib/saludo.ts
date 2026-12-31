export type Cuenta = { email?: string; user_metadata?: Record<string, unknown> };

const hora = new Intl.DateTimeFormat("es-AR", {
  hour: "numeric", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires",
});

function primerNombre({ user_metadata, email }: Cuenta) {
  for (const campo of ["nombre", "first_name", "given_name", "full_name", "name", "display_name"]) {
    const valor = user_metadata?.[campo];
    if (typeof valor !== "string") continue;
    const nombre = valor.trim().normalize().split(/\s+/, 1)[0];
    if (nombre.length <= 32 && /^\p{L}+(?:[-'’]\p{L}+)*$/u.test(nombre)) return nombre;
  }

  // El alta por enlace solo pide correo. Limitamos la inferencia a nombre.apellido.
  const parte = email?.match(/^([a-z]{2,24})[._][a-z]{2,32}(?:\+[^@]+)?@/i)?.[1];
  if (!parte || /^(admin|contacto|info|ventas|soporte|hola|taller|equipo|pedidos|mail|comercial)$/i.test(parte)) return "";
  return parte.toLowerCase();
}

export function saludo(ahora: Date, usuario: Cuenta) {
  const h = Number(hora.format(ahora));
  const texto = h < 6 ? "Buenas noches" : h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
  const nombre = primerNombre(usuario);
  return nombre ? `${texto}, ${nombre.charAt(0).toLocaleUpperCase("es-AR")}${nombre.slice(1)}` : texto;
}
