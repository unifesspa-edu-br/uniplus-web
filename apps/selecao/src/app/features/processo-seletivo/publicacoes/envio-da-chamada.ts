import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { corpoComumDoAto } from '@uniplus/shared-data/envio-de-documentos';
import type {
  DocumentoDoResultadoDto,
  PublicarResultadoDaChamadaRequest,
} from '@uniplus/shared-data/selecao';
import type { EnvioDaPublicacao, OrigemDoEnvio } from './envio-da-publicacao';
import type { ModoDaChamada } from './modo-da-publicacao';

/** A recusa de permissão fica no formulário, sem levar a pessoa à página de acesso negado. */
export function envioDaChamada(
  { api, valores }: OrigemDoEnvio,
  modo: ModoDaChamada,
  documentoPrincipalId: string,
): EnvioDaPublicacao {
  const pedido = pedidoDaChamada(valores, modo, documentoPrincipalId);
  return {
    pedido,
    enviar: (contexto) => {
      const semDesvio = contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
      return api.publicarChamada(modo.chamada, pedido, semDesvio);
    },
  };
}

/** O resultado da chamada não declara quem assina: os nomes vêm da lista fechada. */
function pedidoDaChamada(
  valores: OrigemDoEnvio['valores'],
  { lista }: ModoDaChamada,
  documentoPrincipalId: string,
): PublicarResultadoDaChamadaRequest {
  const { numero, dataDoAto } = corpoComumDoAto(valores, documentoPrincipalId, []);
  return {
    numero,
    dataDoAto,
    documentoPrincipalId,
    documentoDoResultadoId: lista.id,
    arquivosAssinados: assinadosDa(lista),
    politicaDeDivulgacaoConfirmada: valores.politicaDeDivulgacaoConfirmada,
  };
}

/** O assinado confirmado de cada arquivo da lista, como vai no pedido. */
export function assinadosDa({ arquivos }: DocumentoDoResultadoDto) {
  return arquivos.flatMap(({ id, assinadoConfirmado }) =>
    assinadoConfirmado ? [{ arquivoId: id, assinadoId: assinadoConfirmado.id }] : [],
  );
}
