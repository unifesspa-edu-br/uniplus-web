import type {
  AnexoDoEditalDto,
  DefinirAnexosDoEditalRequest,
  DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

import { estadoPelaSituacao } from '../situacao-do-documento-a-publicar';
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

/** O PUT descreve todos os documentos guardados, inclusive os ainda não confirmados. */
export function pedidoDaListaDeAnexos(
  anexos: readonly AnexoDoEdital[],
): DefinirAnexosDoEditalRequest {
  return {
    anexos: anexos.flatMap((anexo) =>
      anexo.noServidor && anexo.documentoAPublicarId
        ? [{ documentoId: anexo.documentoAPublicarId, nome: anexo.nome.trim() }]
        : [],
    ),
  };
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
