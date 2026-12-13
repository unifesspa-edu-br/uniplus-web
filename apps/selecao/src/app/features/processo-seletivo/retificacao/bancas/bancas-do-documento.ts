import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export function bancasDoDocumento(
  documento: Pick<DocumentoDaConfiguracao, 'etapas' | 'cronograma'> | null,
) {
  return [
    ...(documento?.cronograma?.fases ?? []).flatMap((fase) => fase.bancasRequeridas ?? []),
    ...(documento?.etapas ?? []).flatMap((etapa) => etapa.bancas ?? []),
  ];
}
