import { expect, it } from 'vitest';
import { FormaDeComprovacaoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { incorporarConfiguracaoPreparada as incorporar } from './incorporar-configuracao-preparada';

function incorporarConfiguracaoPreparada(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
) {
  return incorporar(base, base, preparada);
}

function documento(partes: Partial<DocumentoDaConfiguracao> = {}): DocumentoDaConfiguracao {
  return { formato: 'uniplus.selecao.configuracao', versaoFormato: 1, ...partes };
}

it('acrescenta fases ao fim', () => {
  const fase = { chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const resultado = incorporarConfiguracaoPreparada(
    documento(),
    documento({ cronograma: { fases: [fase] } }),
  );
  expect('documento' in resultado && resultado.documento.cronograma?.fases).toEqual([fase]);
});

it('acrescenta etapas ao fim', () => {
  const resultado = incorporarConfiguracaoPreparada(
    documento({ etapas: [{ chave: 'antes' }] }),
    documento({ etapas: [{ chave: 'nova' }] }),
  );
  expect('documento' in resultado && resultado.documento.etapas).toEqual([
    { chave: 'antes' },
    { chave: 'nova' },
  ]);
});

it('mantém as bancas da fase nova', () => {
  const fase = {
    chave: 'nova',
    tipoFaseCodigo: 'ANALISE',
    noMesmoMomentoDaAnterior: false,
    bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'ANALISE' }],
  };
  const resultado = incorporarConfiguracaoPreparada(
    documento(),
    documento({ cronograma: { fases: [fase] } }),
  );
  expect(
    'documento' in resultado && resultado.documento.cronograma?.fases?.[0].bancasRequeridas,
  ).toEqual([{ chave: 'banca', tipoBancaCodigo: 'ANALISE' }]);
});

it('incorpora exigência vinculada à fase nova', () => {
  const fase = { chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const exigencia = { chave: 'documento', faseChave: 'nova', obrigatorio: true };
  const preparada = documento({
    cronograma: { fases: [fase] },
    documentosExigidos: { exigencias: [exigencia] },
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado && resultado.documento.documentosExigidos?.exigencias).toEqual([
    exigencia,
  ]);
});

it('incorpora regra ligada à exigência nova', () => {
  const fase = { chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const regra = { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'documento' };
  const preparada = documento({
    cronograma: { fases: [fase] },
    documentosExigidos: {
      exigencias: [{ chave: 'documento', faseChave: 'nova', obrigatorio: true }],
      regrasDeComprovacao: [regra],
    },
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect(
    'documento' in resultado && resultado.documento.documentosExigidos?.regrasDeComprovacao,
  ).toEqual([regra]);
});

it('mantém formulário publicado e inclui o novo por código', () => {
  const base = documento({ formularios: [{ codigo: 'ANTIGO', titulo: 'Publicado' }] });
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    formularios: [
      { codigo: 'ANTIGO', titulo: 'Alterado' },
      { codigo: 'NOVO', faseChave: 'nova' },
    ],
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('documento' in resultado && resultado.documento.formularios).toEqual([
    { codigo: 'ANTIGO', titulo: 'Publicado' },
    { codigo: 'NOVO', faseChave: 'nova' },
  ]);
});

it('informa a parte publicada diferente sem reproduzir o valor', () => {
  const resultado = incorporarConfiguracaoPreparada(
    documento({ identificacao: { nome: 'Publicado' } }),
    documento({ identificacao: { nome: 'Outro' } }),
  );
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toEqual(['Identificação']);
});

it('recusa formato incompatível', () => {
  expect(
    incorporarConfiguracaoPreparada(documento(), documento({ versaoFormato: 2 as unknown as 1 })),
  ).toEqual({
    recusas: ['Formato ou versão incompatível.'],
  });
});

it('recusa outro processo', () => {
  const resultado = incorporarConfiguracaoPreparada(
    documento({ identificacao: { identificadorLegivel: 'primeiro' } }),
    documento({ identificacao: { identificadorLegivel: 'segundo' } }),
  );
  expect(resultado).toEqual({ recusas: ['O documento pertence a outro processo.'] });
});

it('recusa chave repetida', () => {
  expect(
    incorporarConfiguracaoPreparada(
      documento(),
      documento({ etapas: [{ chave: 'a' }, { chave: 'a' }] }),
    ),
  ).toEqual({ recusas: ['O documento contém chave repetida.'] });
});

it('reúne as recusas independentes na sequência', () => {
  const base = documento({ identificacao: { identificadorLegivel: 'primeiro' } });
  const preparada = documento({
    versaoFormato: 2 as unknown as 1,
    identificacao: { identificadorLegivel: 'segundo' },
    etapas: [{ chave: 'a' }, { chave: 'a' }],
  });
  expect(incorporarConfiguracaoPreparada(base, preparada)).toEqual({
    recusas: [
      'Formato ou versão incompatível.',
      'O documento pertence a outro processo.',
      'O documento contém chave repetida.',
    ],
  });
});

it('não altera a base', () => {
  const base = documento({ etapas: [{ chave: 'anterior' }] });
  const anterior = structuredClone(base);
  incorporarConfiguracaoPreparada(base, documento({ etapas: [{ chave: 'nova' }] }));
  expect(base).toEqual(anterior);
});

it('recusa chave de inclusão editada e preserva a edição', () => {
  const base = documento();
  const edicao = documento({ etapas: [{ chave: 'editada' }] });
  const anterior = structuredClone(edicao);
  expect(incorporar(base, edicao, documento({ etapas: [{ chave: 'editada' }] }))).toEqual({
    recusas: ['O documento contém chave em conflito com a edição.'],
  });
  expect(edicao).toEqual(anterior);
});

it('preserva inclusões editadas ao incorporar novas partes', () => {
  const resultado = incorporar(
    documento(),
    documento({ etapas: [{ chave: 'editada' }] }),
    documento({ etapas: [{ chave: 'nova' }] }),
  );
  expect('documento' in resultado && resultado.documento.etapas).toEqual([
    { chave: 'editada' },
    { chave: 'nova' },
  ]);
});

it('recusa lista com forma inválida', () => {
  const preparada = { ...documento(), etapas: {} } as unknown as DocumentoDaConfiguracao;
  expect(incorporar(documento(), documento(), preparada)).toEqual({
    recusas: ['O documento possui estrutura inválida.'],
  });
});

it('soma formato incompatível e estrutura inválida', () => {
  const preparada = {
    ...documento(),
    formato: 'outro',
    etapas: {},
  } as unknown as DocumentoDaConfiguracao;
  expect(incorporar(documento(), documento(), preparada)).toEqual({
    recusas: ['Formato ou versão incompatível.', 'O documento possui estrutura inválida.'],
  });
});

it('isola o resultado da base e da edição', () => {
  const base = documento({ etapas: [{ chave: 'base' }] });
  const edicao = structuredClone(base);
  const resultado = incorporar(base, edicao, documento());
  if (!('documento' in resultado)) throw new Error('Carga recusada');
  Object.assign(resultado.documento.etapas?.[0] ?? {}, { chave: 'alterada' });
  expect(base.etapas?.[0].chave).toBe('base');
  expect(edicao.etapas?.[0].chave).toBe('base');
});
