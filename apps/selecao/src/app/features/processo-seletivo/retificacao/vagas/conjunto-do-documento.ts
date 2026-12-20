import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export interface ReferenciaDeDistribuicao {
  readonly codigo: string;
  readonly versao: string;
}

export function modalidadesDoDocumento(documento: DocumentoDaConfiguracao): string[] {
  return [
    ...new Set(
      (documento.distribuicaoVagas ?? []).flatMap((oferta) =>
        (oferta.modalidades ?? []).map((modalidade) => modalidade.codigo),
      ),
    ),
  ];
}

export function regrasDeDistribuicaoDoDocumento(
  documento: DocumentoDaConfiguracao,
): ReferenciaDeDistribuicao[] {
  const referencias: ReferenciaDeDistribuicao[] = [];
  for (const oferta of documento.distribuicaoVagas ?? []) {
    const regra = oferta.regraDistribuicao;
    if (!regra?.codigo || !regra.versao) continue;
    if (!referencias.some((r) => r.codigo === regra.codigo && r.versao === regra.versao)) {
      referencias.push({ codigo: regra.codigo, versao: regra.versao });
    }
  }
  return referencias;
}
