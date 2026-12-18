import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { assinantesQueViajam } from '../wizard/passos/cronograma/assinantes-da-fase';
import { faseRecemAcrescentada } from '../wizard/passos/cronograma/cronograma-form';
import type { FaseDoCronograma } from '../wizard/processo-seletivo.models';

type FaseDoDocumento = NonNullable<
  NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']
>[number];

export function fasesDoDocumento(
  fases: readonly FaseDoDocumento[],
  catalogo: readonly TipoFaseDto[],
): { fases: FaseDoCronograma[]; codigosDesconhecidos: string[] } {
  const tipos = new Map(catalogo.map((tipo) => [tipo.codigo, tipo]));
  const convertidas: FaseDoCronograma[] = [];
  const desconhecidos = new Set<string>();
  fases.forEach((fase, indice) => {
    const tipo = tipos.get(fase.tipoFaseCodigo);
    if (tipo) convertidas.push(converterFase(fase, tipo, indice));
    else desconhecidos.add(fase.tipoFaseCodigo);
  });
  return { fases: desconhecidos.size ? [] : convertidas, codigosDesconhecidos: [...desconhecidos] };
}

function converterFase(fase: FaseDoDocumento, tipo: TipoFaseDto, indice: number): FaseDoCronograma {
  return {
    ...identificacaoDaFase(tipo, indice),
    inicio: fase.inicio ?? null,
    fim: fase.fim ?? null,
    ...assinantesQueViajam(fase.assinantes),
  };
}

function identificacaoDaFase(tipo: TipoFaseDto, indice: number): FaseDoCronograma {
  return faseRecemAcrescentada({
    tipoFaseId: tipo.id,
    codigo: tipo.codigo,
    ordem: indice + 1,
    unidadeResponsavelId: null,
  });
}
