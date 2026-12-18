"use client";
import Link from "next/link";
import { useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ShoppingBag,
  Plus,
  Minus,
  Search,
  MapPin,
  MessageCircle,
  Truck,
  Check,
  Layers,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SelectorModo } from "@/components/app/selector-modo";
import { Isotipo } from "@/components/app/isotipo";
import {
  campo,
  ceja,
  panel,
  fila,
  titulo,
  rotulo,
  nota,
  Foto,
  Compartir,
  Cargar,
  Quitar,
  prepararFoto,
} from "@/components/tienda/comun";
import {
  estados,
  normalizar,
  importe,
  unitario,
  resumen,
  seleccion,
  type Publicada,
  type Tienda,
  type Seleccion,
} from "@/lib/tienda";
import { enviar, registrar } from "../../acciones";

const ruta = (t: Tienda) => "/t/" + t.slug;
type Modal = { tipo: "carrito" | "consulta" | "medida" | "listo"; items?: Seleccion[] };
type Abrir = (m: Modal) => void;

function WhatsApp({ t, mensaje }: { t: Tienda; mensaje: string }) {
  return (
    <a
      className={buttonVariants()}
      href={"https://wa.me/" + t.telefono + "?text=" + encodeURIComponent(mensaje)}
      target="_blank"
      rel="noreferrer"
      onClick={() => void registrar(t.slug, "whatsapp")}
    >
      <MessageCircle size={17} /> WhatsApp <ArrowUpRight size={15} />
    </a>
  );
}

function Precios({ p, n = 1 }: { p: Publicada; n?: number }) {
  const precio = unitario(p, n);
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      {p.estado === "agotado" ? (
        <span className={nota}>Agotado</span>
      ) : precio ? (
        <>
          <strong className="text-xl font-semibold tracking-tight">{importe(precio * n)}</strong>
          {p.precio && precio < p.precio && <del className={nota}>{importe(p.precio * n)}</del>}
        </>
      ) : (
        <span className="text-sm font-semibold text-brand-text">Solicitar presupuesto</span>
      )}
    </div>
  );
}

function Tarjetas({ t, lista }: { t: Tienda; lista: Publicada[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
      {lista.map((p, i) => (
        <Link key={p.id} href={ruta(t) + "/" + p.id} prefetch={false} className="group min-w-0">
          <div className="relative">
            <Foto
              id={p.fotos[0]}
              alt={p.nombre}
              prioridad={i < 4}
              clase="aspect-[5/6] rounded-[22px] sm:rounded-[28px]"
            />
            {(p.destacado || p.promo || p.estado === "agotado") && (
              <span className="glass-strong absolute top-3 left-3 rounded-full px-3 py-1.5 text-xs font-semibold">
                {p.estado === "agotado" ? "Agotado" : p.promo ? "En oferta" : "Destacado"}
              </span>
            )}
          </div>
          <div className="grid gap-1 px-1 pt-3">
            <p className="text-xs text-ink-muted">{p.categoria || p.material}</p>
            <h3 className="text-lg leading-tight font-medium tracking-tight">{p.nombre}</h3>
            <Precios p={p} />
            {p.estado !== "agotado" && <p className="text-xs text-ink-muted">{estados[p.estado]}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}

function Inicio({ t, abrir }: { t: Tienda; abrir: Abrir }) {
  const [q, buscar] = useState(""),
    [cat, filtrar] = useState("");
  const categorias = [...new Set(t.productos.map((p) => p.categoria).filter(Boolean))];
  const productos = t.productos.toSorted((a, b) => Number(b.destacado) - Number(a.destacado));
  const lista = productos.filter(
    (p) =>
      (!cat || p.categoria === cat) &&
      normalizar([p.nombre, p.descripcion, p.material, p.categoria, ...p.colores].join(" ")).includes(
        normalizar(q.trim()),
      ),
  );
  const hero = t.portada ?? productos.find((x) => x.fotos.length)?.fotos[0];
  return (
    <>
      <section className="relative isolate grid overflow-hidden rounded-[30px] border border-line bg-surface sm:rounded-[38px] md:grid-cols-[1.12fr_1fr]">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(ellipse at 25% 0%,color-mix(in srgb,var(--acento) 20%,transparent),transparent 70%)",
          }}
        />
        <div className="grid content-center justify-items-start gap-4 p-5 sm:gap-5 sm:p-10 lg:p-12">
          {t.ubicacion && (
            <span className={ceja + " flex items-center gap-2"}>
              <MapPin size={14} />
              {t.ubicacion}
            </span>
          )}
          <h1 className="text-[clamp(2.5rem,5vw,4.8rem)] leading-[.97] font-semibold tracking-[-.067em] text-balance">
            {t.nombre}
          </h1>
          {t.bio && <p className="max-w-md text-base leading-relaxed text-pretty text-ink-muted">{t.bio}</p>}
          <div className={fila + " max-sm:gap-2 max-sm:[&>*]:px-3 max-sm:[&>*]:text-[13px]"}>
            <Button variant="primary" onClick={() => abrir({ tipo: "medida" })}>
              Pedir a medida <ArrowUpRight size={16} />
            </Button>
            <WhatsApp t={t} mensaje={"¡Hola! Vi el catálogo de " + t.nombre + " y quería hacer una consulta."} />
          </div>
          {t.entrega && (
            <p className={nota + " flex items-center gap-2"}>
              <Truck className="shrink-0" size={16} />
              {t.entrega}
            </p>
          )}
        </div>
        {hero ? (
          <Foto id={hero} alt="" prioridad clase="aspect-[1.62/1] md:aspect-auto md:min-h-96" />
        ) : (
          <div className="hidden place-content-center md:grid">
            <Layers size={190} strokeWidth={1} style={{ color: "var(--acento)" }} />
          </div>
        )}
      </section>
      <section className="my-9 grid gap-5 sm:my-12">
        <div className={fila + " justify-between"}>
          <h2 className="text-3xl font-semibold tracking-[-.05em]">
            Catálogo <span className="ml-1 align-top text-sm font-medium text-ink-muted">{lista.length}</span>
          </h2>
          <label className="flex w-full items-center gap-2 rounded-full border border-line-strong bg-surface px-4 py-2.5 sm:w-80">
            <Search size={17} className="text-ink-muted" />
            <input
              className="min-w-0 flex-1 text-sm"
              type="search"
              placeholder="Buscar piezas o colores"
              aria-label="Buscar"
              value={q}
              onChange={(e) => buscar(e.target.value)}
            />
          </label>
        </div>
        {!!categorias.length && (
          <div className="flex flex-wrap gap-2">
            {["", ...categorias].map((x) => (
              <Button
                size="sm"
                aria-pressed={cat === x}
                key={x}
                variant={cat === x ? "primary" : "secondary"}
                onClick={() => filtrar(x)}
              >
                {x || "Todos"}
              </Button>
            ))}
          </div>
        )}
        {lista.length ? (
          <Tarjetas t={t} lista={lista} />
        ) : (
          <div className={panel}>
            <p>
              {productos.length
                ? "No hay piezas que coincidan con tu búsqueda."
                : "El taller está preparando sus primeras piezas."}
            </p>
            <Button className="mt-4" onClick={() => abrir({ tipo: "medida" })}>
              Contanos qué buscás
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function Cantidad({ n, cambiar }: { n: number; cambiar: (n: number) => void }) {
  return (
    <div className="inline-flex w-fit items-center rounded-full border border-line-strong p-1">
      <button type="button" disabled={n <= 1} aria-label="Restar" className="p-2" onClick={() => cambiar(n - 1)}>
        <Minus size={16} />
      </button>
      <input
        type="number"
        min={1}
        max={999}
        aria-label="Cantidad"
        className="w-12 text-center text-sm font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        value={n}
        onFocus={(e) => e.target.select()}
        onChange={(e) => cambiar(Math.max(1, Math.min(999, Math.floor(Number(e.target.value)))))}
      />
      <button type="button" disabled={n >= 999} aria-label="Sumar" className="p-2" onClick={() => cambiar(n + 1)}>
        <Plus size={16} />
      </button>
    </div>
  );
}
function Detalle({
  t,
  p,
  abrir,
  agregar,
}: {
  t: Tienda;
  p: Publicada;
  abrir: Abrir;
  agregar: (item: Seleccion) => void;
}) {
  const [foto, mostrar] = useState(0);
  const [n, cambiar] = useState(1),
    [detalle, personalizar] = useState("");
  const [colores, color] = useState(p.colores[0] ?? ""),
    [tamanos, tamano] = useState(p.tamanos[0] ?? "");
  const item = { id: p.id, cantidad: n, detalle, colores, tamanos, precio: unitario(p, n) };
  const relacionados = t.productos
    .filter((x) => x.id !== p.id)
    .toSorted((a, b) => Number(b.categoria === p.categoria) - Number(a.categoria === p.categoria))
    .slice(0, 4);
  function elegir(opciones: string[], label: string, actual: string, set: (x: string) => void) {
    return (
      !!opciones.length && (
        <div>
          <p className={nota + " mb-2"}>{label}</p>
          <div className={fila}>
            {opciones.map((x) => (
              <Button
                key={x}
                size="sm"
                aria-pressed={x === actual}
                variant={x === actual ? "primary" : "secondary"}
                onClick={() => set(x)}
              >
                {x}
              </Button>
            ))}
          </div>
        </div>
      )
    );
  }
  return (
    <>
      <Link href={ruta(t)} className={fila + " mb-5 w-fit text-sm font-medium"}>
        <ArrowLeft size={16} /> Volver al catálogo
      </Link>
      <div className="grid items-start gap-7 md:grid-cols-2 lg:gap-14">
        <div>
          <Foto id={p.fotos[foto]} alt={p.nombre} prioridad clase="aspect-square rounded-[30px]" />
          {p.fotos.length > 1 && (
            <div className={fila + " mt-4"}>
              {p.fotos.map((id, i) => (
                <button
                  key={id}
                  className={i === foto ? "rounded-2xl ring-2 ring-brand ring-offset-2 ring-offset-bg" : ""}
                  onClick={() => mostrar(i)}
                >
                  <Foto id={id} alt={"Ver foto " + (i + 1)} clase="size-16 rounded-2xl" />
                </button>
              ))}
            </div>
          )}
        </div>
        <section className="grid min-w-0 gap-5 md:py-3">
          <div>
            <p className={ceja}>{[p.categoria, estados[p.estado]].filter(Boolean).join(" · ")}</p>
            <h1 className="my-3 text-4xl leading-[1.02] font-semibold tracking-[-.055em] lg:text-6xl">
              {p.nombre}
            </h1>
            <p className="whitespace-pre-line text-ink-muted">{p.descripcion}</p>
          </div>
          <div className="grid gap-2">
            {[
              ["Material", p.material],
              ["Medidas", p.medidas],
              ["Fabricación", p.plazo],
            ].map(
              ([label, v]) =>
                v && (
                  <p key={label} className="flex justify-between gap-4 border-b border-line pb-2 text-sm">
                    <span className="text-ink-muted">{label}</span>
                    {v}
                  </p>
                ),
            )}
          </div>
          {p.estado !== "agotado" ? (
            <>
              {elegir(p.colores, "Color", colores, color)}
              {elegir(p.tamanos, "Tamaño", tamanos, tamano)}
              {p.personalizacion && (
                <label className={rotulo}>
                  {p.personalizacion}
                  <input
                    className={campo}
                    maxLength={80}
                    value={detalle}
                    onChange={(e) => personalizar(e.target.value)}
                  />
                </label>
              )}
              {p.desde && (
                <p className={ceja}>
                  {p.descuento}% menos desde {p.desde} unidades iguales
                </p>
              )}
              <div className={fila + " justify-between"}>
                <Cantidad n={n} cambiar={cambiar} />
                <Precios p={p} n={n} />
              </div>
              <div className={fila}>
                {t.pro && (
                  <Button variant="primary" onClick={() => agregar(item)}>
                    <ShoppingBag size={17} /> Agregar al carrito
                  </Button>
                )}
                <Button
                  variant={t.pro ? "secondary" : "primary"}
                  onClick={() => abrir({ tipo: "consulta", items: [item] })}
                >
                  {p.precio ? "Consultar al taller" : "Solicitar presupuesto"}
                </Button>
                <WhatsApp t={t} mensaje={resumen(t.productos, [item]).mensaje} />
              </div>
            </>
          ) : (
            <p className={nota}>Esta pieza está agotada.</p>
          )}
          <Compartir ruta={ruta(t) + "/" + p.id} />
        </section>
      </div>
      {!!relacionados.length && (
        <div className="my-12">
          <h2 className={titulo + " mb-5"}>Más del taller</h2>
          <Tarjetas t={t} lista={relacionados} />
        </div>
      )}
    </>
  );
}

function Ventana({ cerrar, children }: { cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={cerrar}
      aria-labelledby="modal-titulo"
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(92vw,530px)] overscroll-contain rounded-[30px] border border-line bg-surface p-5 text-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:p-8"
    >
      <div className="float-right ml-4">
        <Quitar accion={cerrar} />
      </div>
      {children}
    </dialog>
  );
}

function Formulario({ t, items, exito }: { t: Tienda; items: Seleccion[]; exito: () => void }) {
  const [foto, elegir] = useState<File | null>(null);
  const [error, avisar] = useState("");
  const [ocupado, ocupar] = useState(false);
  return (
    <form
      className="mt-5 grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        ocupar(true);
        avisar("");
        try {
          const mensaje = await enviar(
            t.slug,
            {
              nombre: d.get("nombre"),
              telefono: String(d.get("telefono")).replace(/\D/g, ""),
              cantidad: Number(d.get("cantidad") ?? 1),
              mensaje: d.get("mensaje"),
              items,
              sitio: d.get("sitio"),
            },
            foto ? await prepararFoto(foto) : new FormData(),
          );
          if (mensaje) avisar(mensaje);
          else exito();
        } catch {
          avisar("Revisá la conexión y el tamaño de la imagen. No pudimos confirmar el envío.");
        } finally {
          ocupar(false);
        }
      }}
    >
      {!!items.length && (
        <div className="rounded-2xl bg-surface-sunken p-4 text-sm whitespace-pre-line">
          {resumen(t.productos, items).mensaje}
        </div>
      )}
      <input name="sitio" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />
      <label className={rotulo}>
        Tu nombre
        <input className={campo} name="nombre" autoComplete="name" required minLength={2} maxLength={100} />
      </label>
      <label className={rotulo}>
        WhatsApp con código de país
        <input
          type="tel"
          name="telefono"
          className={campo}
          required
          placeholder="54 9 11 1234 5678"
          autoComplete="tel"
        />
      </label>
      {!items.length && (
        <label className={rotulo}>
          Cantidad
          <input name="cantidad" className={campo} type="number" defaultValue={1} required min={1} max={999} />
        </label>
      )}
      <label className={rotulo}>
        {items.length ? "Mensaje (opcional)" : "Contanos tu idea"}
        <textarea
          name="mensaje"
          className={campo}
          placeholder="Medidas, uso, fecha de entrega…"
          rows={3}
          maxLength={1200}
          required={!items.length}
          minLength={!items.length ? 5 : 0}
        />
      </label>
      {foto ? (
        <div className={fila + " text-sm"}>
          {foto.name}
          <Quitar accion={() => elegir(null)} />
        </div>
      ) : (
        <Cargar texto="Adjuntar imagen de referencia" alSubir={(files) => elegir(files[0])} />
      )}
      <p className={nota}>
        Solo el taller recibe tu contacto y la imagen. La consulta no genera un cobro ni reserva materiales.
      </p>
      {error && (
        <p role="alert" className="text-sm text-norinde-fg">
          {error}
        </p>
      )}
      <Button variant="primary" disabled={ocupado}>
        {ocupado ? "Enviando…" : "Enviar consulta"}
      </Button>
    </form>
  );
}

function Carrito({
  t,
  items,
  cambiar,
  abrir,
}: {
  t: Tienda;
  items: Seleccion[];
  cambiar: (items: Seleccion[]) => void;
  abrir: Abrir;
}) {
  if (!items.length) return <p className={nota + " mt-4"}>Tu carrito está vacío. Elegí una pieza para empezar.</p>;
  const { monto, mensaje } = resumen(t.productos, items);
  return (
    <div className="mt-5 grid gap-4">
      {items.map((i, k) => {
        const p = t.productos.find((x) => x.id === i.id)!;
        return (
          <div key={k} className="flex items-start gap-3 border-b border-line pb-4">
            <Foto id={p.fotos[0]} alt="" clase="size-16 shrink-0 rounded-2xl" />
            <div className="grid flex-1 gap-2">
              <strong>{p.nombre}</strong>
              <p className={nota}>{[i.colores, i.tamanos, i.detalle].filter(Boolean).join(" · ")}</p>
              <Cantidad
                n={i.cantidad}
                cambiar={(cantidad) =>
                  cambiar(items.map((x, j) => (j !== k ? x : { ...i, cantidad, precio: unitario(p, cantidad) })))
                }
              />
              <Precios p={p} n={i.cantidad} />
            </div>
            <Quitar accion={() => cambiar(items.filter((_, j) => j !== k))} />
          </div>
        );
      })}
      <h3 className={titulo}>Total · {monto}</h3>
      <p className={nota}>El taller confirma disponibilidad, envío y precio final.</p>
      <Button variant="primary" onClick={() => abrir({ tipo: "consulta" })}>
        Enviar al taller
      </Button>
      <WhatsApp t={t} mensaje={mensaje} />
    </div>
  );
}

function recuperar(t: Tienda) {
  try {
    const datos = seleccion
      .array()
      .max(20)
      .parse(JSON.parse(sessionStorage.getItem("carrito:" + t.slug) ?? "[]"));
    return datos.flatMap((i) => {
      const p = t.productos.find((x) => x.id === i.id);
      if (
        !p ||
        p.estado === "agotado" ||
        !t.pro ||
        !(p.colores.length ? p.colores.includes(i.colores) : !i.colores) ||
        !(p.tamanos.length ? p.tamanos.includes(i.tamanos) : !i.tamanos) ||
        (!p.personalizacion && i.detalle)
      )
        return [];
      return [{ ...i, precio: unitario(p, i.cantidad) }];
    });
  } catch {
    return [];
  }
}

export function Vidriera({ t, producto }: { t: Tienda; producto?: Publicada }) {
  const [modal, abrir] = useState<Modal | null>(null);
  const [carrito, set] = useState<Seleccion[]>([]);
  const registrado = useRef("");
  const [aviso, avisar] = useState("");
  useEffect(() => {
    const id = producto?.id ?? t.slug;
    if (registrado.current !== id) {
      registrado.current = id;
      void registrar(t.slug, producto ? "vista" : "visita", producto?.id);
    }
    const restaurar = () => set(recuperar(t));
    const timer = setTimeout(restaurar, 0);
    window.addEventListener("pageshow", restaurar);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", restaurar);
    };
  }, [producto, t]);
  function cambiar(items: Seleccion[]) {
    set(items);
    try {
      sessionStorage.setItem("carrito:" + t.slug, JSON.stringify(items));
    } catch {
      avisar("El navegador no permite guardar el carrito al cambiar de página.");
    }
  }
  function agregar(item: Seleccion) {
    const actual = carrito.find(
      (i) =>
        i.id === item.id && i.colores === item.colores && i.tamanos === item.tamanos && i.detalle === item.detalle,
    );
    if (!actual && carrito.length >= 20) {
      avisar("Podés reunir hasta 20 variantes por consulta.");
      return;
    }
    if (actual) {
      const cantidad = actual.cantidad + item.cantidad;
      if (cantidad > 999) {
        avisar("Máximo de 999 unidades por variante.");
        return;
      }
      cambiar(carrito.map((x) => (x !== actual ? x : { ...x, cantidad, precio: unitario(producto!, cantidad) })));
    } else cambiar([...carrito, item]);
    abrir({ tipo: "carrito" });
  }
  const cerrar = () => {
    abrir(null);
    avisar("");
  };
  return (
    <main
      style={
        {
          "--acento": t.color ?? "var(--brand)",
          ...(t.color ? { "--shadow-action": "0 6px 26px " + t.color + "40" } : {}),
        } as CSSProperties
      }
      className="mx-auto min-h-dvh max-w-[1240px] px-4 pb-10 [overflow-wrap:anywhere] sm:px-8 [&_button]:cursor-pointer"
    >
      <header className="flex items-center justify-between gap-3 py-5 sm:py-7">
        <Link
          className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-[-.04em] sm:text-xl"
          href={ruta(t)}
        >
          {t.logo ? (
            <Foto id={t.logo} alt="" clase="size-10 shrink-0 rounded-full" />
          ) : (
            <Layers size={26} className="shrink-0" style={{ color: "var(--acento)" }} />
          )}
          <span className="truncate">{t.nombre}</span>
        </Link>
        <div className="flex items-center gap-2">
          <SelectorModo compacto />
          {t.pro && (
            <Button aria-label="Abrir carrito" onClick={() => abrir({ tipo: "carrito" })} size="sm">
              <ShoppingBag size={17} />
              <span className="hidden sm:block">Carrito</span>
              {carrito.reduce((a, x) => a + x.cantidad, 0)}
            </Button>
          )}
        </div>
      </header>
      {aviso && (
        <p role="alert" className={nota}>
          {aviso}
        </p>
      )}
      {producto ? <Detalle p={producto} {...{ t, abrir, agregar }} /> : <Inicio {...{ t, abrir }} />}
      <footer className={fila + " mt-12 justify-between border-t border-line pt-6 text-sm"}>
        <div className={fila}>
          <Compartir ruta={ruta(t)} />
          {t.instagram && (
            <a target="_blank" rel="noreferrer" href={"https://www.instagram.com/" + t.instagram}>
              Instagram ↗
            </a>
          )}
          {t.web && (
            <a target="_blank" rel="noreferrer" href={t.web}>
              Sitio web ↗
            </a>
          )}
        </div>
        {!t.sinMarca && (
          <Link href="/descubri" className={fila + " text-ink-muted"}>
            Creado con{" "}
            <span className="flex items-center gap-1 text-lg font-semibold tracking-tighter text-ink">
              <Isotipo size={19} />
              capora
            </span>
          </Link>
        )}
      </footer>
      {modal && (
        <Ventana cerrar={cerrar}>
          <h2 className={titulo} id="modal-titulo">
            {
              {
                carrito: "Tu carrito",
                consulta: "Consulta al taller",
                medida: "Pedido a medida",
                listo: "Consulta enviada",
              }[modal.tipo]
            }
          </h2>
          {modal.tipo === "carrito" ? (
            <Carrito t={t} items={carrito} cambiar={cambiar} abrir={abrir} />
          ) : modal.tipo === "listo" ? (
            <div className="mt-6 grid gap-4">
              <Check className="text-brand-text" size={32} />
              <p>El taller recibió tu consulta y tiene tu WhatsApp para responderte.</p>
              <Button onClick={cerrar}>Seguir mirando</Button>
            </div>
          ) : (
            <Formulario
              t={t}
              items={modal.tipo === "medida" ? [] : (modal.items ?? carrito)}
              exito={() => {
                if (modal.tipo === "consulta" && !modal.items) cambiar([]);
                abrir({ tipo: "listo" });
              }}
            />
          )}
        </Ventana>
      )}
    </main>
  );
}
