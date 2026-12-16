export const PAPEIS = ["admin", "gestor_trafego", "cs", "editor"] as const;
export type Papel = (typeof PAPEIS)[number];

export const NOME_PAPEL: Record<Papel, string> = {
  admin: "Diretoria",
  gestor_trafego: "Gestor de tráfego",
  cs: "CS / Projetos",
  editor: "Editor",
};

export type ItemMenu = { href: string; rotulo: string; papeis: readonly Papel[] };

/** Menu por papel (seção 3). Itens de fases futuras entram conforme forem entregues. */
export const MENU: ItemMenu[] = [
  { href: "/", rotulo: "Início", papeis: ["admin", "gestor_trafego", "cs"] },
  { href: "/clientes", rotulo: "Clientes", papeis: ["admin", "gestor_trafego", "cs"] },
  { href: "/resumos", rotulo: "Resumos", papeis: ["admin", "gestor_trafego"] },
  { href: "/notificacoes", rotulo: "Notificações", papeis: ["admin", "gestor_trafego", "cs", "editor"] },
  { href: "/criativos", rotulo: "Fila de criativos", papeis: ["admin", "gestor_trafego", "editor"] },
  { href: "/integracoes", rotulo: "Integrações", papeis: ["admin", "gestor_trafego", "cs"] },
  { href: "/configuracoes", rotulo: "Configurações", papeis: ["admin"] },
];

export function menuDoPapel(papel: Papel): ItemMenu[] {
  return MENU.filter((m) => m.papeis.includes(papel));
}

/** Rotas que qualquer usuário logado acessa, fora do menu. */
const ROTAS_LIVRES = ["/definir-senha"];

export function podeAcessar(papel: Papel, caminho: string): boolean {
  if (ROTAS_LIVRES.some((r) => caminho === r || caminho.startsWith(`${r}/`))) return true;
  const item = [...MENU]
    .sort((a, b) => b.href.length - a.href.length)
    .find((m) => (m.href === "/" ? caminho === "/" : caminho === m.href || caminho.startsWith(`${m.href}/`)));
  return item ? item.papeis.includes(papel) : true;
}
