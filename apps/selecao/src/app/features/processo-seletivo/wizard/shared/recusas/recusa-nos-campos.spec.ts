import { describe, expect, it } from 'vitest';
import { motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';
import { recusaNosCampos } from './recusa-nos-campos';

const campo = { field: 'valor', code: 'Valor.Invalido', message: 'Valor inválido.' };
const geral = { code: 'Geral.Invalido', message: 'Dados inválidos.' };
const problema = (errors: ProblemDetails['errors'], status = 422): ProblemDetails => ({
  type: 'about:blank',
  code: 'validacao',
  title: 'Título da raiz',
  detail: 'Motivo da raiz.',
  status,
  traceId: '',
  errors,
});
const recusar = (dados: ProblemDetails) =>
  recusaNosCampos(
    dados,
    (nome) => (nome === 'valor' ? nome : null),
    () => 'Valor da taxa',
    'Título informado',
  );

describe('recusa nos campos', () => {
  it('guarda mensagens de campo sem repetir mensagens iguais', () => {
    expect(recusar(problema([campo, campo])).campos.get('valor')).toEqual(['Valor inválido.']);
  });
  it('mostra causas gerais e de campo na ordem recebida com lugar e código', () => {
    expect(recusar(problema([geral, campo])).mensagens).toEqual([
      'Dados inválidos. (código Geral.Invalido)',
      'Valor da taxa: Valor inválido. (código Valor.Invalido)',
    ]);
  });
  it('usa somente o motivo da raiz para erro de servidor', () => {
    const dados = problema([campo], 500);
    expect(recusar(dados).mensagens).toEqual([motivoDaRecusa(dados)]);
  });
  it('usa o motivo da raiz e o título informado quando não há causas', () => {
    const dados = problema([]);
    expect(recusar(dados).mensagens).toEqual([motivoDaRecusa(dados)]);
    expect(recusar(dados).erro).toBe('Título informado');
  });
  it('junta apenas as mensagens das causas gerais', () => {
    expect(recusar(problema([campo, geral, { ...geral, message: 'Outra causa.' }])).erro).toBe(
      'Dados inválidos. Outra causa.',
    );
  });
});
