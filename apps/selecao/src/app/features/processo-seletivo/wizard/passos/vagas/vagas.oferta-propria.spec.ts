import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { comoComando } from './distribuicao-para-comando';
import { abrirPasso, criarPassoDeVagas } from './passo-de-vagas.testing';
import { TelaDasVagas } from './tela-das-vagas.testing';
import {
  ACEITA_AS_OPCOES,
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

const PSIQ = `${REGRA_PSIQ.codigo}|${REGRA_PSIQ.versao}`;

describe('VagasPassoComponent — oferta com configuração própria', () => {
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let servicos: ServicosDasVagas;
  let operador: TelaDasVagas;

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

    ({ store, controller, servicos } = passo);
    operador = new TelaDasVagas(passo.fixture);
  });

  afterEach(() => controller.verify());

  function regras(): string[] {
    return store.draft().vagas.ofertas.map((oferta) => oferta.regraDistribuicaoCodigo);
  }

  /** Cenário: uma oferta com outra regra — só essa oferta muda. */
  it('muda só a oferta marcada para usar outra regra', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    expect(regras()).toEqual([REGRA_INSTITUCIONAL.codigo, REGRA_PSIQ.codigo]);
  });

  /** Cenário: mudar o padrão depois — a oferta própria mantém a configuração dela. */
  it('mantém a regra da oferta própria quando o padrão muda', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    servicos.estado.alterarPadrao({ pr: '0,9' });

    const [seguidora, propria] = store.draft().vagas.ofertas;
    expect(seguidora.pr).toBe('0,9');
    expect(propria).toMatchObject({ pr: '', regraDistribuicaoCodigo: REGRA_PSIQ.codigo });
  });

  it('volta a seguir o padrão e fecha o painel da oferta', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    operador.voltarAoPadraoDaOferta();

    expect(regras()).toEqual([REGRA_INSTITUCIONAL.codigo, REGRA_INSTITUCIONAL.codigo]);
    expect(operador.painelDaOfertaPropria(OUTRA_OFERTA)).toBeNull();
  });

  it('envia ao servidor a regra de cada oferta, sem perder a diferença', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    const comandos = store.draft().vagas.ofertas.map(comoComando);

    expect(comandos.map((comando) => comando.regraDistribuicaoCodigo)).toEqual([
      REGRA_INSTITUCIONAL.codigo,
      REGRA_PSIQ.codigo,
    ]);
  });

  it('não pede à oferta própria que siga o padrão para poder gravar', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    const pendencias = servicos.conferencia.pendenciasQueImpedemGravar();

    expect(pendencias.some((pendencia) => pendencia.includes('diferentes do padrão'))).toBe(false);
  });

  it('dá a cada campo da oferta própria um rótulo ligado a ele', () => {
    operador.configurarAParte(OUTRA_OFERTA);

    const painel = operador.painelDaOfertaPropria(OUTRA_OFERTA);
    const rotulo = painel?.querySelector<HTMLLabelElement>('label[for$="-regra"]');

    expect(rotulo?.textContent).toContain('Regra de distribuição');
    expect(painel?.querySelector(`#${rotulo?.htmlFor}`)).not.toBeNull();
    expect(painel?.getAttribute('aria-labelledby')).toBe(`f-propria-${OUTRA_OFERTA}-titulo`);
  });
});
