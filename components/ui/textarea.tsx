import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function AreaTexto({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "bg-preto-950 focus:border-ouro-500/60 focus:ring-ouro-500/20 min-h-24 w-full rounded-md border border-white/10 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:ring-2 focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}
