import {
  MENSAGEM_SEM_RESPOSTA,
  ehCodigoDeFaltaDeResposta,
  ehFalhaDoCliente,
  paginaDoErro,
  type ProblemDetails,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '../recusa-do-campo/recusa-do-campo';

/** Só serve à tela que repete o envio com a mesma chave de idempotência. */
export const TEXTO_PADRAO_DA_RESPOSTA_INCERTA =
  'Não sabemos se a operação foi feita. Você pode tentar de novo: o sistema não repete o que já tiver sido feito.';

export interface TabelaDeRecusas {
  readonly prefixos: readonly string[];
  readonly textos: Readonly<Record<string, string>>;
}

/** Para quem mostra as mensagens da API como vieram, sem texto próprio. */
export const SOMENTE_AS_MENSAGENS_DA_API: TabelaDeRecusas = { prefixos: [], textos: {} };

function sufixoDoCodigo(codigo: string, tabela: TabelaDeRecusas): string {
  const prefixo = tabela.prefixos.find((p) => codigo.startsWith(p));
  return prefixo === undefined ? codigo : codigo.slice(prefixo.length);
}

function textoDoCodigo(codigo: string, mensagemDaApi: string, tabela: TabelaDeRecusas): string {
  const conhecido = tabela.prefixos.some((prefixo) => codigo.startsWith(prefixo));
  return (conhecido ? tabela.textos[sufixoDoCodigo(codigo, tabela)] : undefined) ?? mensagemDaApi;
}

function causaDaRecusa(
  problema: ProblemDetails,
  codigo: string,
  mensagemDaApi: string,
  tabela: TabelaDeRecusas,
): RecusaDoCampo {
  return {
    codigo,
    mensagem: textoDoCodigo(codigo, mensagemDaApi, tabela),
    pagina: paginaDoErro(problema, codigo),
  };
}

function causasDaRecusa(
  problema: ProblemDetails,
  tabela: TabelaDeRecusas,
): readonly RecusaDoCampo[] {
  if (ehFalhaDoCliente(problema)) {
    return [{ codigo: problema.code, mensagem: MENSAGEM_SEM_RESPOSTA, pagina: null }];
  }
  const causas = problema.errors ?? [];
  if (causas.length === 0) {
    return [causaDaRecusa(problema, problema.code, problema.detail ?? problema.title, tabela)];
  }
  return causas.map((causa) => causaDaRecusa(problema, causa.code, causa.message, tabela));
}

/**
 * Os textos da recusa da API, um para cada causa, sem repetição e na ordem em que a API as deu.
 * Códigos conhecidos usam a orientação da tabela; os demais mostram a mensagem da API.
 */
export function mensagensDasRecusas(
  problema: ProblemDetails,
  tabela: TabelaDeRecusas,
): readonly string[] {
  return [...new Set(causasDaRecusa(problema, tabela).map((causa) => causa.mensagem))];
}

function mesmaCausa(a: RecusaDoCampo, b: RecusaDoCampo): boolean {
  return a.codigo === b.codigo && a.mensagem === b.mensagem;
}

/** A recusa pronta para a tela: o texto de cada campo, as causas do aviso do diálogo e se o resultado é incerto. */
export interface RecusaVista {
  readonly campos: Readonly<Record<string, string>>;
  readonly gerais: readonly RecusaDoCampo[];
  readonly incerta: boolean;
}

/**
 * Distribui as causas da recusa: a que cabe a um campo, pelo mapa de código para campo de quem
 * pergunta, marca o campo com o texto da primeira causa dele. Todas as causas, com código e página
 * que as explica, aparecem também no aviso do diálogo, já que o campo só leva o texto.
 */
export function recusaVista(
  recusa: RecusaDoComando | null,
  campoDoCodigo: Readonly<Record<string, string>>,
  tabela: TabelaDeRecusas,
): RecusaVista {
  const campos: Record<string, string> = {};
  const gerais: RecusaDoCampo[] = [];
  for (const causa of recusa?.problema ? causasDaRecusa(recusa.problema, tabela) : []) {
    const campo = campoDoCodigo[sufixoDoCodigo(causa.codigo, tabela)];
    if (campo !== undefined) campos[campo] ??= causa.mensagem;
    if (!gerais.some((g) => mesmaCausa(g, causa))) gerais.push(causa);
  }
  return { campos, gerais, incerta: recusa?.incerta ?? false };
}

/**
 * A recusa se corrige nos campos quando a resposta é definitiva e todas as causas apontam para um
 * deles, pelo mesmo mapa de código que marca o texto do campo em `recusaVista`.
 */
export function ehRecusaDoCampo(
  recusa: RecusaDoComando | null,
  campoDoCodigo: Readonly<Record<string, string>>,
  tabela: TabelaDeRecusas,
  campos: readonly string[],
): boolean {
  const vista = recusaVista(recusa, campoDoCodigo, tabela);
  return (
    !vista.incerta &&
    vista.gerais.length > 0 &&
    vista.gerais.every((causa) =>
      campos.includes(campoDoCodigo[sufixoDoCodigo(causa.codigo, tabela)]),
    )
  );
}

/** Nenhuma causa é da API: ela não respondeu, ou o que veio não é uma recusa dela. */
export function soFaltouAResposta({ gerais, incerta }: RecusaVista): boolean {
  return incerta && gerais.every(({ codigo }) => ehCodigoDeFaltaDeResposta(codigo));
}

/** A primeira causa do problema, só com as mensagens da API, para mostrar junto de um item. */
export function recusaDoProblema(problema: ProblemDetails): RecusaDoCampo {
  return recusaVista({ problema, incerta: false }, {}, SOMENTE_AS_MENSAGENS_DA_API).gerais[0];
}

/** O texto do campo: a recusa da API vence a de preenchimento, que só vale se a pessoa já tentou enviar. */
export function erroDoCampo(
  recusa: RecusaVista,
  campo: string,
  erroDePreenchimento: string,
): string {
  return recusa.campos[campo] ?? erroDePreenchimento;
}
