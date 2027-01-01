import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";

export async function GET(request:Request){
  const headers={"Cache-Control":"private, no-store"};
  if(request.headers.get("sec-fetch-site")!=="same-origin") return new Response(null,{status:403,headers});
  const schema=z.array(z.guid()).max(10);
  const ids=schema.safeParse(request.headers.get("x-capora-usuarios")?.split(",")??[]);
  if(!ids.success)return new Response(null,{status:400,headers});
  try{
    // La RPC privada verifica sesión, rol y AAL2 a cada lectura, también en el directorio.
    const db=await crearClienteServidor();
    const {data,error}=await db.rpc("en_vivo_admin",{ids:ids.data.length?ids.data:null}).abortSignal(AbortSignal.timeout(5000));
    if(error||!data)return new Response(null,{status:error?.code==="42501"?403:503,headers});
    return Response.json(data,{headers});
  }catch{return new Response(null,{status:503,headers});}
}
