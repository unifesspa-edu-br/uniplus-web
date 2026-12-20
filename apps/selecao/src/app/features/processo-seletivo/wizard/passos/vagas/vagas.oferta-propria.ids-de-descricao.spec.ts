import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { abrirPasso, criarPassoDeVagas } from './passo-de-vagas.testing';
import { TelaDasVagas } from './tela-das-vagas.testing';
import {
  ACEITA_AS_OPCOES,
  MODALIDADE,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  OUTRA_OFERTA,
  PROCESSO_ID,
  REGRA_INSTITUCIONAL,
  REGRA_PSIQ,
  ServicosDasVagas,
  declararUmaOpcaoJaGravada,
  distribuicao,
} from './vagas.testing';

describe('OfertaPropriaComponent: ids que descrevem a regra e o percentual', () => {
  let controller: HttpTestingController;
  let servicos: ServicosDasVagas;
  let operador: TelaDasVagas;
  const idDaOferta = `f-propria-${OUTRA_OFERTA}`;

  beforeEach(async () => {
    const passo = await criarPassoDeVagas([ACEITA_AS_OPCOES]);
    declararUmaOpcaoJaGravada(passo.store);
    abrirPasso(passo, {
      ofertas: OFERTAS,
      modalidades: MODALIDADES,
      regras: (tipo) =>
        tipo === 'REGRA_DISTRIBUICAO_VAGAS' ? [REGRA_INSTITUCIONAL, REGRA_PSIQ] : [],
    });
    passo.store.processoSeletivoId.set(PROCESSO_ID);
    passo.store.patchObjectSection('vagas', {
      ofertas: [distribuicao(OFERTA), distribuicao(OUTRA_OFERTA)],
    });
    passo.fixture.detectChanges();

    ({ controller, servicos } = passo);
    operador = new TelaDasVagas(passo.fixture);
  });

  afterEach(() => controller.verify());

  function descritoPor(seletor: string): string | null {
    const campo = operador.painelDaOfertaPropria(OUTRA_OFERTA)?.querySelector(seletor);
    expect(campo).not.toBeNull();
    return campo?.getAttribute('aria-describedby') ?? null;
  }

  function tornarInvalida(): void {
    servicos.estado.alterarOferta(OUTRA_OFERTA, {
      regraDistribuicaoCodigo: '',
      regraDistribuicaoVersao: '',
      ramoDaDistribuicao: 'LEI_DE_COTAS',
      pr: '',
      regraAjusteCodigo: null,
      regraAjusteVersao: null,
      referenciaReservaDemograficaId: null,
      modalidades: [],
    });
    operador.atualizar();
  }

  it('descreve a regra e o percentual só pela dica quando a oferta não tem problema', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    servicos.estado.alterarOferta(OUTRA_OFERTA, {
      ramoDaDistribuicao: 'LEI_DE_COTAS',
      pr: '0,7',
      modalidades: [{ id: MODALIDADE, codigo: 'AC_I', nome: '' }],
      regraAjusteCodigo: 'AJUSTE',
      regraAjusteVersao: '1',
      referenciaReservaDemograficaId: 'referencia-1',
    });
    operador.atualizar();
    expect(descritoPor('select[id$="-regra"]')).toBe(`${idDaOferta}-regra-dica`);
    expect(descritoPor('input[id$="-pr"]')).toBe(`${idDaOferta}-pr-dica`);
  });

  it('descreve a regra e o percentual pela dica e depois pelos problemas', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    tornarInvalida();
    expect(descritoPor('select[id$="-regra"]')).toBe(
      `${idDaOferta}-regra-dica ${idDaOferta}-problemas`,
    );
    expect(descritoPor('input[id$="-pr"]')).toBe(`${idDaOferta}-pr-dica ${idDaOferta}-problemas`);
  });
});
