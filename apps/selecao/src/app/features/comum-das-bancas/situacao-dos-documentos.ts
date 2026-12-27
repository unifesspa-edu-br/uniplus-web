import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import type { DocumentoADecidir } from './documento-a-decidir';
import type { ValoresDosDocumentos } from './formulario-do-documento';
import { porPessoa } from './por-pessoa';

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
  valores: ValoresDosDocumentos,
): SituacaoDoDocumento {
  const resultado = valores[itemId]?.resultado;
  if (!resultado) return 'pendente';
  return resultado === ResultadoDoDocumentoCodigo.ACEITO ? 'aceito' : 'nao-aceito';
}

export function todosAceitos(
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDosDocumentos,
): boolean {
  return (
    documentos.length > 0 &&
    documentos.every(({ itemId }) => situacaoDoDocumento(itemId, valores) === 'aceito')
  );
}

/** Quantos documentos faltam decidir; vazio quando nenhum. O resultado quem calcula é a API. */
export function documentosADecidir(
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDosDocumentos,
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
  | { readonly tipo: 'documento'; readonly chave: string; readonly documento: DocumentoADecidir };

/**
 * Os títulos e os documentos em uma sequência só, para o documento que muda de grupo ser movido na
 * tela em vez de recriado: o que foi digitado nele continua lá.
 */
export function linhasPorSituacao(
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDosDocumentos,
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
  documentos: readonly DocumentoADecidir[],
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
