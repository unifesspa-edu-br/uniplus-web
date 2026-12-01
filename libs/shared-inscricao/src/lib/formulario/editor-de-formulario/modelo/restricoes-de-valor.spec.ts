import { describe, expect, it } from 'vitest';

import { dado, item } from './conteudos-de-exemplo.testing';
import {
  fontesDasOpcoes,
  opcoesDaFonteCabemNoAlvo,
  restricoesParaAcrescentar,
} from './restricoes-de-valor';
import type { DadoDoFormulario } from './tipos';
import {
  DAS_RESPOSTAS,
  FAIXA,
  PERMITIDAS,
  TAMANHO,
  TIPOS_DE_RESTRICAO_DA_API,
} from './tipos-de-restricao.testing';

describe('restricoesParaAcrescentar', () => {
  const { porTipoDeCampo } = TIPOS_DE_RESTRICAO_DA_API;
  const nenhuma = { temValoresConhecidos: false, temFontesDeOpcoes: false };
  const selecao = item('COR', 0, 'S1', { apresentacao: { tipoDeCampo: 'ESCOLHA_UNICA' } });

  it('oferece o que a API oferece ao tipo do campo, na ordem dela', () => {
    const numero = item('IDADE', 0, 'S1', { apresentacao: { tipoDeCampo: 'NUMERO' } });
    const tudo = { temValoresConhecidos: true, temFontesDeOpcoes: true };

    expect(restricoesParaAcrescentar(numero, porTipoDeCampo.NUMERO, tudo)).toEqual([FAIXA]);
    expect(restricoesParaAcrescentar(selecao, porTipoDeCampo.ESCOLHA_UNICA, tudo)).toEqual([
      PERMITIDAS,
      DAS_RESPOSTAS,
    ]);
  });

  it('só retira da lista da API: o resultado está contido nela, na mesma ordem', () => {
    const tudo = { temValoresConhecidos: true, temFontesDeOpcoes: true };
    const lista = [...porTipoDeCampo.ESCOLHA_UNICA].reverse();

    const oferecidas = restricoesParaAcrescentar(selecao, lista, tudo);

    expect(oferecidas).toEqual([DAS_RESPOSTAS, PERMITIDAS]);
    expect(restricoesParaAcrescentar(selecao, [], tudo)).toEqual([]);
  });

  it('retira o tipo que o item já tem, uma restrição por tipo', () => {
    const numero = item('IDADE', 0, 'S1', {
      apresentacao: { tipoDeCampo: 'NUMERO' },
      regras: { restricoes: [{ tipo: 'FAIXA_NUMERICA', minimo: 0 }] },
    });

    expect(restricoesParaAcrescentar(numero, porTipoDeCampo.NUMERO, nenhuma)).toEqual([]);
  });

  it('retira as opções permitidas quando não há valores conhecidos para marcar', () => {
    const lista = porTipoDeCampo.ESCOLHA_UNICA;

    expect(restricoesParaAcrescentar(selecao, lista, nenhuma)).toEqual([]);
    expect(
      restricoesParaAcrescentar(selecao, lista, { ...nenhuma, temValoresConhecidos: true }),
    ).toEqual([PERMITIDAS]);
  });

  it('retira as opções das respostas quando não há campo anterior de onde elas venham', () => {
    const lista = porTipoDeCampo.ESCOLHA_UNICA;

    expect(
      restricoesParaAcrescentar(selecao, lista, { ...nenhuma, temFontesDeOpcoes: true }),
    ).toEqual([DAS_RESPOSTAS]);
  });

  it('oferece só tamanho para texto e retira o município que a tela põe', () => {
    const texto = item('NOME', 0, 'S1', { apresentacao: { tipoDeCampo: 'TEXTO' } });
    const municipio = item('CIDADE', 0, 'S1', { apresentacao: { tipoDeCampo: 'MUNICIPIO' } });

    expect(restricoesParaAcrescentar(texto, porTipoDeCampo.TEXTO, nenhuma)).toEqual([TAMANHO]);
    expect(restricoesParaAcrescentar(municipio, porTipoDeCampo.MUNICIPIO, nenhuma)).toEqual([]);
  });
});

describe('de onde vêm as opções formadas pelas respostas', () => {
  const curso = (
    codigo: string,
    valores: readonly string[] | null,
    extra: Partial<DadoDoFormulario> = {},
  ): DadoDoFormulario =>
    dado(codigo, {
      dominio: { codigo: 'OPCAO', rotulo: 'OPCAO' },
      cardinalidade: { codigo: 'VARIOS_VALORES', rotulo: 'VARIOS_VALORES' },
      fonteValores: { codigo: 'GLOBAL', rotulo: 'GLOBAL' },
      valoresDominio: valores,
      ...extra,
    });

  it.each([
    [
      'os valores da fonte estão entre os do alvo',
      true,
      curso('ESPERA', ['MED', 'DIR', 'ENG']),
      curso('OPCOES', ['MED', 'DIR']),
    ],
    [
      'a fonte tem valor que o alvo não oferece',
      false,
      curso('ESPERA', ['MED']),
      curso('OPCOES', ['MED', 'DIR']),
    ],
    [
      'o domínio é outro',
      false,
      curso('ESPERA', ['MED']),
      curso('OPCOES', ['MED'], { dominio: { codigo: 'TEXTO', rotulo: 'TEXTO' } }),
    ],
    [
      'nenhum enumera e a fonte dos valores é a mesma',
      true,
      curso('ESPERA', null, { fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' } }),
      curso('OPCOES', null, { fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' } }),
    ],
    [
      'nenhum enumera e a fonte dos valores é outra',
      false,
      curso('ESPERA', null, { fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' } }),
      curso('OPCOES', null, {
        fonteValores: { codigo: 'UNIDADES_FEDERATIVAS', rotulo: 'UNIDADES_FEDERATIVAS' },
      }),
    ],
    [
      'só um enumera',
      false,
      curso('ESPERA', ['MED']),
      curso('OPCOES', null, { fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' } }),
    ],
  ])('%s: cabe = %s', (_caso, cabe, alvo, fonte) => {
    expect(opcoesDaFonteCabemNoAlvo(alvo, fonte)).toBe(cabe);
  });

  it('o domínio do processo, quando conhecido, conta como os valores enumerados', () => {
    const alvo = curso('ESPERA', null, {
      fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' },
    });
    const fonte = curso('OPCOES', null, {
      fonteValores: { codigo: 'PROCESSO', rotulo: 'PROCESSO' },
    });

    expect(
      opcoesDaFonteCabemNoAlvo(
        alvo,
        fonte,
        new Map([
          ['ESPERA', ['MED']],
          ['OPCOES', ['MED', 'DIR']],
        ]),
      ),
    ).toBe(false);
  });

  it('oferece só os citáveis pelo campo cujas opções cabem nas dele, nunca o próprio', () => {
    const catalogo = [
      curso('ESPERA', ['MED', 'DIR']),
      curso('OPCOES', ['MED']),
      curso('POSTERIOR', ['MED']),
      curso('OUTRO_DOMINIO', ['XYZ']),
    ];

    const fontes = fontesDasOpcoes(
      catalogo,
      new Set(['OPCOES', 'OUTRO_DOMINIO', 'ESPERA']),
      'ESPERA',
    );

    expect(fontes.map((fonte) => fonte.codigo)).toEqual(['OPCOES']);
  });
});
