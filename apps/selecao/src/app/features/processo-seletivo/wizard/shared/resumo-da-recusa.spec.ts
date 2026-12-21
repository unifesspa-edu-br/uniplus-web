import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { resumoDaRecusa } from './resumo-da-recusa';

const problema: ProblemDetails = {
  type: 'https://exemplo.test/erros/raiz',
  title: 'Título.',
  status: 422,
  code: 'raiz',
  traceId: 't',
  errors: [],
};
const explicar = (causa: { code: string }) =>
  causa.code === 'conhecido' ? 'Campo: texto da tela.' : null;
const titulo = () => 'Título.';

describe('resumo da recusa', () => {
  it('mostra uma vez o mesmo texto da tela para causas de campos distintos', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [
        { field: 'a', code: 'conhecido', message: 'Texto da API.' },
        { field: 'b', code: 'conhecido', message: 'Texto da API.' },
      ],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual([
      'Campo: texto da tela. (código conhecido)',
    ]);
  });
  it('mantém a ordem das causas de campo e gerais e prefere o texto da tela', () => {
    const resposta = {
      ...problema,
      errors: [
        { field: 'a', code: 'conhecido', message: 'Texto da API.' },
        { code: 'geral', message: 'Mensagem geral.' },
        { field: 'b', code: 'outro', message: 'Mensagem do campo.' },
      ],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual([
      'Campo: texto da tela. (código conhecido; entenda a recusa em https://exemplo.test/erros/conhecido)',
      'Mensagem geral. (código geral; entenda a recusa em https://exemplo.test/erros/geral)',
      'Mensagem do campo. (código outro; entenda a recusa em https://exemplo.test/erros/outro)',
    ]);
  });
  it('mostra uma vez a mesma linha para nomes distintos do campo de resolução', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [
        { field: 'resolucaoPesoAreaEnem', code: 'outro', message: 'Erro.' },
        { field: '$.resolucaoPesoAreaEnem', code: 'outro', message: 'Erro.' },
      ],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual(['Erro. (código outro)']);
  });
  it('mantém as linhas quando a tela explica lugares diferentes', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [
        { field: 'a', code: 'outro', message: 'Erro.' },
        { field: 'b', code: 'outro', message: 'Erro.' },
      ],
    };
    expect(resumoDaRecusa(resposta, (causa) => `${causa.field}: Erro.`, titulo)).toEqual([
      'a: Erro. (código outro)',
      'b: Erro. (código outro)',
    ]);
  });
  it('prefere as mensagens gerais da API e explica a causa sem mensagem', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [
        { code: 'conhecido', message: 'Primeira.' },
        { code: 'conhecido', message: 'Segunda.' },
        { code: 'conhecido', message: '' },
      ],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual([
      'Primeira. (código conhecido)',
      'Segunda. (código conhecido)',
      'Campo: texto da tela. (código conhecido)',
    ]);
  });
  it('a causa de campo vazio, a raiz do documento, segue a explicação da tela', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [{ field: '', code: 'conhecido', message: 'Texto da API.' }],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual([
      'Campo: texto da tela. (código conhecido)',
    ]);
  });
  it('mantém a causa geral com o texto do campo e remove a causa geral repetida', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [
        { field: 'a', code: 'conhecido', message: 'Texto da API.' },
        { code: 'geral', message: 'Campo: texto da tela.' },
        { code: 'geral', message: 'Campo: texto da tela.' },
      ],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual([
      'Campo: texto da tela. (código conhecido)',
      'Campo: texto da tela. (código geral)',
    ]);
  });
  it('usa o título quando a causa não tem texto', () => {
    const resposta = { ...problema, type: 'about:blank', errors: [{ code: 'outro', message: '' }] };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual(['Título. (código outro)']);
  });
  it('usa o título e o código da causa de campo sem mensagem e sem explicação', () => {
    const resposta = {
      ...problema,
      type: 'about:blank',
      errors: [{ field: 'campo', code: 'outro', message: '' }],
    };
    expect(resumoDaRecusa(resposta, explicar, titulo)).toEqual(['Título. (código outro)']);
  });
  it('explica a raiz quando não há causas', () => {
    expect(resumoDaRecusa({ ...problema, code: 'conhecido' }, explicar, titulo)).toEqual([
      'Campo: texto da tela.',
    ]);
    expect(resumoDaRecusa(problema, explicar, titulo)).toEqual(['Título.']);
  });
});
