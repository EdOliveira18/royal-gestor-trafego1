import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { como, criarBanco } from "./banco";

const U = {
  admin: "00000000-0000-0000-0000-00000000000a",
  gestorA: "00000000-0000-0000-0000-0000000000a1",
  gestorB: "00000000-0000-0000-0000-0000000000b1",
  cs: "00000000-0000-0000-0000-0000000000c5",
  editor: "00000000-0000-0000-0000-0000000000e1",
  editor2: "00000000-0000-0000-0000-0000000000e2",
  inativo: "00000000-0000-0000-0000-0000000000ff",
};
const C = {
  portes: "10000000-0000-0000-0000-000000000001",
  zimmari: "10000000-0000-0000-0000-000000000002",
};
const P = {
  portesEditor1: "20000000-0000-0000-0000-000000000001",
  zimmariEditor2: "20000000-0000-0000-0000-000000000002",
};

let db: PGlite;

beforeAll(async () => {
  db = await criarBanco();
  const perfis: [string, string][] = [
    [U.admin, "admin"],
    [U.gestorA, "gestor_trafego"],
    [U.gestorB, "gestor_trafego"],
    [U.cs, "cs"],
    [U.editor, "editor"],
    [U.editor2, "editor"],
    [U.inativo, "gestor_trafego"],
  ];
  for (const [id, papel] of perfis) {
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, `${id}@teste.local`]);
    await db.query(`insert into public.perfis (id, nome, email, papel, ativo) values ($1, $2, $3, $4, $5)`, [
      id,
      papel,
      `${id}@teste.local`,
      papel,
      id !== U.inativo,
    ]);
  }
  await db.query(
    `insert into public.clientes (id, nome_fantasia, codigo, gestor_trafego_id, cs_id) values
     ($1, 'Portes Movelaria', 'PORTES', $3, $5), ($2, 'Zimmari Planejados', 'ZIMMARI', $4, $5)`,
    [C.portes, C.zimmari, U.gestorA, U.gestorB, U.cs],
  );
  // o inativo "era" gestor da Portes antes; continua sem acesso
  await db.query(
    `insert into public.metricas (cliente_id, data, nivel, objeto_id, investimento, leads)
     values ($1, current_date, 'conta', 'act_1', 50, 5), ($2, current_date, 'conta', 'act_2', 80, 4)`,
    [C.portes, C.zimmari],
  );
  await db.query(
    `insert into public.pedidos_criativo (id, cliente_id, formato, editor_id, status) values
     ($1, $3, 'video', $4, 'aguardando_editor'), ($2, $5, 'imagem', $6, 'aguardando_editor')`,
    [P.portesEditor1, P.zimmariEditor2, C.portes, U.editor, C.zimmari, U.editor2],
  );
  await db.query(
    `insert into public.notificacoes (usuario_id, tipo, severidade, titulo) values
     ($1, 'teste', 'info', 'para o gestor A'), ($2, 'teste', 'info', 'para o gestor B')`,
    [U.gestorA, U.gestorB],
  );
  await db.query(
    `insert into public.integracoes_usuario (usuario_id, provedor, tokens_criptografados, status)
     values ($1, 'tactiq', 'cifrado', 'conectado')`,
    [U.gestorA],
  );
  await db.query(`select public.enfileirar_job('teste', '{}'::jsonb, 'chave-1')`);
});

const nomesClientes = (rows: { codigo: string }[]) => rows.map((r) => r.codigo).sort();

describe("clientes", () => {
  it("admin vê todos", async () => {
    const rows = await como(db, U.admin, (q) => q<{ codigo: string }>(`select codigo from clientes`));
    expect(nomesClientes(rows)).toEqual(["PORTES", "ZIMMARI"]);
  });

  it("gestor vê só os clientes atribuídos a ele", async () => {
    const a = await como(db, U.gestorA, (q) => q<{ codigo: string }>(`select codigo from clientes`));
    const b = await como(db, U.gestorB, (q) => q<{ codigo: string }>(`select codigo from clientes`));
    expect(nomesClientes(a)).toEqual(["PORTES"]);
    expect(nomesClientes(b)).toEqual(["ZIMMARI"]);
  });

  it("CS vê todos os clientes", async () => {
    const rows = await como(db, U.cs, (q) => q<{ codigo: string }>(`select codigo from clientes`));
    expect(nomesClientes(rows)).toEqual(["PORTES", "ZIMMARI"]);
  });

  it("editor, anônimo e usuário inativo não veem clientes", async () => {
    for (const u of [U.editor, U.inativo, null]) {
      const rows = await como(db, u, (q) => q(`select id from clientes`)).catch(() => []);
      expect(rows).toHaveLength(0);
    }
  });

  it("gestor não cria cliente em nome de outro gestor", async () => {
    await expect(
      como(db, U.gestorA, (q) =>
        q(`insert into clientes (nome_fantasia, codigo, gestor_trafego_id) values ('X', 'XX', $1)`, [U.gestorB]),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      como(db, U.gestorA, (q) =>
        q(`insert into clientes (nome_fantasia, codigo, gestor_trafego_id) values ('X', 'XX', $1)`, [U.gestorA]),
      ),
    ).resolves.toBeDefined();
  });

  it("gestor não altera cliente de outro gestor e não transfere o seu", async () => {
    const alteradas = await como(db, U.gestorA, (q) =>
      q(`update clientes set observacoes = 'x' where id = $1 returning id`, [C.zimmari]),
    );
    expect(alteradas).toHaveLength(0);
    await expect(
      como(db, U.gestorA, (q) => q(`update clientes set gestor_trafego_id = $1 where id = $2`, [U.gestorB, C.portes])),
    ).rejects.toThrow(/row-level security/);
  });

  it("CS não altera cliente e só admin apaga", async () => {
    const cs = await como(db, U.cs, (q) => q(`update clientes set observacoes = 'x' returning id`));
    expect(cs).toHaveLength(0);
    const gestor = await como(db, U.gestorA, (q) => q(`delete from clientes where id = $1 returning id`, [C.portes]));
    expect(gestor).toHaveLength(0);
    const admin = await como(db, U.admin, (q) => q(`delete from clientes where id = $1 returning id`, [C.portes]));
    expect(admin).toHaveLength(1);
  });
});

describe("dados por cliente", () => {
  it("gestor só vê métricas dos seus clientes; editor não vê métricas", async () => {
    const a = await como(db, U.gestorA, (q) => q(`select cliente_id from metricas`));
    expect(a).toEqual([{ cliente_id: C.portes }]);
    const e = await como(db, U.editor, (q) => q(`select * from metricas`));
    expect(e).toHaveLength(0);
  });

  it("CS opera checklist e reuniões, mas não cria plano nem pedido", async () => {
    await expect(
      como(db, U.cs, (q) =>
        q(`insert into checklist_acessos (cliente_id, item) values ($1, 'conta_anuncio')`, [C.portes]),
      ),
    ).resolves.toBeDefined();
    await expect(
      como(db, U.cs, (q) =>
        q(`insert into reunioes (cliente_id, tipo, data, origem) values ($1, 'onboarding', now(), 'colada')`, [
          C.portes,
        ]),
      ),
    ).resolves.toBeDefined();
    await expect(
      como(db, U.cs, (q) => q(`insert into planos_campanha (cliente_id) values ($1)`, [C.portes])),
    ).rejects.toThrow(/row-level security/);
    await expect(
      como(db, U.cs, (q) => q(`insert into pedidos_criativo (cliente_id, formato) values ($1, 'video')`, [C.portes])),
    ).rejects.toThrow(/row-level security/);
  });

  it("gestor não grava nada em cliente de outro gestor", async () => {
    await expect(
      como(db, U.gestorA, (q) => q(`insert into planos_campanha (cliente_id) values ($1)`, [C.zimmari])),
    ).rejects.toThrow(/row-level security/);
    await expect(
      como(db, U.gestorA, (q) =>
        q(`insert into notas_gestor (cliente_id, data, texto, autor_id) values ($1, current_date, 'x', $2)`, [
          C.zimmari,
          U.gestorA,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("nota do gestor sempre leva o autor verdadeiro", async () => {
    await expect(
      como(db, U.gestorA, (q) =>
        q(`insert into notas_gestor (cliente_id, data, texto, autor_id) values ($1, current_date, 'x', $2)`, [
          C.portes,
          U.admin,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("ninguém grava métricas pelo cliente (só o servidor)", async () => {
    await expect(
      como(db, U.admin, (q) =>
        q(`insert into metricas (cliente_id, data, nivel, objeto_id) values ($1, current_date, 'ad', 'x')`, [C.portes]),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("editor e criativos", () => {
  it("editor vê só os próprios pedidos", async () => {
    const rows = await como(db, U.editor, (q) => q<{ id: string }>(`select id from pedidos_criativo`));
    expect(rows.map((r) => r.id)).toEqual([P.portesEditor1]);
  });

  it("fila do editor traz só o nome do cliente", async () => {
    const rows = await como(db, U.editor, (q) => q<Record<string, unknown>>(`select * from fila_editor()`));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ pedido_id: P.portesEditor1, cliente_nome: "Portes Movelaria" });
    expect(Object.keys(rows[0]!)).not.toContain("verba_diaria_brl");
    const gestor = await como(db, U.gestorA, (q) => q(`select * from fila_editor()`));
    expect(gestor).toHaveLength(0);
  });

  it("editor sobe arquivo só no próprio pedido e sempre em revisão", async () => {
    await expect(
      como(db, U.editor, (q) =>
        q(`insert into criativos (pedido_id, cliente_id, arquivo_path, tipo) values ($1, $2, 'a.mp4', 'video')`, [
          P.portesEditor1,
          C.portes,
        ]),
      ),
    ).resolves.toBeDefined();
    await expect(
      como(db, U.editor, (q) =>
        q(
          `insert into criativos (pedido_id, cliente_id, arquivo_path, tipo, status) values ($1, $2, 'a.mp4', 'video', 'aprovado')`,
          [P.portesEditor1, C.portes],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      como(db, U.editor, (q) =>
        q(`insert into criativos (pedido_id, cliente_id, arquivo_path, tipo) values ($1, $2, 'a.jpg', 'imagem')`, [
          P.zimmariEditor2,
          C.zimmari,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("CS e editor não aprovam criativo", async () => {
    await db.query(
      `insert into criativos (id, pedido_id, cliente_id, arquivo_path, tipo)
       values ('30000000-0000-0000-0000-000000000001', $1, $2, 'b.mp4', 'video')`,
      [P.portesEditor1, C.portes],
    );
    for (const u of [U.cs, U.editor]) {
      const rows = await como(db, u, (q) => q(`update criativos set status = 'aprovado' returning id`));
      expect(rows).toHaveLength(0);
    }
    const gestor = await como(db, U.gestorA, (q) => q(`update criativos set status = 'aprovado' returning id`));
    expect(gestor).toHaveLength(1);
  });
});

describe("tabelas internas", () => {
  it("notificações: cada um vê só as suas", async () => {
    const rows = await como(db, U.gestorA, (q) => q<{ titulo: string }>(`select titulo from notificacoes`));
    expect(rows.map((r) => r.titulo)).toEqual(["para o gestor A"]);
  });

  it("fila de jobs é invisível para usuários", async () => {
    await expect(como(db, U.admin, (q) => q(`select * from jobs`))).rejects.toThrow(/permission denied/);
    await expect(como(db, U.admin, (q) => q(`select public.reservar_jobs(1, 60)`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("tokens das integrações nunca são legíveis pelo usuário", async () => {
    const status = await como(db, U.gestorA, (q) => q(`select status from integracoes_usuario`));
    expect(status).toEqual([{ status: "conectado" }]);
    await expect(
      como(db, U.gestorA, (q) => q(`select tokens_criptografados from integracoes_usuario`)),
    ).rejects.toThrow(/permission denied/);
  });

  it("configurações: editor não lê; só admin altera", async () => {
    const editor = await como(db, U.editor, (q) => q(`select * from configuracoes`));
    expect(editor).toHaveLength(0);
    const gestor = await como(db, U.gestorA, (q) => q(`update configuracoes set valor = '1' returning id`));
    expect(gestor).toHaveLength(0);
    const admin = await como(db, U.admin, (q) =>
      q(`update configuracoes set valor = '"teste"' where chave = 'modo_envio' returning id`),
    );
    expect(admin).toHaveLength(1);
  });

  it("auditoria: só admin lê", async () => {
    await db.query(`insert into auditoria (acao, entidade) values ('teste', 'x')`);
    expect(await como(db, U.gestorA, (q) => q(`select * from auditoria`))).toHaveLength(0);
    expect(await como(db, U.admin, (q) => q(`select * from auditoria`))).toHaveLength(1);
  });

  it("perfis: usuário não muda o próprio papel", async () => {
    const rows = await como(db, U.editor, (q) =>
      q(`update perfis set papel = 'admin' where id = $1 returning id`, [U.editor]),
    );
    expect(rows).toHaveLength(0);
  });

  it("dados iniciais: 11 formatos e configurações padrão", async () => {
    const f = await db.query(`select count(*)::int as n from biblioteca_formatos`);
    expect(f.rows[0]).toEqual({ n: 11 });
    const c = await db.query<{ valor: string }>(`select valor from configuracoes where chave = 'modo_envio'`);
    expect(c.rows[0]?.valor).toBe("teste");
  });
});

describe("fila de jobs", () => {
  it("enfileirar é idempotente e reservar trava o job", async () => {
    const a = await db.query<{ id: string }>(`select public.enfileirar_job('t', '{}'::jsonb, 'idem-1') as id`);
    const b = await db.query<{ id: string }>(`select public.enfileirar_job('t', '{"x":1}'::jsonb, 'idem-1') as id`);
    expect(a.rows[0]!.id).toBe(b.rows[0]!.id);
    const n = await db.query(`select * from jobs where chave_idempotencia = 'idem-1'`);
    expect(n.rows).toHaveLength(1);

    const r1 = await db.query<{ id: string; tentativas: number }>(`select * from public.reservar_jobs(50, 60)`);
    expect(r1.rows.length).toBeGreaterThanOrEqual(1);
    expect(r1.rows.every((j) => j.tentativas === 1)).toBe(true);
    const r2 = await db.query(`select * from public.reservar_jobs(50, 60)`);
    expect(r2.rows).toHaveLength(0);
  });
});
