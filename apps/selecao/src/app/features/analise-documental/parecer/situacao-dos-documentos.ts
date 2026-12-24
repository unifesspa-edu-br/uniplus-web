import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import { porPessoa } from '../cadastro/documento-do-cadastro';
import type { DocumentoDoParecer } from './documento-do-parecer';
import type { ValoresDoParecer } from './formulario-do-parecer';

export type SituacaoDoDocumento = 'pendente' | 'aceito' | 'nao-aceito';

const GRUPOS_DOS_DOCUMENTOS: readonly {
  readonly situacao: SituacaoDoDocumento;
  readonly titulo: string;
}[] = [
  { situacao: 'pendente', titulo: 'Ainda não analisados' },
  { situacao: 'aceito', titulo: 'Aceitos' },
  { situacao: 'nao-aceito', titulo: 'Não aceitos' },
];

export function situacaoDoDocumento(
  itemId: string,
  valores: ValoresDoParecer,
): SituacaoDoDocumento {
  const resultado = valores.documentos[itemId]?.resultado;
  if (!resultado) return 'pendente';
  return resultado === ResultadoDoDocumentoCodigo.ACEITO ? 'aceito' : 'nao-aceito';
}

export function todosAceitos(
  documentos: readonly DocumentoDoParecer[],
  valores: ValoresDoParecer,
): boolean {
  return (
    documentos.length > 0 &&
    documentos.every(({ itemId }) => situacaoDoDocumento(itemId, valores) === 'aceito')
  );
}

/** Quantos documentos faltam decidir; vazio quando nenhum. O resultado quem calcula é a API. */
export function documentosADecidir(
  documentos: readonly DocumentoDoParecer[],
  valores: ValoresDoParecer,
): string {
  const faltam = documentos.filter(
    ({ itemId }) => situacaoDoDocumento(itemId, valores) === 'pendente',
  ).length;
  if (faltam === 0) return '';
  return faltam === 1 ? 'Falta decidir 1 documento.' : `Falta decidir ${faltam} documentos.`;
}

export type LinhaDosDocumentos =
  | { readonly tipo: 'situacao'; readonly chave: string; readonly texto: string }
  | { readonly tipo: 'pessoa'; readonly chave: string; readonly texto: string }
  | { readonly tipo: 'documento'; readonly chave: string; readonly documento: DocumentoDoParecer };

/**
 * Os títulos e os documentos em uma sequência só, para o documento que muda de grupo ser movido na
 * tela em vez de recriado: o que foi digitado nele continua lá.
 */
export function linhasPorSituacao(
  documentos: readonly DocumentoDoParecer[],
  valores: ValoresDoParecer,
): readonly LinhaDosDocumentos[] {
  return GRUPOS_DOS_DOCUMENTOS.flatMap(({ situacao, titulo }) => {
    const doGrupo = documentos.filter(
      ({ itemId }) => situacaoDoDocumento(itemId, valores) === situacao,
    );
    const texto = `${titulo} (${doGrupo.length})`;
    return [
      { tipo: 'situacao', chave: situacao, texto } as const,
      ...linhasDoGrupo(situacao, doGrupo),
    ];
  });
}

function linhasDoGrupo(
  situacao: SituacaoDoDocumento,
  documentos: readonly DocumentoDoParecer[],
): readonly LinhaDosDocumentos[] {
  return porPessoa(documentos).flatMap((grupo) => [
    { tipo: 'pessoa', chave: `${situacao}:${grupo.id}`, texto: grupo.rotulo } as const,
    ...grupo.documentos.map(
      (documento) => ({ tipo: 'documento', chave: documento.itemId, documento }) as const,
    ),
  ]);
}

export function tituloDoGrupo(situacao: SituacaoDoDocumento): string {
  return GRUPOS_DOS_DOCUMENTOS.find((grupo) => grupo.situacao === situacao)?.titulo ?? '';
}
