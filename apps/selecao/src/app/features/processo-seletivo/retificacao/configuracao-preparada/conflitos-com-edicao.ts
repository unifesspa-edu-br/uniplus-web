import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { Inclusoes } from './partes-incorporadas';

type Documento = DocumentoDaConfiguracao;

function chaves(documento: Partial<Documento>): string[][] {
  return [
    (documento.cronograma?.fases ?? []).map((item) => item.chave),
    (documento.etapas ?? []).map((item) => item.chave),
    (documento.formularios ?? []).map((item) => item.codigo),
    (documento.documentosExigidos?.exigencias ?? []).map((item) => item.chave),
    [
      ...(documento.cronograma?.fases ?? []).flatMap((item) => item.bancasRequeridas ?? []),
      ...(documento.etapas ?? []).flatMap((item) => item.bancas ?? []),
    ].map((item) => item.chave),
  ];
}

function chavesDasInclusoes(inclusoes: Inclusoes): string[][] {
  return chaves({
    cronograma: { fases: inclusoes.fases },
    etapas: inclusoes.etapas,
    formularios: inclusoes.formularios,
    documentosExigidos: { exigencias: inclusoes.exigencias },
  });
}

export function conflitosComEdicao(
  base: Documento,
  edicao: Documento,
  inclusoes: Inclusoes,
): string[] {
  const publicadas = chaves(base);
  const editadas = chaves(edicao);
  return chavesDasInclusoes(inclusoes).flatMap((grupo, indice) =>
    grupo
      .filter((chave) => editadas[indice].includes(chave) && !publicadas[indice].includes(chave))
      .map(() => 'O documento contém chave em conflito com a edição.'),
  );
}
