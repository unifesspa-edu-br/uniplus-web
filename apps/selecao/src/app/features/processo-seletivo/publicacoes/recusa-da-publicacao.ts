import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import { campoDoServidor, type CampoDoFormulario } from './campos-da-publicacao';
import { campoVisivel, type ExigenciasDoFormulario } from './formulario-da-publicacao';

export const MENSAGEM_DA_PUBLICACAO_INCONCLUSIVA =
  'Não foi possível saber se o documento foi publicado. Confira a lista de documentos; se ele não aparecer, publique de novo: o pedido é o mesmo e não se repete.';

/** Para onde vai cada causa da recusa: a mensagem do campo da tela ou o resumo da recusa. */
export interface RecusaDaPublicacao {
  /** O resumo: o motivo (quando cabe), as causas gerais e as de campo que a tela não mostra. */
  readonly mensagens: readonly string[];
  /** As mensagens do servidor para cada campo visível que ele recusou, todas. */
  readonly dosCampos: ReadonlyMap<CampoDoFormulario, readonly string[]>;
}

/** O que a tela sabe da recusa além das causas: a frase, os campos que mostra e se foi inconclusiva. */
export interface ContextoDaRecusa {
  /** A frase da recusa: só entra quando ela não traz causas, em qualquer status. */
  readonly motivo: string;
  readonly exigencias: ExigenciasDoFormulario;
  /** A resposta se perdeu: não se sabe se o documento foi publicado. */
  readonly inconclusiva: boolean;
  /** A frase da resposta perdida, onde não há lista de documentos a conferir. */
  readonly semConfirmacao?: string;
}

/**
 * Separa as causas da recusa entre os campos visíveis do formulário e o resumo, sem perder nem
 * repetir nenhuma. A causa geral e a de campo que a tela não mostra vão ao resumo, na ordem da
 * API; com campo e sem campo são causas diferentes. Na falha do servidor (5xx) as causas são
 * ignoradas e o resumo traz só o motivo.
 */
export function distribuirRecusaDaPublicacao(
  problema: Pick<ProblemDetails, 'status' | 'errors'>,
  contexto: ContextoDaRecusa,
): RecusaDaPublicacao {
  // As causas de uma falha do servidor (5xx) não marcam campo nem ocupam o resumo: fica o motivo.
  const causas = problema.status >= 500 ? [] : (problema.errors ?? []);
  const { dosCampos, semLugar } = repartir(causas, contexto.exigencias);
  const mensagens = [
    ...(causas.length === 0 ? [contexto.motivo] : []),
    ...semLugar.map((causa) => causa.message),
    ...daRespostaPerdida(contexto),
  ];
  return { mensagens, dosCampos: mensagensPorCampo(dosCampos) };
}

function daRespostaPerdida({ inconclusiva, semConfirmacao }: ContextoDaRecusa): string[] {
  return inconclusiva ? [semConfirmacao ?? MENSAGEM_DA_PUBLICACAO_INCONCLUSIVA] : [];
}

function mensagensPorCampo(
  dosCampos: ReadonlyMap<CampoDoFormulario, readonly ProblemValidationError[]>,
): ReadonlyMap<CampoDoFormulario, readonly string[]> {
  return new Map([...dosCampos].map(([campo, causas]) => [campo, causas.map((c) => c.message)]));
}

function repartir(causas: readonly ProblemValidationError[], exigencias: ExigenciasDoFormulario) {
  const dosCampos = new Map<CampoDoFormulario, ProblemValidationError[]>();
  const semLugar: ProblemValidationError[] = [];
  for (const causa of causas) {
    const campo = causa.field ? campoDoServidor(causa.field) : null;
    const visivel = campo !== null && campoVisivel(exigencias, campo);
    incluirSemRepetir(visivel ? listaDoCampo(dosCampos, campo) : semLugar, causa);
  }
  return { dosCampos, semLugar };
}

function listaDoCampo(
  dosCampos: Map<CampoDoFormulario, ProblemValidationError[]>,
  campo: CampoDoFormulario,
): ProblemValidationError[] {
  const lista = dosCampos.get(campo) ?? [];
  dosCampos.set(campo, lista);
  return lista;
}

/**
 * A causa igual a uma anterior (mesmo campo, código e mensagem) entra uma vez só. O campo vazio e
 * o ausente são o mesmo: a causa sem campo.
 */
function incluirSemRepetir(lista: ProblemValidationError[], causa: ProblemValidationError): void {
  const repetida = lista.some(
    (outra) =>
      (outra.field || '') === (causa.field || '') &&
      outra.code === causa.code &&
      outra.message === causa.message,
  );
  if (!repetida) lista.push(causa);
}
