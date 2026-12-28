export const MINIMO_CONTRASENA = 15;

// Solo para altas y cambios desde Ajustes. No alterar el valor que recibe Auth.
export function errorContrasena(nueva: string): string | null {
  const caracteres = Array.from(nueva.trim());
  if (caracteres.length < MINIMO_CONTRASENA) {
    return `Usá al menos ${MINIMO_CONTRASENA} caracteres sin contar los espacios del principio y del final.`;
  }
  const texto = nueva.trim().toLowerCase();
  // También detecta secuencias repetidas que terminan a mitad de un bloque.
  for (let largo = 1; largo <= 10; largo++) {
    if (texto.slice(largo) === texto.slice(0, -largo)) {
      return "Evitá repetir el mismo patrón. Probá con una frase de varias palabras.";
    }
  }
  return null;
}
