import { Store, Sparkles, ChartNoAxesCombined, Calculator, CircleDot, FileText, House, LayoutGrid, Package, Printer, Settings, UsersRound } from "lucide-react";

export const SECCIONES = [
  { href: "/", label: "Inicio", Icono: House },
  { href: "/calculadora", label: "Calculadora", Icono: Calculator },
  { href: "/catalogo", label: "Catálogo", Icono: LayoutGrid },
  { href: "/tienda", label: "Tienda", Icono: Store },
  { href: "/presupuestos", label: "Presupuestos", Icono: FileText },
  { href: "/pedidos", label: "Pedidos", Icono: Package },
  { href: "/produccion", label: "Producción", Icono: Printer },
  { href: "/clientes", label: "Clientes", Icono: UsersRound },
  { href: "/insumos", label: "Insumos", Icono: CircleDot },
  { href: "/rentabilidad", label: "Rentabilidad", Icono: ChartNoAxesCombined },
  { href: "/plan", label: "Mi plan", Icono: Sparkles },
  { href: "/ajustes", label: "Ajustes", Icono: Settings },
];

export const esRutaActiva = (ruta: string, href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));
