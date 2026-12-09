import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[transform,background-color,box-shadow] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none",
  {
    variants: {
      variant: {
        primary: "bg-action text-on-action shadow-action",
        secondary: "glass-strong border-line-strong text-ink hover:bg-glass-strong",
        ghost: "px-1 text-ink underline underline-offset-[3px]",
      },
      size: {
        md: "px-[22px] py-3 text-sm",
        sm: "px-4 py-2 text-[13px]",
      },
    },
    compoundVariants: [{ variant: "ghost", className: "px-1" }],
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
