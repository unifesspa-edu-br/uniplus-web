import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';

import { DistribuicaoDeVagas } from '../../processo-seletivo.models';

export const CODIGO_MODALIDADE_PADRAO = 'AC_I';

export function regrasDoPreenchimento(
  ofertas: readonly DistribuicaoDeVagas[],
): readonly RegraCatalogoDto[] {
  const codigos = ofertas.length
    ? [...new Set(ofertas.flatMap((oferta) => oferta.modalidades.map((m) => m.codigo)))]
    : [CODIGO_MODALIDADE_PADRAO];
  return [
    regra(TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, codigos),
    regra(TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO, codigos),
  ];
}

function regra(tipo: TipoRegraCodigo, codigos: string[]): RegraCatalogoDto {
  return {
    codigo: tipo,
    versao: '1',
    tipo: { codigo: tipo, rotulo: '' },
    declaracaoDaRegra: {},
    invariantes: {},
    baseLegal: '',
    hash: '',
    modalidadesAdmitidas: codigos,
    ramoDaDistribuicao: null,
    ordemDeOcupacao: codigos,
    quadroDeRemanejamento: codigos.map((modalidadeCodigo) => ({ modalidadeCodigo, destinos: [] })),
  };
}
