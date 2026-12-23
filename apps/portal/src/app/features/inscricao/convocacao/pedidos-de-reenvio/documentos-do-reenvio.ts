import type { DocumentosDaInscricaoDto } from '@uniplus/shared-data/selecao';
import {
  type ArquivoEnviado,
  type DocumentosAvaliados,
  type EnvioDeDocumentos,
  chaveDaExigencia,
  formatosDaExigencia,
  situacoesEArquivosDosDocumentos,
} from '@uniplus/shared-inscricao/formulario';

import { apresentarDocumentos } from '../../formulario/documentos-da-avaliacao';
import type { ItemNaTela } from './pedidos-por-formulario';

type DocumentoAvaliado = DocumentosAvaliados['fases'][number]['documentos'][number];

/** Um documento do formulário, com as regras do envio e os arquivos que o servidor tem dele. */
export interface DocumentoDoReenvio {
  readonly formatos: ReturnType<typeof formatosDaExigencia>;
  readonly tamanhoMaximoBytes: number;
  readonly quantidadeMinima: number;
  readonly arquivos: readonly ArquivoEnviado[];
  /** Há arquivo anexado depois do último envio, já conferido ou ainda em verificação. */
  readonly temArquivoNovo: boolean;
  readonly novoEmVerificacao: boolean;
}

export type DocumentosDoReenvio = ReadonlyMap<string, DocumentoDoReenvio>;

/** O que o formulário aberto dá a cada item pedido para reenviar o documento. */
export interface FormularioDoReenvio {
  readonly envio: EnvioDeDocumentos;
  readonly documentos: DocumentosDoReenvio;
  /** Falso enquanto um reenvio corre ou espera confirmação: anexar mudaria a versão que ele leva. */
  readonly podeAnexar: boolean;
  /** Os itens cujo arquivo anexado ficou sem reenvio e já não se pode reenviar. */
  readonly comArquivoSemReenvio: ReadonlySet<string>;
}

/** Os documentos do formulário pela exigência e pela pessoa da família. */
export function documentosDoReenvio(lidos: DocumentosDaInscricaoDto): DocumentosDoReenvio {
  const documentos = apresentarDocumentos(lidos).fases.flatMap((fase) => fase.documentos);
  return new Map(
    documentos.map((documento) => [chaveDaExigencia(documento), doReenvio(documento)]),
  );
}

function doReenvio(documento: DocumentoAvaliado): DocumentoDoReenvio {
  const { formatosAceitos, tamanhoMaximoBytes, quantidadeMinima } = documento;
  const { arquivos } = situacoesEArquivosDosDocumentos([documento]);
  const novos = arquivos.filter(contaComoNovo);
  return {
    formatos: formatosDaExigencia(formatosAceitos),
    tamanhoMaximoBytes,
    quantidadeMinima,
    arquivos,
    temArquivoNovo: novos.length > 0,
    novoEmVerificacao: novos.some(emVerificacao),
  };
}

/** Nulo quando o item não se reenvia; indefinido quando o formulário já não mostra o documento. */
export function documentoDoItem(
  { documentoAReenviar }: ItemNaTela,
  documentos: DocumentosDoReenvio,
): DocumentoDoReenvio | null | undefined {
  if (documentoAReenviar === null) return null;
  return documentos.get(chaveDaExigencia(documentoAReenviar));
}

/**
 * Os itens que acabaram com um arquivo anexado e não reenviado. O arquivo do documento que outro item
 * ainda pede não se perdeu: vale o reenvio por esse outro.
 */
export function itensComArquivoSemReenvio(
  itens: readonly ItemNaTela[],
  documentos: DocumentosDoReenvio,
): ReadonlySet<string> {
  const aindaPedidos = new Set(
    itens.flatMap(({ documentoAReenviar: d }) => (d ? [chaveDaExigencia(d)] : [])),
  );
  const perdidos = itens.filter(({ documentoSemReenvio }) => {
    const chave = documentoSemReenvio && chaveDaExigencia(documentoSemReenvio);
    return chave && !aindaPedidos.has(chave) && documentos.get(chave)?.temArquivoNovo;
  });
  return new Set(perdidos.map((item) => item.itemDoPedidoId));
}

/** Basta um arquivo novo: só retirar o anterior não reenvia nada, e o recusado não vale. */
function contaComoNovo(arquivo: ArquivoEnviado): boolean {
  const { daCorrecaoPendente, retiradoNaCorrecaoPendente, situacao } = arquivo;
  if (!daCorrecaoPendente || retiradoNaCorrecaoPendente) return false;
  return situacao === 'VERIFICADO' || emVerificacao(arquivo);
}

function emVerificacao({ situacao }: ArquivoEnviado): boolean {
  return situacao === 'EM_VERIFICACAO';
}
