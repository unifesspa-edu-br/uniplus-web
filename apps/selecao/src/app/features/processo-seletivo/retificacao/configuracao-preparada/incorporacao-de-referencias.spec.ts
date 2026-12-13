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

it('ignora somente os campos de leitura do contrato em seu contexto', () => {
  const base = documento({
    identificacao: { nome: 'Edital', tipoProcessoNome: 'Anterior' },
    fada: { descricao: 'Anterior' },
  });
  const preparada = documento({
    identificacao: { nome: 'Edital', tipoProcessoNome: 'Novo' },
    fada: { descricao: 'Nova' },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toEqual([]);
});

it('mantém na comparação campos editáveis com nomes também usados em descritivos', () => {
  const base = documento({ formularios: [{ codigo: 'ANTIGO', titulo: 'Publicado' }] });
  const preparada = documento({ formularios: [{ codigo: 'ANTIGO', titulo: 'Alterado' }] });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toEqual(['Formulários']);
});

it('incorpora regra com referências compartilhadas entre base e inclusão', () => {
  const antiga = { chave: 'antiga', faseChave: 'anterior', obrigatorio: true };
  const nova = { chave: 'nova', faseChave: 'seguinte', obrigatorio: true };
  const regra = {
    forma: FormaDeComprovacaoDaConfiguracao.TODOS_OS_ITENS,
    itens: [
      { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'antiga' },
      { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'nova' },
    ],
  };
  const base = documento({
    documentosExigidos: { exigencias: [antiga], regrasDeComprovacao: [regra.itens[0]] },
  });
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'seguinte', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: { exigencias: [nova], regrasDeComprovacao: [regra] },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect(
    'documento' in resultado && resultado.documento.documentosExigidos?.regrasDeComprovacao,
  ).toEqual([regra.itens[0], regra]);
});

it('recusa referência ausente no conjunto aceito', () => {
  const preparada = documento({ etapas: [{ chave: 'nova', faseChave: 'ausente' }] });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: ['O documento contém referência não encontrada.'],
  });
});

it('reúne todas as recusas independentes na sequência completa', () => {
  const base = documento({ identificacao: { identificadorLegivel: 'um' } });
  const preparada = documento({
    versaoFormato: 2,
    identificacao: { identificadorLegivel: 'outro' },
    etapas: [{ chave: 'nova', faseChave: 'ausente' }, { chave: 'nova' }],
  });
  expect(incorporarConfiguracaoPreparada(base, preparada)).toEqual({
    recusas: [
      'Formato ou versão incompatível.',
      'O documento pertence a outro processo.',
      'O documento contém chave repetida.',
      'O documento contém referência não encontrada.',
    ],
  });
});

it('recusa regra que combina exigência incorporada e referência ausente', () => {
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: {
      exigencias: [{ chave: 'presente', faseChave: 'nova', obrigatorio: true }],
      regrasDeComprovacao: [
        {
          forma: FormaDeComprovacaoDaConfiguracao.TODOS_OS_ITENS,
          itens: [
            { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'presente' },
            { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'ausente' },
          ],
        },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: ['O documento contém referência não encontrada.'],
  });
});

it('recusa exigência que aponta para formulário não incorporado', () => {
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: {
      exigencias: [
        { chave: 'exigencia', faseChave: 'nova', formularioCodigo: 'AUSENTE', obrigatorio: true },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: ['O documento contém referência não encontrada.'],
  });
});

it('incorpora formulário citado pela regra de recurso da fase nova', () => {
  const preparada = documento({
    cronograma: {
      fases: [
        {
          chave: 'nova',
          tipoFaseCodigo: 'ANALISE',
          noMesmoMomentoDaAnterior: false,
          regraRecurso: { formularioCodigo: 'RECURSO' },
        },
      ],
    },
    formularios: [{ codigo: 'RECURSO' }],
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado && resultado.documento.formularios).toEqual([
    { codigo: 'RECURSO' },
  ]);
});

it('recusa ato de referência ausente na fase incorporada', () => {
  const preparada = documento({
    cronograma: {
      fases: [
        {
          chave: 'nova',
          tipoFaseCodigo: 'ANALISE',
          noMesmoMomentoDaAnterior: false,
          regraRecurso: { publicacaoDeReferenciaAtoCodigo: 'AUSENTE' },
        },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: ['O documento contém referência não encontrada.'],
  });
});

it('não recusa referência ausente em regra deixada de fora', () => {
  const preparada = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'ausente' },
      ],
    },
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado).toBe(true);
});

it('avisa sobre regra de comprovação publicada alterada', () => {
  const base = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'antiga' },
      ],
    },
  });
  const preparada = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'outra' },
      ],
    },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toContain(
    'Regras de comprovação',
  );
});
