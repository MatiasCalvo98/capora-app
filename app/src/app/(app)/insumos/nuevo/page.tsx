import { Encabezado } from "@/components/app/encabezado";
import { Panel } from "@/components/ui/panel";
import { NuevoInsumo } from "../formularios";

export const metadata = { title: "Nuevo insumo" };

export default function Page() {
  return (
    <>
      <Encabezado titulo="Nuevo insumo" bajada="Un filamento, un insumo o un packaging, con lo que pagaste." />
      <Panel>
        <NuevoInsumo />
      </Panel>
    </>
  );
}
