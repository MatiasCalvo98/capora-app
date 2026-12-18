import { sesion } from "@/lib/datos/sesion";
import { leerPlan } from "@/lib/datos/suscripcion";

const tablas:Record<string,string>={
  talleres:"id",impresoras:"id",canales:"id",insumos:"id",productos:"id",clientes:"id",presupuestos:"id",
  pedidos:"id",fallas:"id",existencias:"insumo_id",reservas_stock:"id",movimientos_stock:"id",
  pedido_resultados:"pedido_id",gastos_taller:"id",impresiones:"id",eventos_impresion:"id",tandas:"id",
};
const padres:Record<string,string>={
  cobros:"pedidos",presupuesto_items:"presupuestos",pedido_items:"pedidos",receta_lineas:"productos",
  producto_precios:"productos",insumo_precios:"insumos",
};

export async function GET(){
  const {supabase,tallerId}=await sesion();
  if(!(await leerPlan()).duenio)return new Response(null,{status:403});
  const salida:Record<string,unknown[]>={};
  for(const tabla of [...Object.keys(tablas),...Object.keys(padres)]){
    const padre=padres[tabla];
    const campo=padre?padre+".taller_id":tabla==="talleres"?"id":"taller_id";
    const filas:unknown[]=[];
    for(;;){
      let consulta=supabase.from(tabla).select(padre?"*,"+padre+"!inner(taller_id)":"*")
        .eq(campo,tallerId).order(tabla==="producto_precios"?"producto_id":tablas[tabla]??"id");
      if(tabla==="producto_precios")consulta=consulta.order("canal_id");
      const {data,error}=await consulta.range(filas.length,filas.length+499);
      if(error)return new Response("No se pudo completar la exportación.",{status:503});
      if(!data?.length)break;
      filas.push(...data);
    }
    salida[tabla]=filas;
  }
  const consultas:unknown[]=[];
  for(let pagina=0;;pagina++){
    const {data,error}=await supabase.rpc("tienda_gestion",{t:tallerId,d:{accion:"leer",pagina}});
    if(error||!data)return new Response("No se pudo exportar la tienda.",{status:503});
    if(!pagina){
      salida.tienda=data.perfil?[data.perfil]:[];
      salida.fichas=data.fichas;
    }
    consultas.push(...data.consultas);
    if(!data.consultas.length||consultas.length>=data.total)break;
  }
  salida.consultas=consultas;
  return Response.json(salida,{headers:{"Cache-Control":"private, no-store","Content-Disposition":'attachment; filename="capora-taller.json"'}});
}
