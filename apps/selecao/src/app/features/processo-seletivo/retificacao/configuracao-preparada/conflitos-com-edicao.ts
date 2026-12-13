import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

type Documento = DocumentoDaConfiguracao;

function chaves(documento: Documento): string[][] {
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

export function conflitosComEdicao(
  base: Documento,
  edicao: Documento,
  preparada: Documento,
): string[] {
  const publicadas = chaves(base);
  const editadas = chaves(edicao);
  return chaves(preparada).flatMap((grupo, indice) =>
    grupo
      .filter((chave) => editadas[indice].includes(chave) && !publicadas[indice].includes(chave))
      .map(() => 'O documento contém chave em conflito com a edição.'),
  );
}
