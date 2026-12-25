import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { falhasNasMarcacoes } from './recusas-das-marcacoes';

const ENVIADAS = [{ chave: 'renda' }, { chave: 'endereco' }];
const TABELA = { prefixos: ['uniplus.selecao.'], textos: {} };

function recusa(errors: ProblemDetails['errors']): ProblemDetails {
  const code = 'uniplus.validacao.regra';
  return { type: 'about:blank', title: 'Recusado', status: 422, code, traceId: '', errors };
}

function causa(message: string, field?: string, identificador?: string) {
  return {
    code: 'uniplus.validacao.regra',
    message,
    field,
    identificadores: identificador ? [{ lista: 'marcacoes', identificador }] : undefined,
  };
}

describe('recusas das marcações', () => {
  it('liga a causa à marcação pelo identificador ou pela posição, e junta as do mesmo item', () => {
    const falhas = falhasNasMarcacoes(
      recusa([
        causa('Falta marcar.', undefined, 'renda'),
        causa('Resposta inválida.', 'marcacoes[0].resposta'),
        causa('Não se aplica.', 'marcacoes[1]'),
      ]),
      ENVIADAS,
      TABELA,
    );

    expect(falhas).toEqual({
      renda: 'Falta marcar. Resposta inválida.',
      endereco: 'Não se aplica.',
    });
  });

  it('deixa de fora a causa de outro campo e a de marcação que não foi enviada', () => {
    const falhas = falhasNasMarcacoes(
      recusa([
        causa('Observação longa.', 'observacao'),
        causa('Item desconhecido.', undefined, 'outro'),
        causa('Fora da lista.', 'marcacoes[9]'),
      ]),
      ENVIADAS,
      TABELA,
    );

    expect(falhas).toEqual({});
  });
});
