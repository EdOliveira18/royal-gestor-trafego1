export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="bg-ouro font-titulo text-preto-950 grid size-9 place-items-center rounded-lg text-lg font-bold shadow-[0_0_24px_rgba(212,175,55,.25)]">
        R
      </div>
      {!compacta && (
        <div className="leading-tight">
          <div className="texto-ouro font-titulo text-lg font-semibold">Royal</div>
          <div className="text-[11px] tracking-[0.2em] text-zinc-500 uppercase">Gestor de Tráfego</div>
        </div>
      )}
    </div>
  );
}
