import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Cartao({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "border-ouro-500/15 bg-preto-900/80 rounded-xl border p-5 shadow-[0_1px_0_rgba(212,175,55,.08)_inset] backdrop-blur",
        className,
      )}
      {...props}
    />
  );
}

export function TituloCartao({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("font-titulo text-ouro-100 text-lg", className)} {...props} />;
}

export function DescricaoCartao({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-zinc-400", className)} {...props} />;
}
