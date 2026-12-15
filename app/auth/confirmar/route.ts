import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

const TIPOS: EmailOtpType[] = ["invite", "magiclink", "email", "recovery"];

/** Confirma convite, link mágico e recuperação de senha (token_hash no e-mail). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const supabase = await criarClienteServidor();

  let ok = false;
  if (tokenHash && tipo && TIPOS.includes(tipo)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  if (!ok) return NextResponse.redirect(new URL("/login?erro=link-invalido", url));
  const destino = tipo === "invite" || tipo === "recovery" ? "/definir-senha" : "/";
  return NextResponse.redirect(new URL(destino, url));
}
