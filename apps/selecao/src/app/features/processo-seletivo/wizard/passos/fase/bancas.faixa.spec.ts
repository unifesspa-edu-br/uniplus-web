import { describe, it } from 'vitest';
import {
  ATO_INDIVIDUAL,
  REGRA_COM_FAIXA,
  conferirDica,
} from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { usarFase, type ContextoDaFase } from './fase-passo.testing';
import { fase, ID_BANCA_HETERO } from './fase.testing';

describe('Titulares da banca da fase', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => {
    tela = contexto;
  });

  function bancaComRegra(temFaixa: boolean) {
    const regraDeDeliberacao = temFaixa ? REGRA_COM_FAIXA : ATO_INDIVIDUAL;
    return {
      id: null,
      identificadorLocal: 'banca-teste',
      copiaDoTipo: null,
      tipoBancaId: ID_BANCA_HETERO,
      categoriasDocumentoIds: [],
      consequenciaDaAusencia: null,
      regraDeDeliberacao,
    };
  }

  function montarBanca(temFaixa: boolean): void {
    tela.comCronograma(fase({ bancasRequeridas: [bancaComRegra(temFaixa)] }));
  }

  it.each([
    ['mostra e descreve a faixa de titulares', true],
    ['não mostra dica para número fixo', false],
  ])('%s', (_descricao, temFaixa) => {
    montarBanca(temFaixa);
    conferirDica(tela.nativo, temFaixa);
  });
});
