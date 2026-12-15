export function Encabezado({ titulo, bajada, acciones }: { titulo: string; bajada?: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3.5 px-1 pt-2">
      <div className="min-w-0 break-words">
        <h1 className="m-0 text-[30px] leading-9 font-semibold tracking-[-0.035em]">{titulo}</h1>
        {bajada ? <p className="mt-0.5 text-sm leading-5 text-ink-muted">{bajada}</p> : null}
      </div>
      {acciones ? <div className="flex flex-wrap items-center gap-2.5">{acciones}</div> : null}
    </div>
  );
}
