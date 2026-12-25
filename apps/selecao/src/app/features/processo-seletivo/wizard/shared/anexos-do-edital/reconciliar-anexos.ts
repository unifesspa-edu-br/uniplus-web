import type {
  AnexoDoEditalDto,
  DefinirAnexosDoEditalRequest,
  DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { estadoPelaSituacao } from '@uniplus/shared-data/envio-de-documentos';

import type { AnexoDoEdital } from '../../processo-seletivo.models';

type EstadoDoEnvio = Pick<
  AnexoDoEdital,
  'fase' | 'progress' | 'mensagem' | 'etag' | 'confirmacaoIndefinida' | 'envioEmAberto'
>;

export function reconciliarAnexos(
  recebidos: readonly AnexoDoEditalDto[],
  atuais: readonly AnexoDoEdital[],
  documentos: readonly DocumentoAPublicarDto[],
): AnexoDoEdital[] {
  const guardados = recebidos.map((anexo) => {
    const atual = atuais.find((item) => item.documentoAPublicarId === anexo.documentoId);
    const mensagem = documentos.find((item) => item.id === anexo.documentoId)?.mensagem;
    return reconciliarAnexo(anexo, atual, mensagem ?? undefined);
  });
  return guardados.concat(enviosSemCorrespondencia(atuais, recebidos));
}

function enviosSemCorrespondencia(
  atuais: readonly AnexoDoEdital[],
  recebidos: readonly AnexoDoEditalDto[],
): AnexoDoEdital[] {
  return atuais.filter(
    (anexo) =>
      anexo.envioEmAberto &&
      !recebidos.some((item) => item.documentoId === anexo.documentoAPublicarId),
  );
}

function reconciliarAnexo(
  recebido: AnexoDoEditalDto,
  atual: AnexoDoEdital | undefined,
  mensagem: string | undefined,
): AnexoDoEdital {
  return {
    ...atual,
    id: atual?.id ?? recebido.documentoId,
    documentoAPublicarId: recebido.documentoId,
    nomeArquivo: recebido.nomeArquivo,
    nome: atual?.noServidor && atual.nome !== atual.noServidor.nome ? atual.nome : recebido.nome,
    noServidor: { nome: recebido.nome, formato: recebido.formato, situacao: recebido.situacao },
    ...estadoDoEnvio(recebido, atual, mensagem),
  };
}

function estadoDoEnvio(
  recebido: AnexoDoEditalDto,
  atual: AnexoDoEdital | undefined,
  mensagem: string | undefined,
): EstadoDoEnvio {
  if (atual?.envioEmAberto && recebido.situacao.codigo === 'PENDENTE') {
    const { fase, progress, mensagem, etag, confirmacaoIndefinida, envioEmAberto } = atual;
    return { fase, progress, mensagem, etag, confirmacaoIndefinida, envioEmAberto };
  }
  return estadoGuardado(recebido, mensagem ?? mensagemAnterior(recebido, atual));
}

function mensagemAnterior(recebido: AnexoDoEditalDto, atual: AnexoDoEdital | undefined) {
  return atual?.noServidor?.situacao.codigo === recebido.situacao.codigo
    ? atual.mensagem
    : undefined;
}

function estadoGuardado(recebido: AnexoDoEditalDto, mensagem: string | undefined): EstadoDoEnvio {
  return {
    ...estadoPelaSituacao({ status: recebido.situacao, mensagem: mensagem ?? null }),
    envioEmAberto: false,
  };
}

/** Identifica mudanças que a pessoa perderia ao sair da página. */
export function anexoNaoGuardado(anexo: AnexoDoEdital): boolean {
  return !!anexo.envioEmAberto || !anexo.noServidor || anexo.nome !== anexo.noServidor.nome;
}

type AnexoGuardado = AnexoDoEdital & {
  noServidor: NonNullable<AnexoDoEdital['noServidor']>;
  documentoAPublicarId: string;
};

export function anexosGuardados(anexos: readonly AnexoDoEdital[]): AnexoGuardado[] {
  return anexos.filter(
    (anexo): anexo is AnexoGuardado => !!anexo.noServidor && !!anexo.documentoAPublicarId,
  );
}

/** O PUT descreve todos os documentos guardados, inclusive os ainda não confirmados. */
export function pedidoDaListaDeAnexos(
  anexos: readonly AnexoDoEdital[],
): DefinirAnexosDoEditalRequest {
  return {
    anexos: anexosGuardados(anexos).map((anexo) => ({
      documentoId: anexo.documentoAPublicarId,
      nome: anexo.nome.trim(),
    })),
  };
}

export type Deslocamento = -1 | 1;

/** Os anexos guardados com o escolhido uma posição acima ou abaixo; `null` quando não há para onde. */
export function trocarPosicao(
  anexos: readonly AnexoDoEdital[],
  id: string,
  deslocamento: Deslocamento,
): AnexoGuardado[] | null {
  const guardados = anexosGuardados(anexos);
  const origem = guardados.findIndex((anexo) => anexo.id === id);
  const destino = origem + deslocamento;
  if (origem < 0 || destino < 0 || destino >= guardados.length) return null;
  [guardados[origem], guardados[destino]] = [guardados[destino], guardados[origem]];
  return guardados;
}

/** Trocar a ordem não grava nome ainda pendente: cada anexo segue com o nome que o servidor tem. */
export function pedidoDaNovaOrdem(
  ordenados: readonly AnexoDoEdital[],
): DefinirAnexosDoEditalRequest {
  return pedidoDaListaDeAnexos(
    ordenados.map((anexo) => ({ ...anexo, nome: anexo.noServidor?.nome ?? anexo.nome })),
  );
}

/** Aplica a resposta sem substituir um nome digitado depois da montagem do pedido. */
export function aplicarRespostaDaLista(
  recebidos: readonly AnexoDoEditalDto[],
  atuais: readonly AnexoDoEdital[],
  enviados: readonly AnexoDoEdital[],
): AnexoDoEdital[] {
  return reconciliarAnexos(recebidos, atuais, []).map((anexo) => {
    const atual = atuais.find((item) => item.id === anexo.id);
    const enviado = enviados.find((item) => item.id === anexo.id);
    if (!atual || !enviado) return anexo;
    return {
      ...anexo,
      nome: atual.nome === enviado.nome ? (anexo.noServidor?.nome ?? anexo.nome) : atual.nome,
    };
  });
}

export function mesmaOrdemDosAnexos(
  anexos: readonly AnexoDoEdital[],
  ids: readonly string[],
): boolean {
  const guardados = anexosGuardados(anexos);
  return (
    guardados.length === ids.length && ids.every((id, posicao) => guardados[posicao]?.id === id)
  );
}

/** Compara a lista em tela com a leitura mais recente antes da publicação. */
export function mesmaListaGuardada(
  atuais: readonly AnexoDoEdital[],
  recebidos: readonly AnexoDoEditalDto[],
): boolean {
  return (
    atuais.length === recebidos.length &&
    atuais.every((atual, indice) => mesmoAnexoGuardado(atual, recebidos[indice]))
  );
}

function mesmoAnexoGuardado(atual: AnexoDoEdital, recebido: AnexoDoEditalDto): boolean {
  return (
    atual.documentoAPublicarId === recebido.documentoId &&
    atual.nome === recebido.nome &&
    atual.noServidor?.situacao.codigo === recebido.situacao.codigo
  );
}
