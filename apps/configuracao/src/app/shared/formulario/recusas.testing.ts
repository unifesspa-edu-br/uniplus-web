import type { TestRequest } from '@angular/common/http/testing';
import type { AbstractControl } from '@angular/forms';
import type { ProblemValidationError } from '@uniplus/shared-core/http';
import { recusasDoControle } from './recusa-do-servidor';

/** Uma causa de cada tipo que a tela não tem onde marcar: de item da lista, de campo desconhecido e sem campo. */
export const CAUSAS_SEM_LUGAR_NA_TELA = [
  { field: 'itens[0].id', code: 'item_invalido', message: 'Item inválido.' },
  { field: 'Desconhecido', code: 'desconhecido', message: 'Campo desconhecido inválido.' },
  { code: 'bloqueada', message: 'A operação está bloqueada.' },
] as const;

/** Duas causas para o mesmo campo, que a tela marca juntas no controle. */
export function duasCausasDoCampo(field: string): ProblemValidationError[] {
  return [
    { field, code: 'primeira', message: 'Primeira recusa do campo.' },
    { field, code: 'segunda', message: 'Segunda recusa do campo.' },
  ];
}

/** As mensagens das recusas do servidor presas ao controle, na ordem em que chegaram. */
export function mensagensDoControle(controle: AbstractControl): string[] {
  return recusasDoControle(controle).map((recusa) => recusa.mensagem);
}

/** As mensagens das duas causas de `duasCausasDoCampo`. */
export const MENSAGENS_DO_CAMPO = ['Primeira recusa do campo.', 'Segunda recusa do campo.'];

/** O código da recusa de pedido ainda em processamento, que pede repetir com a mesma chave. */
export const PEDIDO_EM_PROCESSAMENTO = 'uniplus.idempotency.processing_conflict';

/** O título que a recusa com causas traz e que a tela não deve mostrar. */
export const TITULO_DA_RECUSA_COM_CAUSAS = 'Título do conflito';

/** A área geral esperada para `recusaComCausas`: cada causa sem lugar uma vez só, na ordem da API. */
export const TEXTO_DAS_CAUSAS_SEM_LUGAR =
  'Item inválido. Campo desconhecido inválido. A operação está bloqueada.';

/**
 * Corpo de uma recusa da API com causas: duas do campo dado, as que a tela não tem onde marcar e
 * a sem campo repetida. O status fica com quem responde.
 */
export function recusaComCausas(campo: string, code = 'uniplus.configuracao.conflito') {
  return {
    code,
    title: TITULO_DA_RECUSA_COM_CAUSAS,
    traceId: 'trace-409',
    errors: [...duasCausasDoCampo(campo), ...CAUSAS_SEM_LUGAR_NA_TELA, CAUSAS_SEM_LUGAR_NA_TELA[2]],
  };
}

/** Uma falha do servidor (503) que traz uma causa de campo, que a tela não deve marcar. */
export function falhaDoServidorComCausa(field: string) {
  return {
    code: 'uniplus.servico_indisponivel',
    title: TITULO_DA_FALHA_DO_SERVIDOR,
    traceId: 'trace-503',
    errors: [{ field, code: 'causa_do_servidor', message: 'Causa que a tela não marca.' }],
  };
}

/** O título da falha de `falhaDoServidorComCausa`, que é o texto geral esperado na tela. */
export const TITULO_DA_FALHA_DO_SERVIDOR = 'Serviço indisponível';

/** O corpo da recusa de pedido ainda em processamento, no formato da API. */
export const CORPO_DO_PEDIDO_EM_PROCESSAMENTO = {
  code: PEDIDO_EM_PROCESSAMENTO,
  title: 'Pedido em processamento',
  traceId: 'trace-409',
};

/** Os passos da tela que o reenvio depois de um pedido em processamento percorre. */
export interface PassosDoReenvio {
  /** Abre o registro e preenche o que o envio pede. */
  abrir(): Promise<unknown>;
  /** Abre o mesmo registro de novo, sem preencher nada. */
  reabrir(): Promise<unknown>;
  enviar(): Promise<TestRequest>;
  responderEmProcessamento(requisicao: TestRequest): Promise<unknown>;
  fechar(): Promise<unknown>;
}

/** O que o reenvio depois do pedido em processamento mostra: as duas chaves e os corpos. */
export interface ReenvioDepoisDoProcessamento {
  readonly primeiroCorpo: unknown;
  readonly primeiraChave: string | null;
  readonly segundaChave: string | null;
  readonly reenvio: TestRequest;
}

/** Envia, recebe "em processamento", fecha, reabre o mesmo registro e envia de novo. */
export async function reenviarDepoisDoProcessamento(
  passos: PassosDoReenvio,
): Promise<ReenvioDepoisDoProcessamento> {
  await passos.abrir();
  const primeira = await passos.enviar();
  await passos.responderEmProcessamento(primeira);
  await passos.fechar();
  await passos.reabrir();
  return resultadoDoReenvio(primeira, await passos.enviar());
}

function resultadoDoReenvio(
  primeira: TestRequest,
  reenvio: TestRequest,
): ReenvioDepoisDoProcessamento {
  const chaveDe = (requisicao: TestRequest) => requisicao.request.headers.get('Idempotency-Key');
  return {
    primeiroCorpo: primeira.request.body,
    primeiraChave: chaveDe(primeira),
    segundaChave: chaveDe(reenvio),
    reenvio,
  };
}
