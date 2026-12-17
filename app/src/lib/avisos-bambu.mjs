// Compartido entre Producción y el panel local. Los reportes originales quedan intactos.
// Fuentes y alcance del catálogo en connect/README.md.
/** @typedef {{titulo:string, detalle:string, guia?:string}} Aviso */

const revisarPantalla = "Consultá la pantalla de la impresora o Bambu Handy antes de continuar.";
const desconocido = { titulo: "La impresora necesita atención", detalle: revisarPantalla };
const obstruccion = {
  titulo: "Posible obstrucción en la boquilla",
  detalle:
    "La impresora detectó resistencia al extruir el filamento. Revisá el aviso en la pantalla antes de reanudar.",
};
const ventilador = {
  titulo: "El ventilador de la boquilla gira demasiado lento",
  detalle: "Puede afectar la refrigeración. Revisá el aviso de la impresora antes de continuar.",
};
const sinMaterial = {
  titulo: "Se agotó el filamento del AMS",
  detalle: "Revisá la bobina indicada en la pantalla de la impresora.",
};
const recorrido = "Revisá si la bobina está trabada o el filamento está enredado.";
const temperatura =
  "Detené la impresión y dejá enfriar la máquina. Consultá las indicaciones de Bambu Lab antes de volver a usarla.";
const placa = "Con la impresora detenida y fría, comprobá que la placa esté bien apoyada y sin obstáculos.";
const acumulacion = {
  titulo: "Revisá la boquilla y la placa",
  detalle:
    "Puede haber filamento acumulado en la boquilla o la placa puede estar mal colocada. Mirá sin tocar piezas calientes ni en movimiento.",
  guia: "https://wiki.bambulab.com/en/a1-mini/troubleshooting/hmscode/0300_1A00_0002_0001",
};

/** @type {Map<string,Aviso>} */
const catalogo = new Map([
  ["03001A0000020001", acumulacion],
  ["03008014", acumulacion],
  [
    "0500050000010031",
    {
      titulo: "Posible incompatibilidad con el software de impresión",
      detalle: "Si el aviso persiste, revisá la versión de Bambu Studio y el firmware de la impresora.",
    },
  ],
  ["03001A0000020002", obstruccion],
  ["03000D0000020003", { titulo: "La placa no se detectó correctamente", detalle: placa }],
  ["0300030000020002", ventilador],
  ["0300010000010003", { titulo: "La cama superó la temperatura prevista", detalle: temperatura }],
  ["0300020000010003", { titulo: "Posible sobrecalentamiento de la boquilla", detalle: temperatura }],
  ["03000D000001000B", { titulo: "El eje Z encontró resistencia", detalle: revisarPantalla }],
  ["0300180000010006", { titulo: "La impresora detectó un problema de nivelación", detalle: placa }],
  [
    "07FF200000020001",
    {
      titulo: "Se agotó el filamento de la bobina externa",
      detalle: "Seguí las indicaciones en pantalla para cargar otra bobina.",
    },
  ],
  ["0700700000020007", sinMaterial],
  ["03004000", { titulo: "El eje Z no pudo volver a su posición inicial", detalle: revisarPantalla }],
  ["03004002", { titulo: "No se pudo nivelar la cama", detalle: placa }],
  ["03004003", { titulo: "Problema de temperatura en la boquilla", detalle: temperatura }],
  ["03004004", { titulo: "Problema de temperatura en la cama", detalle: temperatura }],
  ["03004005", ventilador],
  ["03004006", obstruccion],
  ["03004008", { titulo: "El AMS no pudo cambiar el filamento", detalle: recorrido }],
  ["03004009", { titulo: "Los ejes X e Y no pudieron volver a su posición inicial", detalle: revisarPantalla }],
  ["0300400C", { titulo: "Impresión cancelada", detalle: "" }],
  ["0300400D", { titulo: "No se pudo reanudar tras un corte de luz", detalle: revisarPantalla }],
  [
    "05004001",
    {
      titulo: "La impresora perdió la conexión con Bambu Cloud",
      detalle: "Revisá la conexión a internet del taller.",
    },
  ],
  [
    "05004003",
    {
      titulo: "No se pudo leer el archivo de impresión",
      detalle: "Revisá el laminado antes de volver a enviar el archivo.",
    },
  ],
  [
    "05004006",
    {
      titulo: "Falta espacio en la impresora",
      detalle: "Revisá el almacenamiento disponible antes de enviar el trabajo.",
    },
  ],
  ["07008001", { titulo: "No se pudo cortar el filamento", detalle: revisarPantalla }],
  ["07008002", { titulo: "El cortador de filamento está trabado", detalle: revisarPantalla }],
  ["07008003", { titulo: "No se pudo retirar el filamento del extrusor", detalle: recorrido }],
  ["07008004", { titulo: "El filamento no pudo volver al AMS", detalle: recorrido }],
  ["07008005", { titulo: "El filamento no sale del AMS", detalle: recorrido }],
  ["07008006", { titulo: "El filamento no llega al cabezal", detalle: recorrido }],
  ["07008007", { titulo: "La impresora no pudo extruir el filamento", detalle: recorrido }],
  ["07008010", { titulo: "El motor del AMS está sobrecargado", detalle: recorrido }],
  ["07008011", sinMaterial],
]);
for (let i = 0; i < 4; i++) {
  catalogo.set("07002" + i + "0000020001", {
    titulo: "Se agotó el filamento en la posición " + (i + 1) + " del AMS",
    detalle: "Seguí las indicaciones en pantalla para cambiar la bobina.",
  });
}

/**
 * Un reporte puede mezclar un estado, un error y una lista de avisos HMS.
 * Comparar el identificador completo evita confundir problemas del mismo sensor.
 * @param {string | null | undefined} reporte
 * @returns {Aviso[]}
 */
export function avisosBambu(reporte) {
  const avisos = new Map();
  let listaHms = false;
  for (const parte of (reporte ?? "").split(/\s*·\s*/)) {
    const texto = parte.trim();
    if (!texto) continue;
    if (/^Avisos HMS$/i.test(texto)) {
      listaHms = true;
      continue;
    }
    const tecnico =
      listaHms || /^(?:(?:Avisos )?HMS\b|HMS_|Error\s+[\da-f]{4}|[\da-f]{4}[-_]?[\da-f]{4})/i.test(texto);
    listaHms = false;
    if (!tecnico) {
      avisos.set(texto, { titulo: texto, detalle: "" });
      continue;
    }
    for (const item of texto.split(",")) {
      const codigo = item
        .trim()
        .replace(/^(?:(?:Avisos )?HMS|Error)[\s:_-]*/i, "")
        .replace(/[-_]/g, "")
        .toUpperCase();
      const aviso = catalogo.get(codigo) ?? desconocido;
      avisos.set(aviso.titulo, aviso);
    }
  }
  if (listaHms) avisos.set(desconocido.titulo, desconocido);
  return [...avisos.values()];
}

/** @param {string | null | undefined} reporte */
export function textoAvisos(reporte) {
  return avisosBambu(reporte)
    .map((a) => (a.detalle ? a.titulo + ". " + a.detalle : a.titulo))
    .join(" ");
}
