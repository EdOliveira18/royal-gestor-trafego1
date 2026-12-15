import type { InputHTMLAttributes, LabelHTMLAttributes, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const base =
  "h-10 w-full rounded-md border border-white/10 bg-preto-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-ouro-500/60 focus:outline-none focus:ring-2 focus:ring-ouro-500/20";

export function Campo({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, className)} {...props} />;
}

export function Selecao({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(base, className)} {...props} />;
}

export function Rotulo({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("mb-1.5 block text-xs font-medium tracking-wide text-zinc-400 uppercase", className)}
      {...props}
    />
  );
}
