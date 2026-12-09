export function Aviso({ titulo, children, accion }: { titulo: string; children?: React.ReactNode; accion?: React.ReactNode }) {
  return (
    <div className="glass flex flex-wrap items-center gap-3.5 rounded-lg px-[18px] py-4" role="status">
      <span aria-hidden="true" className="size-2.5 flex-none rounded-full bg-alert shadow-[0_0_0_4px_rgba(255,194,60,0.2)]" />
      <p className="m-0 flex-[1_1_260px] text-sm leading-5">
        <strong className="font-semibold">{titulo}</strong> {children}
      </p>
      {accion}
    </div>
  );
}
