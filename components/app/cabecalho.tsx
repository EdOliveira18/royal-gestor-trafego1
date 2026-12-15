export function CabecalhoPagina({
  titulo,
  descricao,
  acoes,
}: {
  titulo: string;
  descricao?: string;
  acoes?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-titulo text-ouro-50 text-3xl">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-zinc-400">{descricao}</p>}
      </div>
      {acoes}
    </div>
  );
}
