import axe from 'axe-core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { LEITURA_EM_BRANCO } from './parametros-do-recurso';
import {
  montarParametrosDoRecurso,
  PARAMETROS_COM_INSTANCIA_SUPERIOR,
  PARAMETROS_SEM_INSTANCIA_SUPERIOR,
  PREFIXO_DOS_PARAMETROS,
  umaLeituraDoRecurso,
} from './parametros-do-recurso.testing';
import { umaRecusa } from './prazo-do-recurso.testing';

const violacoes = async (raiz: HTMLElement) =>
  (await axe.run(raiz, { rules: { region: { enabled: false } } })).violations;

type EntradasDoCenario = Parameters<typeof montarParametrosDoRecurso>[0];
const elementosAnexados: HTMLElement[] = [];

function anexarAoCorpo(...elementos: HTMLElement[]): void {
  elementosAnexados.push(...elementos);
  document.body.append(...elementos);
}

/** As violações que o axe acha nos parâmetros montados com as entradas e as opções dadas. */
async function violacoesDosParametros(
  entradas: EntradasDoCenario = {},
  opcoes: Parameters<typeof montarParametrosDoRecurso>[1] = 'prontas',
) {
  const { raiz } = montarParametrosDoRecurso(entradas, opcoes);
  anexarAoCorpo(raiz);
  const achadas = await violacoes(raiz);
  return achadas;
}

/** Um recurso com recusas ativas e a conferir em cada um dos parâmetros. */
const COM_RECUSAS: EntradasDoCenario = {
  parametros: PARAMETROS_COM_INSTANCIA_SUPERIOR,
  leitura: LEITURA_EM_BRANCO,
  recusas: [
    umaRecusa('prazoValor'),
    umaRecusa('efeitoSuspensivo'),
    umaRecusa('quemPodeRecorrer'),
    umaRecusa('guardaDaVaga', true),
    umaRecusa('admiteInstanciaSuperior'),
    umaRecusa('prazoSegundaInstanciaUnidade'),
  ],
};

describe('ParametrosDoRecursoComponent: acessibilidade', () => {
  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => {
    for (const elemento of elementosAnexados.splice(0)) elemento.remove();
  });

  it('não tem violações sem instância superior', async () => {
    expect(await violacoesDosParametros({ parametros: PARAMETROS_SEM_INSTANCIA_SUPERIOR })).toEqual(
      [],
    );
  });

  it('não tem violações com instância superior e prazo da 2ª instância', async () => {
    expect(await violacoesDosParametros({ parametros: PARAMETROS_COM_INSTANCIA_SUPERIOR })).toEqual(
      [],
    );
  });

  it('não tem violações com a instância superior em aberto', async () => {
    const parametros = { ...PARAMETROS_SEM_INSTANCIA_SUPERIOR, admiteInstanciaSuperior: null };

    expect(await violacoesDosParametros({ parametros })).toEqual([]);
  });

  it('não tem violações com o prazo da 2ª instância lido sem instância superior', async () => {
    const parametros = { ...PARAMETROS_COM_INSTANCIA_SUPERIOR, admiteInstanciaSuperior: false };
    const leitura = umaLeituraDoRecurso({ prazoDaSegundaInstanciaSemInstanciaSuperior: true });

    expect(await violacoesDosParametros({ parametros, leitura })).toEqual([]);
  });

  it('não tem violações com valor fora do vocabulário', async () => {
    const parametros = { ...PARAMETROS_SEM_INSTANCIA_SUPERIOR, efeitoSuspensivo: 'antigo' };
    const leitura = umaLeituraDoRecurso({ rotulos: { efeitoSuspensivo: 'Efeito antigo' } });

    expect(await violacoesDosParametros({ parametros, leitura })).toEqual([]);
  });

  it('não tem violações com recusas ativas e a conferir', async () => {
    expect(await violacoesDosParametros(COM_RECUSAS)).toEqual([]);
  });

  it('não tem violações desabilitado', async () => {
    expect(await violacoesDosParametros({ desabilitado: true })).toEqual([]);
  });

  it('não tem violações desabilitado com o motivo presente', async () => {
    const { raiz } = montarParametrosDoRecurso({
      desabilitado: true,
      idDoAvisoDaIndisponibilidade: 'aviso',
    });
    const aviso = document.createElement('p');
    aviso.id = 'aviso';
    aviso.textContent = 'Edição indisponível.';
    anexarAoCorpo(aviso, raiz);
    expect(await violacoes(raiz)).toEqual([]);
  });

  it('agrupa quem pode recorrer num fieldset com a legenda própria', () => {
    const { raiz } = montarParametrosDoRecurso();

    const grupo = raiz.querySelector(`#${PREFIXO_DOS_PARAMETROS}-quem-pode-recorrer-grupo`);
    expect(grupo?.tagName).toBe('FIELDSET');
    expect(grupo?.querySelector('legend')?.textContent?.trim()).toBe(
      'Quem pode recorrer (obrigatório)',
    );
  });

  it('liga a recusa de quem pode recorrer ao grupo pela descrição', () => {
    const { raiz } = montarParametrosDoRecurso({ recusas: [umaRecusa('quemPodeRecorrer')] });

    const base = `${PREFIXO_DOS_PARAMETROS}-quem-pode-recorrer`;
    const grupo = raiz.querySelector(`#${base}-grupo`);
    expect(grupo?.getAttribute('aria-describedby')).toBe(
      `${base}-recusa-uniplus.selecao.configuracao_do_recurso_da_etapa.prazo_nao_positivo`,
    );
  });

  it.each(['pendentes', 'falham', 'vazias'] as const)(
    'não tem violações com as opções %s',
    async (opcoes) => {
      const { raiz } = montarParametrosDoRecurso({}, opcoes);
      anexarAoCorpo(raiz);

      expect(await violacoes(raiz)).toEqual([]);
    },
  );
});
