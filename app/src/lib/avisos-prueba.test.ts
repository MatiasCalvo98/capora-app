import {afterEach,it,expect,vi} from "vitest";
import {entregarAvisos} from "./avisos-prueba";
const config={sitio:"https://taller.example",desde:"avisos@capora.example",clave:"local"};
const id="00000000-0000-4000-8000-000000000015";
const email="qa@capora.example";
afterEach(()=>{vi.unstubAllGlobals()});
it.each(["bienvenida","vencimiento","maker"])("prepara %s, identifica el envío y confirma una sola entrega",async etapa=>{
 const confirmar=vi.fn();
 const enviar=vi.fn().mockResolvedValue(Response.json({id:"recibo"}));
 vi.stubGlobal("fetch",enviar);
 expect(await entregarAvisos([{id,email,etapa}],config,confirmar)).toEqual({enviados:1,errores:0});
 const opciones=enviar.mock.calls[0][1];
 expect(opciones.headers["Idempotency-Key"]).toBe("capora/"+id);
 expect(JSON.parse(opciones.body)).toMatchObject({to:[email],text:expect.stringContaining("https://taller.example/plan")});
 expect(confirmar).toHaveBeenCalledExactlyOnceWith(id);
});
it("no confirma un rechazo ni contacta al proveedor con datos inválidos",async()=>{
 const confirmar=vi.fn();
 const enviar=vi.fn().mockResolvedValue(new Response(null,{status:429}));
 vi.stubGlobal("fetch",enviar);
 expect(await entregarAvisos([{id,email,etapa:"maker"}],config,confirmar)).toEqual({enviados:0,errores:1});
 await expect(entregarAvisos([{id,email,etapa:"otra"}],config,confirmar)).rejects.toThrow();
 expect(confirmar).not.toHaveBeenCalled();
 expect(enviar).toHaveBeenCalledTimes(1);
});
