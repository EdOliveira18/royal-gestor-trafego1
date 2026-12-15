import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variantes = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ouro-400/60 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variante: {
        ouro: "bg-ouro text-preto-950 shadow-[0_0_0_1px_rgba(212,175,55,.4)] hover:brightness-110",
        contorno: "border border-ouro-500/40 text-ouro-200 hover:bg-ouro-500/10",
        fantasma: "text-zinc-300 hover:bg-white/5 hover:text-ouro-200",
        perigo: "bg-red-600/90 text-white hover:bg-red-600",
      },
      tamanho: { pad: "h-10 px-4", peq: "h-8 px-3 text-xs", grande: "h-12 px-6 text-base" },
    },
    defaultVariants: { variante: "ouro", tamanho: "pad" },
  },
);

export type BotaoProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variantes>;

export function Botao({ className, variante, tamanho, ...props }: BotaoProps) {
  return <button className={cn(variantes({ variante, tamanho }), className)} {...props} />;
}

export { variantes as variantesBotao };
