import { describe, expect, it } from "vitest";
import { interpretar3mf, nombreDeArchivo, sumarPlacas } from "./tresmf";

const modelo = `<model><metadata name="Application">BambuStudio-02.08.02.61</metadata><metadata name="Designer">Alguien</metadata></model>`;
const ajustes = JSON.stringify({
  printer_model: "Bambu Lab A1",
  filament_type: ["PLA", "PETG"],
  filament_colour: ["#FFFFFF", "#FF0000FE"],
  layer_height: "0.2",
  sparse_infill_density: "15%",
  enable_support: "1",
});
const placas = `<config>
  <plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="Cuerpo"/></plate>
  <plate><metadata key="plater_id" value="2"/><metadata key="plater_name" value=""/></plate>
</config>`;
const laminado = `<config>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="prediction" value="8437"/>
    <metadata key="weight" value="42.86"/>
    <filament id="1" tray_info_idx="GFL99" type="PLA" color="#FFFFFF" used_m="14.37" used_g="40.5" />
    <filament id="2" type="PETG" color="#FF0000" used_m="1" used_g="2.36" />
  </plate>
  <plate>
    <metadata key="index" value="2"/>
    <metadata key="prediction" value="3600"/>
    <metadata key="weight" value="10"/>
    <filament id="1" type="PLA" color="#FFFFFF" used_m="3" used_g="10" />
  </plate>
</config>`;

describe("3MF", () => {
  it("lee un proyecto laminado con dos placas", () => {
    const p = interpretar3mf("Messi_Funko_Pop.3mf", { modelo, ajustes, placas, laminado });
    expect(p.nombre).toBe("Messi Funko Pop");
    expect(p.impresora).toBe("Bambu Lab A1");
    expect(p.soportes).toBe(true);
    expect(p.filamentos).toEqual([
      { indice: 1, tipo: "PLA", color: "#FFFFFF" },
      { indice: 2, tipo: "PETG", color: "#FF0000" },
    ]);
    expect(p.placas.map((x) => x.nombre)).toEqual(["Cuerpo", "Placa 2"]);
    expect(p.laminado).toBe(true);

    const total = sumarPlacas(p.placas);
    expect(total.segundos).toBe(12037);
    expect(total.gramos).toBe(52.86);
    expect(total.filamentos[0]).toMatchObject({ indice: 1, gramos: 50.5 });
    expect(total.faltan).toBe(0);
  });

  it("un proyecto sin laminar trae placas y filamentos pero no tiempo ni peso", () => {
    const sinLaminar = `<config><header><header_item key="X-BBL-Client-Type" value="slicer"/></header></config>`;
    const p = interpretar3mf("Soporte.3mf", { modelo, ajustes, placas, laminado: sinLaminar });
    expect(p.laminado).toBe(false);
    expect(p.placas).toHaveLength(2);
    expect(p.placas[0]).toMatchObject({ segundos: null, gramos: null });
    expect(sumarPlacas(p.placas)).toMatchObject({ segundos: 0, gramos: 0, faltan: 2 });
  });

  it("sin model_settings usa las placas laminadas", () => {
    const p = interpretar3mf("pieza.gcode.3mf", { modelo, laminado });
    expect(p.nombre).toBe("pieza");
    expect(p.placas.map((x) => x.indice)).toEqual([1, 2]);
    expect(p.impresora).toBeNull();
  });

  it("limpia el nombre del archivo", () => {
    expect(nombreDeArchivo("SUPORTE_CONTROLE__PS5.gcode.3mf")).toBe("SUPORTE CONTROLE PS5");
  });
});
