import { beforeEach, expect, it, vi } from "vitest";
import { cambiarContrasena } from "@/app/(app)/ajustes/acciones";
import { enviarEnlace, ingresarConContrasena } from "@/app/ingresar/acciones";

const auth=vi.hoisted(()=>({updateUser:vi.fn(),signInWithOtp:vi.fn(),signInWithPassword:vi.fn()}));
vi.mock("@/lib/datos/leer",()=>({sesion:async()=>({supabase:{auth}})}));
vi.mock("@/lib/supabase/server",()=>({crearClienteServidor:async()=>({auth})}));
vi.mock("@/lib/datos/suscripcion",()=>({esPreview:()=>false}));
vi.mock("next/headers",()=>({headers:async()=>new Headers({origin:"https://capora.example"})}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error(url);}}));
beforeEach(()=>{
  vi.resetAllMocks();
  for(const metodo of Object.values(auth)) metodo.mockResolvedValue({error:null});
});

function cambiar(nueva:string,repetir=nueva){
  const form=new FormData();
  form.set("contrasena",nueva);
  form.set("repetir",repetir);
  return cambiarContrasena(null,form);
}

it("valida en el servidor la longitud, la confirmación y los patrones triviales antes de guardar",async()=>{
  for(const clave of ["tres nubes más","x".repeat(20)," ".repeat(18),"12345678901234567890","abc".repeat(7),"🔵".repeat(8)]){
    expect(await cambiar(clave)).toMatchObject({ok:false});
  }
  expect(await cambiar("Sol y lluvia de abril","distinta")).toMatchObject({ok:false});
  expect(auth.updateUser).not.toHaveBeenCalled();
});

it("acepta 15 caracteres y preserva las frases largas con espacios y acentos",async()=>{
  for (const clave of ["Nubes de otoño!", "  Árbol en el patio cuando llueve  "]){
    expect(await cambiar(clave)).toMatchObject({ok:true});
    expect(auth.updateUser).toHaveBeenLastCalledWith({password:clave});
  }
  auth.updateUser.mockResolvedValueOnce({error:{code:"reauthentication_needed"}});
  expect(await cambiar("Nubes de otoño!")).toMatchObject({ok:false,mensaje:expect.stringContaining("volver a entrar")});
});

it("mantiene el alta por enlace y el ingreso anterior sin aplicar la regla nueva al login",async()=>{
  const form=new FormData();
  form.set("email","taller@example.test");
  form.set("contrasena","anterior");
  await expect(ingresarConContrasena(null,form)).rejects.toThrow("/");
  expect(auth.signInWithPassword).toHaveBeenCalledExactlyOnceWith({email:"taller@example.test",password:"anterior"});
  expect(await enviarEnlace({estado:"inicial"},form)).toMatchObject({estado:"enviado"});
  expect(auth.signInWithOtp).toHaveBeenCalledExactlyOnceWith({email:"taller@example.test",options:{
    shouldCreateUser:true,emailRedirectTo:"https://capora.example/auth/callback",
  }});
});
