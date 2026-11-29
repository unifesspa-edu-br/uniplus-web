import type { TipoRestricaoValorCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { conteudo, item, secao } from './conteudos-de-exemplo.testing';
import { conteudoParaEnvio, semDadosBasicosInalterados } from './envio';
import type { GrupoDoFormulario } from './tipos';

describe('semDadosBasicosInalterados', () => {
  const valores = [
    'RG',
    'CIN',
    'CNH',
    'TRABALHO',
    'CONSELHO',
    'PASSAPORTE',
    'FUNCIONAL',
    'MILITAR',
  ];
  const paginaBasica = secao('DADOS_BASICOS', 0);
  const pagina = secao('S1', 1);
  const nome = item('NOME', 0, 'DADOS_BASICOS');
  const documento = item('DOCUMENTO_IDENTIFICACAO', 1, 'DADOS_BASICOS');
  const outro = item('A', 2, 'S1');
  const original = conteudo({ paginas: [paginaBasica, pagina], itens: [nome, documento, outro] });
  const somenteOutros = conteudo({ paginas: [pagina], itens: [outro] });
  const codigo: `${TipoRestricaoValorCodigo}` = 'OPCOES_PERMITIDAS';
  const comOpcoes = (opcoes: string[]) => ({
    ...documento,
    regras: {
      ...documento.regras,
      restricoes: [{ tipo: codigo, entradas: [{ quando: null, valores: opcoes }] }],
    },
  });

  it('sem catálogo retira a seção quando ambos não têm restrição', () => {
    expect(semDadosBasicosInalterados(original, original, null)).toEqual(somenteOutros);
  });

  it('sem catálogo envia a restrição acrescentada', () => {
    const alterado = comOpcoes(valores);
    const atual = { ...original, itens: [nome, alterado, outro] };
    const esperado = conteudo({ paginas: [pagina, paginaBasica], itens: [outro, alterado] });
    expect(semDadosBasicosInalterados(atual, original, null)).toEqual(esperado);
  });

  it('retira a seção quando as opções não mudaram', () => {
    expect(semDadosBasicosInalterados(original, original, valores)).toEqual(somenteOutros);
  });

  it('envia a página lida e somente o documento alterado com a ordem lida', () => {
    const alterado = { ...comOpcoes(['RG', 'CIN']), ordem: 7 };
    const atual = conteudo({
      paginas: [secao('DADOS_BASICOS', 8), pagina],
      itens: [nome, alterado, outro],
    });
    const esperado = conteudo({
      paginas: [pagina, paginaBasica],
      itens: [outro, { ...alterado, ordem: 1 }],
    });

    expect(semDadosBasicosInalterados(atual, original, valores)).toEqual(esperado);
  });

  it('retira a seção ao restabelecer todas as opções em outra ordem', () => {
    const atual = { ...original, itens: [nome, comOpcoes([...valores].reverse()), outro] };

    expect(semDadosBasicosInalterados(atual, original, valores)).toEqual(somenteOutros);
  });

  it('envia o documento quando todas as opções substituem uma restrição anterior', () => {
    const lido = { ...original, itens: [nome, comOpcoes(['RG']), outro] };
    const atual = { ...original, itens: [nome, comOpcoes(valores), outro] };
    const esperado = conteudo({
      paginas: [pagina, paginaBasica],
      itens: [outro, comOpcoes(valores)],
    });

    expect(semDadosBasicosInalterados(atual, lido, valores)).toEqual(esperado);
  });
});

describe('conteudoParaEnvio', () => {
  const comLimites = (
    minimo: number | string,
    anos: number | string,
    minimoDoGrupo: number | string = 1,
  ) =>
    conteudo({
      itens: [
        item('IDADE', 0, 'S1', {
          regras: {
            restricoes: [
              { tipo: 'FAIXA_NUMERICA', minimo, maximo: null },
              {
                tipo: 'FAIXA_DE_DATA',
                dataMinima: { ancora: 'ENVIO', anos, dias: 0 },
                dataMaxima: null,
              },
            ],
          },
        }),
      ],
      grupos: [
        { ...grupo(), ocorrencias: { minimo: minimoDoGrupo, maximo: '3', incluiCandidato: false } },
      ],
    });

  function grupo(): GrupoDoFormulario {
    return {
      codigo: 'G',
      ordem: 1,
      rotulo: 'Grupo',
      paginaCodigo: 'S1',
      ocorrencias: { minimo: 1, maximo: null, incluiCandidato: false },
      regras: { exibicao: null, obrigatoriedade: { tipo: null, predicado: null } },
      subitens: [],
    };
  }

  it('o campo e o grupo sem seção vão com a seção nula', () => {
    const campo = { ...item('A', 0, 'S1'), paginaCodigo: null };
    const enviado = conteudoParaEnvio(
      conteudo({
        itens: [campo],
        grupos: [{ ...grupo(), paginaCodigo: null, subitens: [campo] }],
      }),
    );

    expect(enviado?.itens?.[0].paginaCodigo).toBeNull();
    expect(enviado?.grupos?.[0].paginaCodigo).toBeNull();
    expect(enviado?.grupos?.[0].subitens[0].paginaCodigo).toBeNull();
  });

  it('preserva a seção vazia para expor o defeito', () => {
    const campo = { ...item('A', 0, 'S1'), paginaCodigo: '' };
    const enviado = conteudoParaEnvio(
      conteudo({ itens: [campo], grupos: [{ ...grupo(), paginaCodigo: '', subitens: [campo] }] }),
    );

    expect(enviado?.itens?.[0].paginaCodigo).toBe('');
    expect(enviado?.grupos?.[0].paginaCodigo).toBe('');
    expect(enviado?.grupos?.[0].subitens[0].paginaCodigo).toBe('');
  });

  it('converte o número digitado em texto e mantém o que já é número', () => {
    const enviado = conteudoParaEnvio(comLimites('18', -18));

    expect(enviado?.itens?.[0].regras.restricoes?.[0].minimo).toBe(18);
    expect(enviado?.itens?.[0].regras.restricoes?.[1].dataMinima?.anos).toBe(-18);
    expect(enviado?.grupos?.[0].ocorrencias.maximo).toBe(3);
  });

  it.each([
    ['limite da faixa', comLimites('abc', 0)],
    ['deslocamento da data', comLimites(1, 'dez')],
    ['mínimo do grupo', comLimites(1, 0, ' ')],
  ])('recusa o %s que não é número, em vez de mandá-lo em texto', (_nome, rascunho) => {
    expect(conteudoParaEnvio(rascunho)).toBeNull();
  });
});
