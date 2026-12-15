import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM no nível da aplicação (seção 9) para tokens de integrações.
 * Formato: v1.<iv base64url>.<tag base64url>.<dados base64url>
 */
const VERSAO = "v1";

function chaveDe(base64: string | undefined): Buffer {
  if (!base64) throw new Error("CHAVE_CRIPTOGRAFIA não configurada.");
  const chave = Buffer.from(base64, "base64");
  if (chave.length !== 32) throw new Error("CHAVE_CRIPTOGRAFIA precisa ter 32 bytes em base64.");
  return chave;
}

export function cifrar(texto: string, chaveBase64 = process.env.CHAVE_CRIPTOGRAFIA): string {
  const chave = chaveDe(chaveBase64);
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chave, iv);
  const dados = Buffer.concat([cifra.update(texto, "utf8"), cifra.final()]);
  const tag = cifra.getAuthTag();
  return [VERSAO, iv.toString("base64url"), tag.toString("base64url"), dados.toString("base64url")].join(".");
}

export function decifrar(pacote: string, chaveBase64 = process.env.CHAVE_CRIPTOGRAFIA): string {
  const chave = chaveDe(chaveBase64);
  const [versao, iv, tag, dados] = pacote.split(".");
  if (versao !== VERSAO || !iv || !tag || dados === undefined) throw new Error("Pacote cifrado inválido.");
  const decifra = createDecipheriv("aes-256-gcm", chave, Buffer.from(iv, "base64url"));
  decifra.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decifra.update(Buffer.from(dados, "base64url")), decifra.final()]).toString("utf8");
}
