import type { ModoDeDeliberacao } from '@uniplus/shared-data/selecao';

const modoAtoIndividual = {
  codigo: 'ATO_INDIVIDUAL' as ModoDeDeliberacao.ATO_INDIVIDUAL,
  rotulo: 'Ato individual',
};

export function regraComFaixaDeTitulares() {
  return {
    modo: modoAtoIndividual,
    integrantes: null,
    faixaDeIntegrantes: { minimo: 2, maximo: 4 },
    temVicePresidente: false,
    suplentes: 0,
    quorum: null,
    criterio: null,
    desempate: null,
    encerramento: null,
    semUnanimidade: null,
  };
}
