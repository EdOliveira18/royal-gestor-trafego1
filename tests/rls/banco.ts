import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const PASTA_MIGRATIONS = join(__dirname, "..", "..", "supabase", "migrations");

/** Sobe um Postgres em memória com o stub do Supabase e todas as migrations (menos Storage). */
export async function criarBanco(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "stub-supabase.sql"), "utf8"));
  const arquivos = readdirSync(PASTA_MIGRATIONS)
    .filter((a) => a.endsWith(".sql") && !a.includes("storage"))
    .sort();
  for (const arquivo of arquivos) {
    await db.exec(readFileSync(join(PASTA_MIGRATIONS, arquivo), "utf8"));
  }
  return db;
}

export type Papel = "admin" | "gestor_trafego" | "cs" | "editor";

/** Executa SQL como um usuário autenticado (ou anônimo), dentro de uma transação desfeita no fim. */
export async function como<T>(
  db: PGlite,
  usuarioId: string | null,
  fn: (q: <R = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<R[]>) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${usuarioId ? "authenticated" : "anon"}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify(usuarioId ? { sub: usuarioId, role: "authenticated" } : { role: "anon" }),
    ]);
    const q = async <R>(sql: string, params: unknown[] = []) => (await tx.query<R>(sql, params)).rows;
    try {
      return await fn(q);
    } finally {
      await tx.rollback();
    }
  });
}
