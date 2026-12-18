import "server-only";
import sharp from "sharp";

// Reprocesar también los archivos ya comprimidos por el navegador. Descartar EXIF y animación.
export async function optimizar(f: FormDataEntryValue | null) {
  if (!(f instanceof File) || !f.size || f.size > 850000) throw Error("Archivo inválido");
  const bytes = Buffer.from(await f.arrayBuffer());
  const encabezado = bytes.subarray(0, 12).toString("hex");
  if (!/^(ffd8ff|89504e470d0a1a0a|52494646........57454250)/.test(encabezado)) throw Error("Formato inválido");
  for (const lado of [1440, 1000, 720]) {
    const data = await sharp(bytes, { limitInputPixels: 18000000 })
      .rotate()
      .resize(lado, lado, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: lado === 1440 ? 84 : 72 })
      .toBuffer();
    if (data.length <= 240000) return data.toString("base64");
  }
  throw Error("Foto demasiado grande");
}
