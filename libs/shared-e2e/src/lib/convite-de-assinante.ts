import { chamarApi, descricaoDoErroDaApi, identidadeDoToken, tokenDaPersona } from './backend-real';

/**
 * O convite de assinante nas specs com API real: a referência é lida do e-mail que o Mailpit
 * capturou, como a pessoa a receberia. Ela não entra em mensagem de erro nem em registro.
 */

const MAILPIT_URL = process.env['MAILPIT_URL'] ?? 'http://localhost:8025';
const CONVITES = '/api/configuracao/convites-de-assinante';
const PRAZO_DO_EMAIL_MS = 60_000;
const INTERVALO_DA_BUSCA_MS = 1_000;

export interface BuscaDoConvite {
  /** Ignora convites anteriores a este instante, de um cadastro ou reenvio passado. */
  readonly depoisDe?: Date;
  /** O e-mail informado no cadastro, quando não é o da conta da persona. */
  readonly email?: string;
}

/** A referência do convite mais recente enviado à persona, esperando o e-mail chegar. */
export async function referenciaDoConviteDaPersona(
  username: string,
  busca: BuscaDoConvite = {},
): Promise<string> {
  const email = busca.email ?? identidadeDoToken(await tokenDaPersona(username)).email;
  const fim = Date.now() + PRAZO_DO_EMAIL_MS;
  while (Date.now() < fim) {
    const referencia = await referenciaNoMailpit(email, busca.depoisDe);
    if (referencia !== null) return referencia;
    await new Promise((resolve) => setTimeout(resolve, INTERVALO_DA_BUSCA_MS));
  }
  throw new Error(`O convite de assinante de ${username} não chegou ao Mailpit no prazo.`);
}

/** Consulta e aceita, com a conta da persona, o convite mais recente dela. */
export async function aceitarConviteDeAssinante(
  username: string,
  busca: BuscaDoConvite = {},
): Promise<void> {
  const corpo = { referencia: await referenciaDoConviteDaPersona(username, busca) };
  const consulta = await chamarApi(username, 'POST', `${CONVITES}/consulta`, { corpo });
  conferirResposta('consulta', 200, consulta.status, consulta.corpo);
  const cabecalhos = { 'if-match': consulta.cabecalhos.get('etag') ?? '' };
  const aceite = await chamarApi(username, 'POST', `${CONVITES}/aceite`, { corpo, cabecalhos });
  conferirResposta('aceite', 204, aceite.status, aceite.corpo);
}

function conferirResposta(passo: string, esperado: number, status: number, corpo: unknown): void {
  if (status !== esperado) {
    throw new Error(`Falha em ${passo} do convite: ${descricaoDoErroDaApi(status, corpo)}`);
  }
}

interface MensagemDoMailpit {
  readonly ID: string;
  readonly Created: string;
}

async function referenciaNoMailpit(email: string, depoisDe?: Date): Promise<string | null> {
  const consulta = encodeURIComponent(`to:"${email}" subject:"Convite para assinar"`);
  const { messages } = await lerDoMailpit<{ messages: MensagemDoMailpit[] }>(
    `/api/v1/search?query=${consulta}&limit=1`,
  );
  const [mensagem] = messages;
  if (mensagem === undefined || anterior(mensagem, depoisDe)) return null;
  const { Text } = await lerDoMailpit<{ Text: string }>(`/api/v1/message/${mensagem.ID}`);
  return /#referencia=([0-9a-f-]{36})/i.exec(Text)?.[1] ?? null;
}

function anterior(mensagem: MensagemDoMailpit, depoisDe?: Date): boolean {
  return depoisDe !== undefined && new Date(mensagem.Created) < depoisDe;
}

async function lerDoMailpit<T>(caminho: string): Promise<T> {
  const resposta = await fetch(`${MAILPIT_URL}${caminho}`);
  if (!resposta.ok) throw new Error(`Mailpit respondeu HTTP ${resposta.status}.`);
  return (await resposta.json()) as T;
}
