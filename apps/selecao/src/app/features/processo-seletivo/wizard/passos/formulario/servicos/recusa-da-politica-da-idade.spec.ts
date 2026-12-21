import type { ProblemDetails } from '@uniplus/shared-core/http';

import { causasDaPoliticaDaIdade } from './recusa-da-politica-da-idade';

const problema: ProblemDetails = {
  type: 'about:blank',
  title: 'Política recusada',
  detail: 'Escolha uma fase existente.',
  status: 422,
  code: 'politica.recusada',
  traceId: '',
};

describe('Recusa da política de apuração da idade', () => {
  it('mostra as causas em ordem sem repetir a mesma linha', () => {
    const primeira = { field: 'faseId', message: 'Fase ausente.', code: 'fase.ausente' };
    const segunda = { field: 'data', message: 'Data inválida.', code: 'data.invalida' };
    expect(causasDaPoliticaDaIdade({ ...problema, errors: [primeira, segunda, primeira] })).toEqual(
      [
        'Fase de referência da apuração: Fase ausente. (código fase.ausente)',
        'Data de apuração: Data inválida. (código data.invalida)',
      ],
    );
  });

  it('mostra o detalhe quando não há causas', () => {
    expect(causasDaPoliticaDaIdade(problema)).toEqual(['Escolha uma fase existente.']);
  });

  it('mantém causas gerais e campos desconhecidos sem atribuir um controle', () => {
    expect(
      causasDaPoliticaDaIdade({
        ...problema,
        errors: [
          { message: 'Recusa geral.', code: 'geral' },
          { field: '', message: 'Campo desconhecido.', code: 'campo' },
        ],
      }),
    ).toEqual(['Recusa geral. (código geral)', 'Campo desconhecido. (código campo)']);
  });
});

it('preserva campos diferentes com a mesma mensagem e elimina repetição exata', () => {
  const causa = { field: 'outro', message: 'Confira.', code: 'erro' };
  const outra = { ...causa, field: 'desconhecido' };
  expect(causasDaPoliticaDaIdade({ ...problema, errors: [causa, outra, causa] })).toEqual([
    'Confira. (código erro)',
    'Confira. (código erro)',
  ]);
});

it('distingue campo ausente de vazio', () => {
  const causa = { message: 'Confira.', code: 'erro' };
  expect(
    causasDaPoliticaDaIdade({ ...problema, errors: [causa, { ...causa, field: '' }, causa] }),
  ).toEqual(['Confira. (código erro)', 'Confira. (código erro)']);
});
