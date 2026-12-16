type Evento = "visita" | "cotizacion" | "continuar";

/** Una vez por pestaña. La cotización funciona incluso sin almacenamiento ni conexión. */
export function medir(evento: Evento) {
  try {
    const clave = "capora-5a-" + evento;
    if (sessionStorage.getItem(clave) || navigator.doNotTrack === "1") return;
    sessionStorage.setItem(clave, "1");
    void fetch("/descubri/metricas", {
      method: "POST", headers: { "X-Capora-Evento": evento },
      credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
    }).catch(() => {});
  } catch {
    // La medición es opcional.
  }
}
