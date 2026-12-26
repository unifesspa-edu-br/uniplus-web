import { LIMITE_DE_ANEXOS, recusaDoNomeDoAnexo } from '@uniplus/shared-data/envio-de-documentos';
import type { ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { haRecusaAtiva, type RecusaOrdenada } from '../recusas/ordem-das-recusas';

export function envioEmAndamento({ fase }: AnexoDoEdital): boolean {
  return fase === 'iniciando' || fase === 'enviando' || fase === 'confirmando';
}

/** A fase que a lista de envio mostra: `encerrado` é o anexo que só resta retirar. */
export function faseDoItem(anexo: AnexoDoEdital): ArquivoEmEnvio['fase'] {
  const codigo = anexo.noServidor?.situacao.codigo;
  return codigo === 'RECUSADO' ||
    codigo === 'REENVIO_NECESSARIO' ||
    (codigo === 'PENDENTE' && !anexo.envioEmAberto)
    ? 'encerrado'
    : anexo.fase;
}

export function excessoDeAnexos(quantidade: number): string | null {
  return quantidade > LIMITE_DE_ANEXOS
    ? `O edital aceita no máximo ${LIMITE_DE_ANEXOS} anexos.`
    : null;
}

/** O anexo que o servidor já selou: só ele pode ser publicado. */
export function anexoConfirmado(anexo: AnexoDoEdital): boolean {
  return anexo.fase === 'confirmado' && anexo.documentoAPublicarId !== undefined;
}

const ANEXO_NAO_ENVIADO_POR_COMPLETO =
  'Há anexo do edital que ainda não foi confirmado. Aguarde o envio e a verificação, ou retire o anexo antes de publicar.';

/**
 * O que impede de publicar por causa dos anexos. Cada recusa é a que o servidor faria, dita antes
 * de o operador confirmar o único clique do wizard que não se desfaz.
 */
export function mensagensDosAnexos(anexos: readonly AnexoDoEdital[]): string[] {
  const excesso = excessoDeAnexos(anexos.length);
  return [
    ...(excesso ? [excesso] : []),
    ...(anexos.some((anexo) => !anexoConfirmado(anexo)) ? [ANEXO_NAO_ENVIADO_POR_COMPLETO] : []),
    ...anexos.filter(anexoConfirmado).flatMap(recusaDoNomeComoMensagem),
  ];
}

function recusaDoNomeComoMensagem(anexo: AnexoDoEdital): string[] {
  const recusa = recusaDoNomeDoAnexo(anexo.nome, anexo.nomeArquivo);
  return recusa === null ? [] : [`Anexo ${anexo.nomeArquivo}: ${recusa}`];
}

/** O que a tela diz do nome de um anexo: as recusas do servidor a ele e a ligação com o campo. */
export interface EstadoDoNomeDoAnexo {
  /** Por que o nome não serviria, dito enquanto se digita, não só ao publicar; `null` quando serve. */
  readonly erro: string | null;
  readonly recusas: readonly RecusaOrdenada[];
  readonly invalido: boolean;
  readonly descritoPor: string | null;
}

export function estadoDoNomeDoAnexo(
  { id, nome, nomeArquivo }: AnexoDoEdital,
  recusas: readonly RecusaOrdenada[],
  motivo: string | null = null,
): EstadoDoNomeDoAnexo {
  const erroLocal = recusaDoNomeDoAnexo(nome, nomeArquivo);
  return {
    erro: erroLocal,
    recusas,
    invalido: erroLocal !== null || haRecusaAtiva(recusas),
    descritoPor: idsDoNome(id, erroLocal !== null, recusas.length > 0, motivo),
  };
}

function idsDoNome(
  id: string,
  comErro: boolean,
  comRecusa: boolean,
  motivo: string | null,
): string | null {
  return idsDeDescricao(
    `anexo-nome-dica-${id}`,
    comErro ? `anexo-nome-erro-${id}` : null,
    comRecusa ? `anexo-nome-recusa-${id}` : null,
    motivo,
  );
}

export function campoDoAnexo(campo: string): { posicao: number; resto: string } | null {
  const partes = /^anexos\[(\d+)\](.*)$/.exec(campo);
  return partes ? { posicao: Number(partes[1]), resto: partes[2] } : null;
}
