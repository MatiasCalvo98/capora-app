import { florero, simularVenta } from "@/lib/primera-cotizacion";

// Pedido de muestra en venta directa. El descuento y la seña se aplican al lote.
export function pedidoDemo(precio:number, cantidad:number, descuento:boolean, pagado:boolean, falla:boolean) {
  const pieza=simularVenta(false,descuento,false,precio);
  const lista=precio*cantidad;
  const total=pieza.cobrado*cantidad;
  const sena=total*0.3;
  const consumo=Number(florero.materiales[0].gramos)*cantidad;
  const reimpresion=falla?simularVenta(false,descuento,true,precio).cobertura:0;
  // Al cierre del trabajo usamos la pérdida efectiva en lugar de la reserva estimada.
  const produccion=pieza.costo*cantidad;
  return {lista,total,sena,saldo:pagado?0:total-sena,consumo,produccion,reimpresion,
    ganancia:total-produccion-reimpresion};
}
