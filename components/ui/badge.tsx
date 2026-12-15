import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variantes = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    cor: {
      verde: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30",
      amarelo: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
      vermelho: "bg-red-500/15 text-red-300 ring-1 ring-red-500/30",
      cinza: "bg-white/5 text-zinc-300 ring-1 ring-white/10",
      ouro: "bg-ouro-500/15 text-ouro-200 ring-1 ring-ouro-500/30",
    },
  },
  defaultVariants: { cor: "cinza" },
});

export function Selo({ className, cor, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof variantes>) {
  return <span className={cn(variantes({ cor }), className)} {...props} />;
}
