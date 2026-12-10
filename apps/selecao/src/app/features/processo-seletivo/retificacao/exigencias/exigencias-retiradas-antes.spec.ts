import { describe, expect, it } from 'vitest';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';
import { exigenciasRetiradasAntes } from './exigencias-retiradas-antes';

const exigencia = (chave: string, tipoDocumentoCodigo = chave.toUpperCase()) => ({
  chave,
  faseChave: 'fase',
  tipoDocumentoCodigo,
  obrigatorio: true,
});
const regra = (chave: string) =>
  ({
    forma: 'DOCUMENTO',
    exigenciaChave: chave,
  }) as DocumentoDaConfiguracaoRegraDeComprovacao;
const grupo = (...chaves: string[]) =>
  ({
    forma: 'QUANTIDADE_MINIMA_DE_ITENS',
    quantidadeMinima: 2,
    itens: chaves.map(regra),
  }) as DocumentoDaConfiguracaoRegraDeComprovacao;
const documento = (
  chaves: string[],
  regras: DocumentoDaConfiguracaoRegraDeComprovacao[] = [],
): DocumentoDaConfiguracao => ({
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  documentosExigidos: {
    exigencias: chaves.map((chave) => exigencia(chave)),
    regrasDeComprovacao: regras,
  },
});

describe('exigências retiradas antes', () => {
  it('restaura o grupo inteiro uma vez, e expõe todas as chaves anteriores', () => {
    const regraDoGrupo = grupo('a', 'b');
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b'], [regraDoGrupo])],
      documento([]),
    );
    expect(resultado.chavesDeVersoesAnteriores).toEqual(['a', 'b']);
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a'), exigencia('b')], regras: [regraDoGrupo] },
        voltaForaDoGrupo: false,
      },
    ]);
  });
  it('reserva também chaves de outras partes presentes em versões anteriores', () => {
    const anterior = {
      ...documento(['a']),
      etapas: [{ chave: 'etapa-antiga' }],
    } as DocumentoDaConfiguracao;
    expect(exigenciasRetiradasAntes([anterior], documento([])).chavesDeVersoesAnteriores).toEqual([
      'a',
      'etapa-antiga',
    ]);
  });
  it('restaura sozinha a exigência de grupo parcialmente publicado', () => {
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b'], [grupo('a', 'b')])],
      documento(['b']),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a')], regras: [regra('a')] },
        voltaForaDoGrupo: true,
      },
    ]);
  });
  it('usa a última declaração após retirada e restauração isolada', () => {
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b'], [grupo('a', 'b')]), documento([]), documento(['a'], [regra('a')])],
      documento([]),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a')], regras: [regra('a')] },
        voltaForaDoGrupo: false,
      },
      {
        restauracao: { exigencias: [exigencia('b')], regras: [regra('b')] },
        voltaForaDoGrupo: true,
      },
    ]);
  });
  it('restaura o grupo que encolheu e deixa a exigência anterior sozinha', () => {
    const menor = grupo('a', 'b');
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b', 'c'], [grupo('a', 'b', 'c')]), documento(['a', 'b'], [menor])],
      documento([]),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a'), exigencia('b')], regras: [menor] },
        voltaForaDoGrupo: false,
      },
      {
        restauracao: { exigencias: [exigencia('c')], regras: [regra('c')] },
        voltaForaDoGrupo: true,
      },
    ]);
  });
  it('preserva a repetição herdada ao voltar fora do grupo', () => {
    const original = { ...grupo('a', 'b'), grupoDoFormularioParaRepeticao: 'FAMILIA' };
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b'], [original])],
      documento(['b']),
    );
    expect(resultado.restauraveis[0].restauracao.regras).toEqual([
      { ...regra('a'), grupoDoFormularioParaRepeticao: 'FAMILIA' },
    ]);
  });
  it('usa a exigência mais recente e preserva ausência de regra', () => {
    const recente = {
      ...documento(['a']),
      documentosExigidos: { exigencias: [exigencia('a', 'NOVO')] },
    };
    const resultado = exigenciasRetiradasAntes(
      [documento(['a'], [regra('a')]), recente],
      documento([]),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a', 'NOVO')], regras: [] },
        voltaForaDoGrupo: false,
      },
    ]);
  });
  it('reúne todas as regras superiores que citam a mesma exigência', () => {
    const regras = [grupo('a', 'b'), grupo('a', 'c')];
    const resultado = exigenciasRetiradasAntes([documento(['a', 'b', 'c'], regras)], documento([]));
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a'), exigencia('b'), exigencia('c')], regras },
        voltaForaDoGrupo: false,
      },
    ]);
  });
  it('fecha as regras sobrepostas e restaura o conjunto inteiro uma vez', () => {
    const regras = [grupo('a', 'b'), grupo('b', 'c')];
    const resultado = exigenciasRetiradasAntes([documento(['a', 'b', 'c'], regras)], documento([]));
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a'), exigencia('b'), exigencia('c')], regras },
        voltaForaDoGrupo: false,
      },
    ]);
  });
  it('não repete regras de documento idênticas quando volta sozinha', () => {
    const regras = [grupo('a', 'b'), grupo('a', 'c')];
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b', 'c'], regras)],
      documento(['b', 'c']),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a')], regras: [regra('a')] },
        voltaForaDoGrupo: true,
      },
    ]);
  });

  it('não restaura parcialmente um conjunto fechado com versões diferentes', () => {
    const regras = [grupo('a', 'b'), grupo('b', 'c')];
    const resultado = exigenciasRetiradasAntes(
      [documento(['a', 'b', 'c'], regras), documento(['c'], [regra('c')])],
      documento([]),
    );
    expect(resultado.restauraveis).toEqual([
      {
        restauracao: { exigencias: [exigencia('a')], regras: [regra('a')] },
        voltaForaDoGrupo: true,
      },
      {
        restauracao: { exigencias: [exigencia('b')], regras: [regra('b')] },
        voltaForaDoGrupo: true,
      },
      {
        restauracao: { exigencias: [exigencia('c')], regras: [regra('c')] },
        voltaForaDoGrupo: false,
      },
    ]);
  });
});
