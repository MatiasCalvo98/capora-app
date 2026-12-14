import { Document, Image, Page, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";

/**
 * PDF de un presupuesto (A4). Lo arma el servidor con @react-pdf/renderer.
 * Plan Gratis: encabezado con la marca de Capora. Plan Pro: el logo del taller (si lo cargó) y sin marca de Capora.
 */

export type DatosPdf = {
  taller: { nombre: string; contacto: string | null };
  /** Logo del taller como data URI (png o jpg). Solo con plan Pro. */
  logo: string | null;
  marcaCapora: boolean;
  numero: number;
  fecha: string;
  validoHasta: string | null;
  cliente: { nombre: string; contacto: string | null } | null;
  items: { descripcion: string; cantidad: string; precio: string; subtotal: string }[];
  subtotal: string;
  descuento: { pct: string; monto: string } | null;
  total: string;
  sena: { pct: string; monto: string; saldo: string } | null;
  notas: string | null;
};

// Helvetica (la fuente incluida en todo PDF) solo tiene Latin-1: se cambian los signos que no tiene.
const REEMPLAZOS: Record<string, string> = { "−": "-", "–": "-", "—": "-", "“": '"', "”": '"', "‘": "'", "’": "'", "…": "...", "•": "·" };
export const aLatin1 = (t: string) =>
  t
    .replace(/[−–—“”‘’…•]/g, (c) => REEMPLAZOS[c] ?? c)
    .replace(/[^\u0000-ÿ]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const TINTA = "#16151a";
const SUAVE = "#6b6878";
const LINEA = "#e4e1ec";
const MARCA = "#6d4fd8";
const FONDO = "#f6f4fb";

const s = StyleSheet.create({
  pagina: { paddingTop: 44, paddingBottom: 64, paddingHorizontal: 48, fontFamily: "Helvetica", fontSize: 10, color: TINTA, lineHeight: 1.35 },
  encabezado: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 },
  marca: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  palabraMarca: { fontFamily: "Helvetica-Bold", fontSize: 15, marginLeft: 6, letterSpacing: -0.3 },
  logo: { maxWidth: 150, maxHeight: 60, objectFit: "contain", marginBottom: 10 },
  taller: { fontFamily: "Helvetica-Bold", fontSize: 13, marginBottom: 2 },
  suave: { color: SUAVE },
  etiqueta: { fontSize: 8, color: SUAVE, letterSpacing: 0.8, textTransform: "uppercase" },
  titulo: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1, color: MARCA, letterSpacing: -0.4, marginBottom: 6 },
  derecha: { textAlign: "right" },
  cliente: { backgroundColor: FONDO, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 14, marginBottom: 20 },
  tablaCabecera: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: TINTA, paddingBottom: 5, marginBottom: 2 },
  fila: { flexDirection: "row", borderBottomWidth: 0.6, borderBottomColor: LINEA, paddingVertical: 7 },
  colDesc: { flex: 1, paddingRight: 8 },
  colCant: { width: 50, textAlign: "right" },
  colPrecio: { width: 90, textAlign: "right" },
  colSub: { width: 90, textAlign: "right" },
  totales: { alignSelf: "flex-end", width: 230, marginTop: 14 },
  lineaTotal: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  total: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: TINTA, marginTop: 4, paddingTop: 7 },
  totalTexto: { fontFamily: "Helvetica-Bold", fontSize: 14 },
  notas: { marginTop: 26, borderTopWidth: 0.6, borderTopColor: LINEA, paddingTop: 10 },
  pie: { position: "absolute", bottom: 28, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: SUAVE },
});

const CAPAS: [number, number, number][] = [
  [15.3, 4.5, 17.4], [9.2, 9, 29.5], [6.1, 13.5, 9], [4.5, 18, 9], [4, 22.5, 9],
  [4.5, 27, 9], [6.1, 31.5, 9], [9.2, 36, 29.5], [15.3, 40.5, 17.4],
];

/** La C de nueve capas de Capora. */
function Isotipo({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {CAPAS.map(([x, y, w], i) => (
        <Rect key={i} x={x} y={y} width={w} height={3} rx={1.5} fill={i === CAPAS.length - 1 ? MARCA : TINTA} />
      ))}
    </Svg>
  );
}

export function PresupuestoPdf({ d }: { d: DatosPdf }) {
  const t = aLatin1;
  return (
    <Document title={t(`Presupuesto ${d.numero} - ${d.taller.nombre}`)} author={t(d.taller.nombre)} creator="Capora" producer="Capora">
      <Page size="A4" style={s.pagina}>
        <View style={s.encabezado}>
          <View style={{ maxWidth: 300 }}>
            {d.logo ? (
              // eslint-disable-next-line jsx-a11y/alt-text -- es un PDF, no HTML
              <Image src={d.logo} style={s.logo} />
            ) : d.marcaCapora ? (
              <View style={s.marca}>
                <Isotipo />
                <Text style={s.palabraMarca}>capora</Text>
              </View>
            ) : null}
            <Text style={s.taller}>{t(d.taller.nombre)}</Text>
            {d.taller.contacto ? <Text style={s.suave}>{t(d.taller.contacto)}</Text> : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.titulo}>PRESUPUESTO</Text>
            <Text style={[s.derecha, { fontFamily: "Helvetica-Bold", fontSize: 11 }]}>N.º {d.numero}</Text>
            <Text style={[s.derecha, s.suave, { marginTop: 6 }]}>Fecha: {d.fecha}</Text>
            {d.validoHasta ? <Text style={[s.derecha, s.suave]}>Válido hasta: {d.validoHasta}</Text> : null}
          </View>
        </View>

        {d.cliente ? (
          <View style={s.cliente}>
            <Text style={s.etiqueta}>Para</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 2 }}>{t(d.cliente.nombre)}</Text>
            {d.cliente.contacto ? <Text style={s.suave}>{t(d.cliente.contacto)}</Text> : null}
          </View>
        ) : null}

        <View style={s.tablaCabecera} fixed>
          <Text style={[s.colDesc, s.etiqueta]}>Descripción</Text>
          <Text style={[s.colCant, s.etiqueta]}>Cant.</Text>
          <Text style={[s.colPrecio, s.etiqueta]}>Precio unit.</Text>
          <Text style={[s.colSub, s.etiqueta]}>Subtotal</Text>
        </View>
        {d.items.map((i, n) => (
          <View key={n} style={s.fila} wrap={false}>
            <Text style={s.colDesc}>{t(i.descripcion)}</Text>
            <Text style={s.colCant}>{i.cantidad}</Text>
            <Text style={s.colPrecio}>{i.precio}</Text>
            <Text style={[s.colSub, { fontFamily: "Helvetica-Bold" }]}>{i.subtotal}</Text>
          </View>
        ))}

        <View style={s.totales} wrap={false}>
          {d.descuento ? (
            <>
              <View style={s.lineaTotal}>
                <Text style={s.suave}>Subtotal</Text>
                <Text>{d.subtotal}</Text>
              </View>
              <View style={s.lineaTotal}>
                <Text style={s.suave}>Descuento {d.descuento.pct}</Text>
                <Text>-{d.descuento.monto}</Text>
              </View>
            </>
          ) : null}
          <View style={s.total}>
            <Text style={s.totalTexto}>Total</Text>
            <Text style={s.totalTexto}>{d.total}</Text>
          </View>
          {d.sena ? (
            <>
              <View style={[s.lineaTotal, { marginTop: 6 }]}>
                <Text style={s.suave}>Seña para empezar ({d.sena.pct})</Text>
                <Text>{d.sena.monto}</Text>
              </View>
              <View style={s.lineaTotal}>
                <Text style={s.suave}>Saldo a la entrega</Text>
                <Text>{d.sena.saldo}</Text>
              </View>
            </>
          ) : null}
        </View>

        {d.notas ? (
          <View style={s.notas} wrap={false}>
            <Text style={s.etiqueta}>Notas</Text>
            <Text style={{ marginTop: 3 }}>{t(d.notas)}</Text>
          </View>
        ) : null}

        <View style={s.pie} fixed>
          <Text>{d.marcaCapora ? "Hecho con Capora · costos y presupuestos para talleres de impresión 3D" : ""}</Text>
          <Text render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${pageNumber} / ${totalPages}` : "")} />
        </View>
      </Page>
    </Document>
  );
}
