import { expect,it } from "vitest";
import { caida,cohortes,costo,enlace,minutosHasta,perfilar,retencion,alertas,rendimiento,type TallerMedido } from "./crecimiento";

const base:TallerMedido={id:"1",nombre:"Demo",plan:"Beta",alta:"2026-12-01T12:00:00Z",edad:17,
  primeras:{producto:"2026-12-01T12:15:00Z"},uso:{producto:[16,10,3,2,0]},pago:null,limite:false,reutiliza:false};

it("D1, D7 y semanas cerradas usan una base elegible, sin anticipar el día actual",()=>{
  const lista=[base,{...base,edad:7,uso:{producto:[0]}}];
  expect(retencion(lista,7)).toEqual({base:1,vuelven:1});
  expect(retencion(lista,1)).toEqual({base:2,vuelven:1});
  expect(retencion(lista,30)).toEqual({base:0,vuelven:0});
  expect(cohortes(lista,"2026-12-18")[1]).toMatchObject({fecha:"2026-11-30",total:1});
  expect(minutosHasta(lista,"producto")).toBe(15);
  expect(minutosHasta(lista,"calculadora")).toBeNull();
});

it("distingue recurrencia, riesgo y potencial sin confundir visitas con valor",()=>{
  expect(perfilar(base).grupos).toMatchObject({semana:true,recurrentes:true,intensivos:false});
  const inactivo=perfilar({...base,edad:40,uso:{actividad:[38]},primeras:{}});
  expect(inactivo.grupos).toMatchObject({semana:false,inactivos:true,pendientes:true});
  const riesgo=perfilar({...base,edad:40,uso:{producto:[15,18,22]},limite:true});
  expect(riesgo.grupos).toMatchObject({riesgo:true,potenciales:true});
  expect(alertas([riesgo])).toHaveLength(0);
  expect(alertas([riesgo,riesgo,riesgo])).toHaveLength(2);
});

it("conserva el costo sin tráfico, sin inventar conversiones",()=>{
  const v={origen:"meta",medio:"social",campana:"beta",anuncio:"pieza_a"};
  expect(enlace("https://example.test/cotizar",v)).toContain("utm_content=pieza_a");
  expect(costo(12000,4)).toBe(3000);
  expect(costo(12000,0)).toBeNull();
  const filas=rendimiento({hoy:"2026-12-18",dias:7,historial:10,minutosPublicos:null,talleres:[],campanas:[],gastos:[{...v,pesos:12000,dia:"2026-12-18"}]});
  expect(filas[0]).toMatchObject({visitas:0,inversion:12000});
});

it("evita alertas de caída con pocas visitas o variación pequeña",()=>{
  const c=(n:number,visitas=200)=>({visitas,cotizaciones:n});
  expect(caida(c(5,15),c(12,15))).toBeNull();
  expect(caida(c(94),c(100))).toBeNull();
  expect(caida(c(50),c(100))).toBe(50);
});

it("no considera inactivo ni sin activar a un taller anterior al inicio de la medición",()=>{
  const t=perfilar({...base,edad:70,uso:{},primeras:{}},5);
  expect(t.grupos).toMatchObject({pendientes:false,inactivos:false});
});
