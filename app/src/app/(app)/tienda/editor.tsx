"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ChartNoAxesCombined, Inbox, Package, Store } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  campo,
  ceja,
  panel,
  fila,
  titulo,
  rotulo,
  nota,
  marcar,
  Foto,
  Compartir,
  Cargar,
  Quitar,
  prepararFoto,
} from "@/components/tienda/comun";
import { estados, slugPara, importe, imagen, type Ficha, type PanelTienda, type Consulta } from "@/lib/tienda";
import { leerNumero, numParaCampo, aCentavos } from "@/lib/numeros";
import { guardarTienda, subirFoto } from "./acciones";

type Producto = {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number | null;
  costo: number;
  material: string;
  incompleto: boolean;
};
type Props = {
  pagina?: number;
  inicial?: string;
  panelDatos: PanelTienda;
  nombre: string;
  pro: boolean;
  propietario: boolean;
  productos: Producto[];
  colores: { nombre: string; hex: string | null }[];
};
const secciones = [
  ["Productos", Package],
  ["Consultas", Inbox],
  ["Estadísticas", ChartNoAxesCombined],
  ["Mi tienda", Store],
] as const;
const pesos = (c?: number | null) => (c ? numParaCampo(c / 100) : "");
const valor = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
const numero = (d: FormData, k: string) => (valor(d, k) === "" ? null : (leerNumero(d.get(k)) ?? NaN));
function dinero(d: FormData, k: string) {
  const n = numero(d, k);
  return n === null ? null : aCentavos(n);
}
const opciones = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
const dos = "grid gap-4 sm:grid-cols-2";
function Datos({ campos }: { campos: [string, string, string?, number?][] }) {
  return campos.map(([name, t, v, max]) => (
    <label className={rotulo} key={name}>
      {t}
      <input className={campo} name={name} defaultValue={v} maxLength={max ?? 100} />
    </label>
  ));
}

export function Editor({ pagina, inicial, panelDatos: s, nombre, pro, propietario, productos, colores }: Props) {
  const router = useRouter();
  const p = s.perfil;
  const [tab, cambiar] = useState(p ? (pagina === undefined ? 0 : 1) : 3);
  const [elegido, elegir] = useState<Producto | null>(
    propietario ? (productos.find((x) => x.id === inicial) ?? null) : null,
  );
  const [mensaje, avisar] = useState("");
  const [ocupado, iniciar] = useTransition();
  const [subiendo, subir] = useState(false);
  const [logo, setLogo] = useState(p?.logo ?? null);
  const [portada, setPortada] = useState(p?.portada ?? null);
  const url = "/t/" + p?.slug;
  const pendientes = s.pendientes;
  const bloqueado = ocupado || subiendo;
  function ir(i: number) {
    cambiar(i);
    elegir(null);
    avisar("");
  }
  function guardar(d: object, destino = tab) {
    avisar("");
    iniciar(async () => {
      try {
        const res = await guardarTienda(d);
        if (res.error) {
          avisar(res.error);
          window.scrollTo(0, 0);
          return;
        }
        ir(destino);
        window.scrollTo(0, 0);
        avisar("Cambios guardados.");
      } catch {
        avisar("No pudimos guardar. Revisá tu conexión.");
      }
    });
  }
  async function cargar(files: File[], limite: number, actualizar: (ids: string[]) => void) {
    if (files.length > limite) {
      avisar("Podés sumar hasta " + limite + " fotos más.");
      return;
    }
    subir(true);
    avisar("");
    try {
      const fotos = [];
      for (const file of files) {
        const r = await subirFoto(await prepararFoto(file));
        if (!r.valor) throw Error(r.error);
        fotos.push(r.valor);
      }
      actualizar(fotos);
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No pudimos cargar la foto.");
    } finally {
      subir(false);
    }
  }
  function marca(texto: string, id: string | null, set: (id: string | null) => void) {
    return (
      <div className={fila}>
        {id && (
          <>
            <Foto id={id} alt={texto} clase="size-16 rounded-2xl" />
            <Quitar accion={() => set(null)} />
          </>
        )}
        <Cargar texto={texto} bloqueado={bloqueado} alSubir={(files) => cargar(files, 1, (ids) => set(ids[0]))} />
      </div>
    );
  }
  return (
    <div className="grid min-w-0 gap-5 [overflow-wrap:anywhere]">
      {p && (
        <div className="glass flex flex-wrap items-center justify-between gap-5 rounded-[26px] p-5 sm:px-7">
          <div className={fila}>
            <Foto id={p.logo} alt="" clase="size-14 rounded-2xl" />
            <div className="min-w-0">
              <p className={ceja}>
                {p.activa ? "En línea" : "En pausa"} · {pro ? "Pro" : "Maker"}
              </p>
              <h2 className={titulo}>{p.nombre}</h2>
              <p className={nota}>{url}</p>
            </div>
          </div>
          {p.activa && (
            <div className={fila}>
              <Compartir ruta={url} />
              <Link className={buttonVariants({ variant: "primary" })} target="_blank" href={url}>
                Ver tienda <ArrowUpRight size={16} />
              </Link>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {secciones.map(([texto, Icono], i) => (
          <Button
            key={texto}
            type="button"
            size="sm"
            disabled={bloqueado || (!p && i !== 3)}
            variant={tab === i ? "primary" : "secondary"}
            onClick={() => {
              ir(i);
              setLogo(p?.logo ?? null);
              setPortada(p?.portada ?? null);
            }}
          >
            <Icono size={16} />
            {texto}
            {i === 1 && pendientes > 0 ? " (" + pendientes + ")" : ""}
          </Button>
        ))}
      </div>
      {(mensaje || subiendo) && (
        <div
          role="status"
          className="glass-strong sticky top-20 z-10 rounded-2xl px-5 py-3 text-sm font-medium lg:top-3"
        >
          {subiendo ? "Optimizando fotos…" : mensaje}
        </div>
      )}
      {tab === 3 && (
        <form
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            guardar(
              {
                accion: "perfil",
                valor: {
                  slug: valor(d, "slug"),
                  activa: d.has("activa"),
                  logo,
                  portada,
                  nombre: valor(d, "nombre"),
                  telefono: valor(d, "telefono").replace(/\D/g, ""),
                  bio: valor(d, "bio"),
                  ubicacion: valor(d, "ubicacion"),
                  entrega: valor(d, "entrega"),
                  instagram: valor(d, "instagram").replace(/^@/, ""),
                  web: valor(d, "web"),
                  color: pro ? valor(d, "color") : null,
                  sinMarca: d.has("sinMarca"),
                },
              },
              0,
            );
          }}
        >
          <fieldset disabled={!propietario || bloqueado} className="grid min-w-0 gap-5">
            <h2 className={titulo}>{p ? "Identidad y contacto" : "Creá tu tienda"}</h2>
            <p className={nota}>
              {propietario
                ? "Estos datos serán públicos. Usá el contacto comercial del taller."
                : "Solo el dueño puede configurar la tienda."}
            </p>
            <div className={dos}>
              <label className={rotulo}>
                Nombre del taller
                <input
                  name="nombre"
                  defaultValue={p?.nombre ?? nombre}
                  required
                  minLength={2}
                  maxLength={80}
                  className={campo}
                />
              </label>
              <label className={rotulo}>
                Enlace público · /t/
                <input
                  name="slug"
                  required
                  minLength={3}
                  maxLength={48}
                  className={campo}
                  defaultValue={p?.slug ?? slugPara(nombre)}
                  onBlur={(e) => (e.target.value = slugPara(e.target.value))}
                  placeholder="tu-taller"
                />
                Si lo cambiás, el enlace y el QR anteriores dejarán de funcionar.
              </label>
            </div>
            <label className={rotulo}>
              Presentación
              <textarea className={campo} rows={3} name="bio" defaultValue={p?.bio} maxLength={350} />
            </label>
            <div className={dos}>
              <label className={rotulo}>
                WhatsApp con código de país
                <input
                  className={campo}
                  name="telefono"
                  type="tel"
                  required
                  placeholder="54 9 11 1234 5678"
                  defaultValue={p?.telefono}
                />
              </label>
              <Datos
                campos={[
                  ["ubicacion", "Localidad", p?.ubicacion, 90],
                  ["instagram", "Instagram · @usuario", p?.instagram, 31],
                  ["web", "Otro enlace · https://…", p?.web, 250],
                ]}
              />
            </div>
            <Datos campos={[["entrega", "Formas de entrega", p?.entrega, 160]]} />
            <div className={fila}>
              {marca("Logo", logo, setLogo)}
              {pro ? (
                <>
                  {marca("Portada", portada, setPortada)}
                  <label className={marcar}>
                    Acento
                    <input type="color" name="color" defaultValue={p?.color ?? "#a78bfa"} className="size-9" />
                  </label>
                  <label className={marcar}>
                    <input type="checkbox" name="sinMarca" defaultChecked={p?.sinMarca} /> Ocultar marca de Capora
                  </label>
                </>
              ) : (
                <Link className={nota + " underline"} href="/plan">
                  Portada, color y marca propia con Pro
                </Link>
              )}
            </div>
            <div className={fila + " justify-between border-t border-line pt-5"}>
              <label className={marcar}>
                <input type="checkbox" name="activa" defaultChecked={p?.activa ?? false} /> Publicar tienda
              </label>
              <Button variant="primary">Guardar tienda</Button>
            </div>
          </fieldset>
        </form>
      )}
      {tab === 0 &&
        p &&
        (elegido ? (
          <EditarFicha
            producto={elegido}
            f={s.fichas.find((f) => f.id === elegido.id)}
            {...{ pro, colores, guardar, cargar, bloqueado }}
            cancelar={() => elegir(null)}
          />
        ) : (
          <section className={panel}>
            <div className={fila + " justify-between"}>
              <h2 className={titulo}>
                {s.visibles.length}
                {!pro ? " de 5" : ""} publicados
              </h2>
              <Link href="/catalogo/nuevo" className={buttonVariants({ size: "sm" })}>
                Nuevo producto
              </Link>
            </div>
            <p className={nota + " mt-2 mb-4"}>
              Elegí qué mostrar. Las recetas, los costos y los márgenes quedan en el taller.
            </p>
            {!productos.length && <p>Creá tu primer producto en Catálogo para publicarlo acá.</p>}
            {productos.map((prod) => {
              const f = s.fichas.find((x) => x.id === prod.id),
                visible = s.visibles.includes(prod.id);
              return (
                <article key={prod.id} className={fila + " justify-between border-t border-line py-5"}>
                  <div className="flex min-w-0 items-center gap-4">
                    <Foto id={f?.fotos[0]} alt="" clase="size-[72px] shrink-0 rounded-2xl" />
                    <div>
                      <p className={ceja}>
                        {visible
                          ? "Publicado"
                          : f?.publicada
                            ? "En pausa · límite Maker"
                            : f
                              ? "Borrador"
                              : "Sin publicar"}
                      </p>
                      <h3 className="font-semibold">{f?.nombre ?? prod.nombre}</h3>
                      <p className={nota}>{f ? (f.precio ? importe(f.precio) : "A cotizar") : prod.material}</p>
                      {f && (prod.costo > f.costo || prod.incompleto || (f.precio && f.precio <= prod.costo)) && (
                        <p className="text-sm text-justo-fg">
                          {prod.incompleto
                            ? "Faltan costos"
                            : prod.costo > f.costo
                              ? "Subió el costo"
                              : "Revisá el margen"}{" "}
                          · {importe(prod.costo)} por pieza
                        </p>
                      )}
                    </div>
                  </div>
                  <div className={fila}>
                    {visible && p.activa && <Compartir ruta={url + "/" + prod.id} />}
                    {propietario && (
                      <Button
                        size="sm"
                        onClick={() => {
                          elegir(prod);
                          avisar("");
                          window.scrollTo(0, 0);
                        }}
                      >
                        {f ? "Editar ficha" : "Preparar ficha"}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        ))}
      {tab === 1 && (
        <div className="grid gap-4">
          <div className={fila + " justify-between"}>
            <span className={nota}>
              {pendientes} pendientes · {s.total} en total
            </span>
            <div className={fila}>
              {!!pagina && (
                <Link className="text-sm font-semibold" href={"/tienda?pagina=" + (pagina - 1)}>
                  ← Anteriores
                </Link>
              )}
              {s.total > ((pagina ?? 0) + 1) * 30 && (
                <Link className="text-sm font-semibold" href={"/tienda?pagina=" + ((pagina ?? 0) + 1)}>
                  Siguientes →
                </Link>
              )}
              <button
                type="button"
                className="text-sm font-semibold text-brand-text"
                onClick={() => pagina ? router.push("/tienda?pagina=0") : router.refresh()}
              >
                Actualizar
              </button>
            </div>
          </div>
          {!s.consultas.length && (
            <p className={panel}>Acá vas a recibir las consultas y los trabajos a medida.</p>
          )}
          {s.consultas.map((c) => (
            <Bandeja key={c.id} {...{ c, guardar, bloqueado, pro }} />
          ))}
        </div>
      )}
      {tab === 2 && (
        <section className={panel}>
          <h2 className={titulo}>Actividad de la tienda</h2>
          <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Visitas", s.metricas.visita],
              ["Clics en WhatsApp", s.metricas.whatsapp],
              ["Consultas", s.total],
              ["Pedidos", s.pedidos],
            ].map(([k, n]) => (
              <div key={k} className="rounded-2xl bg-surface-sunken p-4">
                <p className={nota}>{k}</p>
                <strong className="text-3xl tracking-tight">{n ?? 0}</strong>
              </div>
            ))}
          </div>
          {pro ? (
            <>
              <h3 className="mb-4 font-semibold">Piezas más vistas</h3>
              {s.fichas
                .toSorted((a, b) => (s.metricas[b.id] ?? 0) - (s.metricas[a.id] ?? 0))
                .map((f) => (
                  <div key={f.id} className="mb-4">
                    <div className={fila + " justify-between text-sm"}>
                      {f.nombre}
                      <b>{s.metricas[f.id] ?? 0}</b>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-surface-sunken">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{
                          width:
                            (100 * (s.metricas[f.id] ?? 0)) /
                              Math.max(1, ...s.fichas.map((x) => s.metricas[x.id] ?? 0)) +
                            "%",
                        }}
                      />
                    </div>
                  </div>
                ))}
            </>
          ) : (
            <Link href="/plan">Descubrí tus productos más vistos con Pro →</Link>
          )}
          <p className={nota}>
            Acumulado desde la publicación. Las visitas cuentan aperturas, incluidas las tuyas.
          </p>
        </section>
      )}
    </div>
  );
}

type Guardar = (datos: object) => void;
function EditarFicha({
  producto: p,
  f,
  pro,
  colores,
  guardar,
  cargar,
  cancelar,
  bloqueado,
}: {
  producto: Producto;
  f?: Ficha;
  pro: boolean;
  colores: Props["colores"];
  guardar: Guardar;
  cancelar: () => void;
  bloqueado: boolean;
  cargar: (files: File[], limite: number, set: (ids: string[]) => void) => void;
}) {
  const [fotos, set] = useState(f?.fotos ?? []);
  const [lista, seleccionar] = useState(f?.colores.join(", ") ?? "");
  const limite = pro ? 8 : 2;
  return (
    <form
      className={panel}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        guardar({
          accion: "ficha",
          valor: {
            id: p.id,
            fotos,
            nombre: valor(d, "nombre"),
            descripcion: valor(d, "descripcion"),
            categoria: valor(d, "categoria"),
            material: valor(d, "material"),
            medidas: valor(d, "medidas"),
            plazo: valor(d, "plazo"),
            personalizacion: valor(d, "personalizacion"),
            destacado: d.has("destacado"),
            estado: valor(d, "estado"),
            precio: dinero(d, "precio"),
            promo: dinero(d, "promo"),
            vence: valor(d, "vence"),
            desde: numero(d, "desde"),
            descuento: numero(d, "descuento"),
            colores: opciones(lista),
            tamanos: opciones(valor(d, "tamanos")),
            publicada: d.has("publicada"),
          },
        });
      }}
    >
      <fieldset className="grid min-w-0 gap-5" disabled={bloqueado}>
        <div>
          <p className={ceja}>Ficha comercial</p>
          <h2 className={titulo}>{p.nombre}</h2>
        </div>
        <div className={fila}>
          {fotos.map((id, i) => (
            <div key={id}>
              <Foto id={id} alt={"Foto " + (i + 1)} clase="size-28 rounded-2xl" />
              <div className="flex items-center justify-between">
                <button
                  className="text-xs"
                  type="button"
                  onClick={() => set([id, ...fotos.filter((x) => x !== id)])}
                >
                  {i ? "Usar portada" : "Portada"}
                </button>
                <Quitar accion={() => set(fotos.filter((x) => x !== id))} />
              </div>
            </div>
          ))}
          {fotos.length < limite && (
            <Cargar
              multiple
              texto={"Subir fotos · " + fotos.length + "/" + limite}
              alSubir={(files) => cargar(files, limite - fotos.length, (ids) => set([...fotos, ...ids]))}
            />
          )}
        </div>
        <div className={dos}>
          <Datos
            campos={[
              ["nombre", "Título", f?.nombre ?? p.nombre, 90],
              ["categoria", "Categoría", f?.categoria, 50],
            ]}
          />
        </div>
        <label className={rotulo}>
          Descripción visible
          <textarea
            name="descripcion"
            className={campo}
            rows={4}
            defaultValue={f?.descripcion ?? p.descripcion}
            maxLength={1400}
          />
        </label>
        <div className={dos}>
          <Datos
            campos={[
              ["material", "Material", f?.material ?? p.material],
              ["medidas", "Medidas", f?.medidas],
              ["plazo", "Tiempo de fabricación", f?.plazo, 80],
            ]}
          />
          <label className={rotulo}>
            Disponibilidad
            <select className={campo} name="estado" defaultValue={f?.estado ?? "pedido"}>
              {Object.entries(estados).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <Datos
            campos={[
              ["tamanos", "Tamaños separados por coma", f?.tamanos.join(", "), 800],
              ["personalizacion", "Qué se puede personalizar", f?.personalizacion, 160],
            ]}
          />
        </div>
        <label className={rotulo}>
          Colores separados por coma
          <input
            className={campo}
            value={lista}
            onChange={(e) => seleccionar(e.target.value)}
            placeholder="Lavanda, Negro, Marfil"
          />
        </label>
        {!!colores.length && (
          <div className={fila}>
            <span className={nota}>Desde tus filamentos</span>
            {colores.map(({ nombre, hex }, i) => (
              <button
                key={i}
                type="button"
                className="flex items-center gap-2 rounded-full bg-surface-sunken px-3 py-2 text-xs"
                onClick={() => seleccionar(opciones(lista + "," + nombre).join(", "))}
              >
                <span
                  className="size-3 rounded-full border border-line-strong"
                  style={{ background: hex ?? "transparent" }}
                />
                {nombre}
              </button>
            ))}
          </div>
        )}
        <div className="grid gap-4 rounded-2xl border border-line p-4">
          <p className={nota}>
            Costo interno por pieza · {importe(p.costo)}
            {p.incompleto ? " · Faltan precios" : ""}. Dejá el precio vacío para recibir solicitudes de
            presupuesto.
          </p>
          <div className={dos}>
            <Datos campos={[["precio", "Precio por unidad ($)", pesos(f ? f.precio : p.precio)]]} />
            {pro ? (
              <>
                <Datos campos={[["promo", "Precio promocional ($)", pesos(f?.promo)]]} />
                <label className={rotulo}>
                  Fin de la promoción (opcional)
                  <input className={campo} type="date" name="vence" defaultValue={f?.vence} />
                </label>
                <div className={dos}>
                  <Datos
                    campos={[
                      ["desde", "Desde (u.)", String(f?.desde ?? "")],
                      ["descuento", "Descuento (%)", String(f?.descuento ?? "")],
                    ]}
                  />
                </div>
              </>
            ) : (
              <Link className={nota} href="/plan">
                Activá promociones y descuentos por cantidad con Pro →
              </Link>
            )}
          </div>
          {pro && (
            <p className={nota}>
              El descuento por cantidad se suma a la promoción vigente. Cada variante se calcula por separado.
            </p>
          )}
        </div>
        <div className={fila}>
          <label className={marcar}>
            <input type="checkbox" name="destacado" defaultChecked={f?.destacado} /> Destacar
          </label>
          <label className={marcar}>
            <input type="checkbox" name="publicada" defaultChecked={f?.publicada ?? false} /> Publicar en la tienda
          </label>
          <Button type="button" onClick={cancelar} className="sm:ml-auto">
            Cancelar
          </Button>
          <Button variant="primary">Guardar ficha</Button>
        </div>
      </fieldset>
    </form>
  );
}

function Bandeja({
  c,
  guardar,
  bloqueado,
  pro,
}: {
  c: Consulta;
  guardar: Guardar;
  bloqueado: boolean;
  pro: boolean;
}) {
  return (
    <article className={panel + " grid gap-4"}>
      <div className={fila + " justify-between"}>
        <div>
          <p className={ceja}>
            {c.pedido ? "Confirmada" : c.cerrada ? "Archivada" : "Consulta"} ·{" "}
            {new Date(c.creada).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}
          </p>
          <h3 className={titulo}>{c.nombre}</h3>
        </div>
        <a
          className={buttonVariants({ size: "sm" })}
          href={"https://wa.me/" + c.telefono}
          rel="noreferrer"
          target="_blank"
        >
          WhatsApp · +{c.telefono}
        </a>
      </div>
      <p className="whitespace-pre-line">{c.mensaje}</p>
      {c.referencia && (
        <a target="_blank" rel="noreferrer" href={imagen(c.referencia)}>
          <Foto id={c.referencia} alt="Abrir referencia" clase="size-36 rounded-2xl" />
        </a>
      )}
      {c.items.map((x, i) => (
        <p key={i} className={nota}>
          {x.cantidad} × {x.nombre} · {x.precio ? importe(x.precio * x.cantidad) : "A cotizar"}
        </p>
      ))}
      {c.pedido ? (
        <Link className="font-medium text-brand-text" href={"/pedidos/" + c.pedido}>
          Ver pedido →
        </Link>
      ) : (
        <div className="grid gap-3">
          {!c.cerrada &&
            (pro ? (
              <details>
                <summary className="cursor-pointer font-semibold text-brand-text">Convertir en pedido</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    guardar({
                      accion: "convertir",
                      id: c.id,
                      precios: c.items.map((x, i) => x.precio ?? dinero(d, "precio" + i)),
                      entrega: valor(d, "entrega") || null,
                      costo: dinero(d, "costo") ?? 0,
                    });
                  }}
                >
                  <fieldset className="mt-4 grid gap-3" disabled={bloqueado}>
                    {c.items.map(
                      (x, i) =>
                        !x.precio && (
                          <label key={i} className={rotulo}>
                            Precio acordado por unidad · {x.nombre}
                            <input required name={"precio" + i} className={campo} />
                          </label>
                        ),
                    )}
                    {!c.items[0].id && (
                      <label className={rotulo}>
                        Costo estimado por unidad ($)
                        <input required name="costo" className={campo} />
                      </label>
                    )}
                    <label className={rotulo}>
                      Fecha de entrega
                      <input type="date" name="entrega" className={campo} />
                    </label>
                    <p className={nota}>
                      Se creará un cliente y un presupuesto aceptado, sin registrar un cobro. Las reservas usan la
                      receta del catálogo. Revisá que coincida con las variantes elegidas.
                    </p>
                    <label className={marcar}>
                      <input type="checkbox" required /> El cliente confirmó el pedido y revisé los materiales.
                    </label>
                    <Button variant="primary" className="w-fit">
                      Confirmar pedido
                    </Button>
                  </fieldset>
                </form>
              </details>
            ) : (
              <Link href="/plan" className={nota}>
                Convertir en pedido con Pro →
              </Link>
            ))}
          <button
            disabled={bloqueado}
            className="w-fit text-sm underline"
            onClick={() => guardar({ accion: "cerrar", id: c.id, cerrada: !c.cerrada })}
          >
            {c.cerrada ? "Reabrir" : "Archivar consulta"}
          </button>
        </div>
      )}
    </article>
  );
}
