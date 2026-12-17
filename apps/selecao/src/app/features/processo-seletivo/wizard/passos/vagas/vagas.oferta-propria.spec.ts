import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DISTRIBUICAO, dtoCom } from '../../shared/hidratacao.testing';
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

  it('mantém as diferenças ao editar ofertas de um processo importado', () => {
    store.hidratar({
      ...dtoCom([
        { ...DISTRIBUICAO, ofertaCursoOrigemId: OFERTA },
        {
          ...DISTRIBUICAO,
          ofertaCursoOrigemId: OUTRA_OFERTA,
          regraDistribuicao: { codigo: REGRA_PSIQ.codigo, versao: REGRA_PSIQ.versao },
        },
      ]),
      situacao: { codigo: 'RASCUNHO' },
    } as ReturnType<typeof dtoCom>);
    expect(store.draft().vagas.ofertas.map((oferta) => oferta.propria)).toEqual([true, true]);
    servicos.estado.alterarPadrao({ pr: '0,9' });
    const comandos = store.draft().vagas.ofertas.map(comoComando);
    expect(comandos.map((comando) => comando.regraDistribuicaoCodigo)).toEqual([
      DISTRIBUICAO.regraDistribuicao.codigo,
      REGRA_PSIQ.codigo,
    ]);
    expect(comandos.map((comando) => comando.percentualDaReservaLegal)).toEqual([0.5, 0.5]);
  });

  it.each([
    ['duas ofertas diferentes', [0.5, 0.75], true],
    ['uma oferta diferente de outras duas iguais', [0.5, 0.75, 0.75], true],
    ['duas ofertas iguais e outra diferente', [0.5, 0.5, 0.75], true],
    ['todas as ofertas iguais', [0.5, 0.5], false],
  ])('ao reabrir com %s, preserva as ofertas próprias', (_caso, percentuais, proprias) => {
    const dto = dtoCom(
      percentuais.map((percentual, indice) => ({
        ...DISTRIBUICAO,
        ofertaCursoOrigemId: `oferta-${indice}`,
        percentualDaReservaLegal: percentual,
      })),
    );
    store.hidratar({ ...dto, situacao: { codigo: 'RASCUNHO' } } as typeof dto);
    operador.atualizar();
    controller
      .match((requisicao) => requisicao.url.includes('dados-candidato'))
      .forEach((req) => req.flush([]));
    expect(store.draft().vagas.ofertas.map((oferta) => oferta.propria === true)).toEqual(
      percentuais.map(() => proprias),
    );
    expect(servicos.estado.padrao().pr).toBe('0,5');
    const antes = store.draft().vagas.ofertas;
    servicos.estado.alterarPadrao({ pr: '0,9' });
    if (proprias) expect(store.draft().vagas.ofertas).toEqual(antes);
    else expect(store.draft().vagas.ofertas.map((oferta) => oferta.pr)).toEqual(['0,9', '0,9']);
  });

  it('mostra o aviso até uma oferta voltar a seguir o padrão', () => {
    servicos.estado.tornarPropria(OFERTA);
    servicos.estado.tornarPropria(OUTRA_OFERTA);
    operador.atualizar();
    expect(operador.avisoSemSeguidora()).toBe(true);
    operador.voltarAoPadraoDaOferta();
    expect(operador.avisoSemSeguidora()).toBe(false);
  });

  it('não pede à oferta própria que siga o padrão para poder gravar', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    operador.escolherRegraDaOfertaPropria(OUTRA_OFERTA, PSIQ);

    const pendencias = servicos.conferencia.pendenciasQueImpedemGravar();

    expect(pendencias.some((pendencia) => pendencia.includes('diferentes do padrão'))).toBe(false);
  });

  it('liga as mensagens de problemas aos campos da oferta', () => {
    operador.configurarAParte(OUTRA_OFERTA);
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
    const painel = operador.painelDaOfertaPropria(OUTRA_OFERTA);
    const id = `f-propria-${OUTRA_OFERTA}-problemas`;
    expect(painel?.querySelector(`#${id}`)).not.toBeNull();
    for (const seletor of [
      'select[id$="-regra"]',
      'input[id$="-pr"]',
      'select[id$="-ajuste"]',
      'select[id$="-referencia"]',
      'fieldset',
    ]) {
      expect(
        painel?.querySelector(seletor)?.getAttribute('aria-describedby')?.split(' '),
      ).toContain(id);
    }
  });

  it('dá a cada campo da oferta própria um rótulo ligado a ele', () => {
    operador.configurarAParte(OUTRA_OFERTA);

    const painel = operador.painelDaOfertaPropria(OUTRA_OFERTA);
    const rotulo = painel?.querySelector<HTMLLabelElement>('label[for$="-regra"]');

    expect(rotulo?.textContent).toContain('Regra de distribuição');
    expect(painel?.querySelector(`#${rotulo?.htmlFor}`)).not.toBeNull();
    expect(painel?.getAttribute('aria-labelledby')).toBe(`f-propria-${OUTRA_OFERTA}-titulo`);
  });

  it('mostra nos campos o que a oferta própria tem e acompanha o que muda por fora', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    servicos.estado.alterarOferta(OUTRA_OFERTA, { ramoDaDistribuicao: 'LEI_DE_COTAS', pr: '0,7' });
    operador.atualizar();
    const painel = operador.painelDaOfertaPropria(OUTRA_OFERTA);
    const regra = painel?.querySelector<HTMLSelectElement>('select[id$="-regra"]');
    const percentual = painel?.querySelector<HTMLInputElement>('input[id$="-pr"]');

    expect(regra?.value).toBe(`${REGRA_INSTITUCIONAL.codigo}|${REGRA_INSTITUCIONAL.versao}`);
    expect(percentual?.value).toBe('0,7');

    servicos.estado.alterarOferta(OUTRA_OFERTA, { pr: '0,8' });
    operador.atualizar();

    expect(percentual?.value).toBe('0,8');
  });

  it('grava o percentual digitado só na oferta própria', () => {
    operador.configurarAParte(OUTRA_OFERTA);
    servicos.estado.alterarOferta(OUTRA_OFERTA, { ramoDaDistribuicao: 'LEI_DE_COTAS' });
    operador.atualizar();
    const campo = operador
      .painelDaOfertaPropria(OUTRA_OFERTA)
      ?.querySelector<HTMLInputElement>('input[id$="-pr"]');
    if (!campo) throw new Error('O campo de percentual da oferta própria não está na tela.');

    campo.value = '0,65';
    campo.dispatchEvent(new Event('input'));
    operador.atualizar();

    expect(store.draft().vagas.ofertas.map((oferta) => oferta.pr)).toEqual(['0,5', '0,65']);
  });
});
