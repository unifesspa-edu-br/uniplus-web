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
    recusas: ['Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.'],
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
  ).toEqual({
    recusas: [
      'Dois itens usam o mesmo identificador interno. Corrija o arquivo e envie novamente.',
    ],
  });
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
      'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
      'O documento pertence a outro processo.',
      'Dois itens usam o mesmo identificador interno. Corrija o arquivo e envie novamente.',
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
    recusas: [
      'Uma informação do arquivo entra em conflito com a edição atual. Confira o arquivo e a edição antes de continuar.',
    ],
  });
  expect(edicao).toEqual(anterior);
});

it('soma conflito de etapa legível à estrutura inválida de outra seção', () => {
  const edicao = documento({ etapas: [{ chave: 'editada' }] });
  const preparada = documento({
    etapas: [{ chave: 'editada' }],
    motivosDeDecisao: {},
  } as unknown as Partial<DocumentoDaConfiguracao>);
  expect(incorporar(documento(), edicao, preparada)).toEqual({
    recusas: [
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
      'Uma informação do arquivo entra em conflito com a edição atual. Confira o arquivo e a edição antes de continuar.',
    ],
  });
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
    recusas: [
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
    ],
  });
});

it('soma formato incompatível e estrutura inválida', () => {
  const preparada = {
    ...documento(),
    formato: 'outro',
    etapas: {},
  } as unknown as DocumentoDaConfiguracao;
  expect(incorporar(documento(), documento(), preparada)).toEqual({
    recusas: [
      'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
    ],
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

it.each([
  { etapas: [{ chave: 123 }] },
  { etapas: [{ chave: 'nova', faseChave: 123 }] },
  { etapas: [{ chave: 'nova', peso: 'dez' }] },
  { formularios: [{ codigo: 'NOVO', obrigatorio: 'sim' }] },
])('recusa tipo primitivo incompatível em %o', (partes) => {
  const preparada = documento(partes as unknown as Partial<DocumentoDaConfiguracao>);
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
    ],
  });
});

it('soma identidade, formato e duplicidade legíveis à estrutura inválida', () => {
  const base = documento({ identificacao: { identificadorLegivel: 'um' } });
  const preparada = documento({
    formato: 'outro',
    identificacao: { identificadorLegivel: 'outro' },
    etapas: {},
    formularios: [{ codigo: 'IGUAL' }, { codigo: 'IGUAL' }],
  } as unknown as Partial<DocumentoDaConfiguracao>);
  expect(incorporarConfiguracaoPreparada(base, preparada)).toEqual({
    recusas: [
      'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
      'O documento pertence a outro processo.',
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
      'Dois itens usam o mesmo identificador interno. Corrija o arquivo e envie novamente.',
    ],
  });
});

it('soma referência ausente quando a parte ilegível é independente', () => {
  const preparada = documento({
    identificacao: { nome: 123 },
    etapas: [{ chave: 'nova', faseChave: 'ausente' }],
  } as unknown as Partial<DocumentoDaConfiguracao>);
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'Não foi possível ler todas as informações do arquivo. Confira o arquivo ou escolha outro.',
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('recusa conflito em banca incorporável, mas aceita coincidência em fase publicada', () => {
  const fase = { chave: 'publicada', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const banca = { chave: 'editada', tipoBancaCodigo: 'ANALISE' };
  const base = documento({ cronograma: { fases: [fase] } });
  const edicao = documento({
    cronograma: { fases: [fase, { ...fase, chave: 'edicao', bancasRequeridas: [banca] }] },
  });
  const descartada = documento({ cronograma: { fases: [{ ...fase, bancasRequeridas: [banca] }] } });
  const incorporavel = documento({
    cronograma: { fases: [{ ...fase, chave: 'nova', bancasRequeridas: [banca] }] },
  });
  expect('documento' in incorporar(base, edicao, descartada)).toBe(true);
  expect(incorporar(base, edicao, incorporavel)).toEqual({
    recusas: [
      'Uma informação do arquivo entra em conflito com a edição atual. Confira o arquivo e a edição antes de continuar.',
    ],
  });
});
