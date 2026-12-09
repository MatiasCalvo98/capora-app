import { Capas } from "@/components/app/capas";
import { NavLateral } from "@/components/app/nav-lateral";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative min-h-dvh overflow-hidden p-5">
      <Capas />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-stretch gap-5">
        <NavLateral />
        <main className="flex min-w-0 flex-[999_1_640px] flex-col gap-5">{children}</main>
      </div>
    </div>
  );
}
