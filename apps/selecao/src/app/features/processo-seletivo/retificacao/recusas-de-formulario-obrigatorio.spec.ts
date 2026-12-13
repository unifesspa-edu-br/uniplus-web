import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { recusasDeFormularioObrigatorio } from './recusas-de-formulario-obrigatorio';
import { documentoDaVersao } from './retificacao.testing';

const documento = {
  ...documentoDaVersao('Processo'),
  cronograma: {
    fases: [
      {
        chave: 'primeira',
        tipoFaseNome: 'Inscrição',
        tipoFaseCodigo: 'INSCRICAO',
        noMesmoMomentoDaAnterior: false,
      },
      {
        chave: 'segunda',
        tipoFaseNome: 'Habilitação',
        tipoFaseCodigo: 'HABILITACAO',
        noMesmoMomentoDaAnterior: false,
      },
    ],
  },
} as DocumentoDaConfiguracao;
const codigo = 'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio';
const problema: ProblemDetails = {
  type: 'about:blank',
  title: 'Título fictício',
  traceId: '',
  code: 'uniplus.selecao.validacao',
  status: 422,
  errors: [
    { field: '/cronograma/fases/1', code: codigo, message: 'Mensagem fictícia' },
    { field: '/cronograma/fases/0', code: codigo, message: 'Mensagem fictícia' },
  ],
};

describe('formulário obrigatório por fase', () => {
  it('identifica as fases na ordem do cronograma e orienta cada uma', () => {
    const resultado = recusasDeFormularioObrigatorio(problema, documento);
    expect(resultado.map((item) => item.nome)).toEqual(['Inscrição', 'Habilitação']);
    expect(resultado.map((item) => item.chave)).toEqual(['primeira', 'segunda']);
    expect(resultado.map((item) => item.mensagem)).toEqual([
      'Grave o formulário obrigatório desta fase nesta retificação.',
      'Grave o formulário obrigatório desta fase nesta retificação.',
    ]);
  });
});

function problemaIdentificado(identificador: string): ProblemDetails {
  return {
    ...problema,
    errors: [
      {
        field: '/cronograma/fases/0',
        code: codigo,
        message: 'Mensagem fictícia',
        identificadores: [{ lista: 'fases', identificador }],
      },
    ],
  };
}
it('associa a fase pelo código emitido pela API, mesmo com posição diferente', () => {
  const resultado = recusasDeFormularioObrigatorio(problemaIdentificado('HABILITACAO'), documento);
  expect(resultado.map((item) => item.chave)).toEqual(['segunda']);
});
