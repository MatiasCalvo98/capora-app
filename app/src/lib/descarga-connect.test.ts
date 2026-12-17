import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("incluye el instalador de Windows verificado en la descarga de producción", () => {
  const ruta = "public/descargas/windows/Capora-Connect.exe";
  const archivo = readFileSync(ruta);
  expect(archivo.toString("ascii", 0, 2)).toBe("MZ");
  const hash = createHash("sha256").update(archivo).digest("hex").toUpperCase();
  expect(readFileSync(ruta + ".sha256", "ascii").trim()).toBe(hash + "  Capora-Connect.exe");
});
