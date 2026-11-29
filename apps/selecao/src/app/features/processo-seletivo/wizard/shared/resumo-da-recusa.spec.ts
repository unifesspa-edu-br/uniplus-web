import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { resumoDaRecusa } from './resumo-da-recusa';

const TITULO = 'Título da raiz.';

function problema(
  errors:
    | { readonly field?: string; readonly code: string; readonly message?: string }[]
    | undefined,
  code = 'raiz',
): ProblemDetails {
  return {
    type: 'about:blank',
    title: TITULO,
    status: 422,
    code,
    traceId: 't',
    errors: errors?.map((erro) => ({ message: 'x', ...erro })),
  } as ProblemDetails;
}

const explicarConhecido = (erro: { readonly code: string }) =>
  erro.code === 'conhecido' ? 'Texto da tela.' : null;
const NENHUMA_NO_CAMPO = () => false;

describe('resumoDaRecusa', () => {
  it('explica cada erro uma vez, sem o título quando a tela explica todos', () => {
    const resumo = resumoDaRecusa(
      problema([
        { field: 'a', code: 'conhecido' },
        { field: 'b', code: 'conhecido' },
      ]),
      explicarConhecido,
      NENHUMA_NO_CAMPO,
      () => TITULO,
    );

    expect(resumo).toEqual(['Texto da tela.']);
  });

  it('mostra a mensagem da API da causa de campo que a tela não explica, sem o título', () => {
    const resumo = resumoDaRecusa(
      problema([
        { field: 'a', code: 'conhecido' },
        { field: 'b', code: 'outro' },
      ]),
      explicarConhecido,
      NENHUMA_NO_CAMPO,
      () => TITULO,
    );

    expect(resumo).toEqual(['Texto da tela.', 'x']);
  });

  it('a causa que a tela mostra junto do campo não entra no resumo', () => {
    const resumo = resumoDaRecusa(
      problema([
        { field: 'a', code: 'conhecido' },
        { field: 'b', code: 'outro', message: 'Do campo b.' },
      ]),
      explicarConhecido,
      (erro) => erro.field === 'a',
      () => TITULO,
    );

    expect(resumo).toEqual(['Do campo b.']);
  });

  it('sem erro de campo, explica a raiz pelo próprio code', () => {
    expect(
      resumoDaRecusa(
        problema(undefined, 'conhecido'),
        explicarConhecido,
        NENHUMA_NO_CAMPO,
        () => TITULO,
      ),
    ).toEqual(['Texto da tela.']);
  });

  it('sem erro de campo e sem explicação para a raiz, dá o título', () => {
    expect(resumoDaRecusa(problema([]), explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO)).toEqual(
      [TITULO],
    );
  });

  it('a causa geral entra com a própria mensagem e não pede o título da raiz', () => {
    const geral = { ...problema(undefined), errors: [{ code: 'geral', message: 'Bloqueado.' }] };

    expect(resumoDaRecusa(geral, explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO)).toEqual([
      'Bloqueado.',
    ]);
  });

  it('a causa geral vem depois das de campo e não esconde a de campo sem explicação', () => {
    const mista = {
      ...problema([
        { field: 'a', code: 'conhecido' },
        { field: 'b', code: 'outro' },
      ]),
      errors: [
        { field: 'a', code: 'conhecido', message: 'x' },
        { code: 'geral', message: 'Bloqueado.' },
        { field: 'b', code: 'outro', message: 'x' },
      ],
    };

    expect(resumoDaRecusa(mista, explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO)).toEqual([
      'Texto da tela.',
      'x',
      'Bloqueado.',
    ]);
  });

  it('a causa de campo vazio, a raiz do documento, é causa de campo e segue a explicação da tela', () => {
    const raiz = problema([{ field: '', code: 'conhecido' }]);

    expect(resumoDaRecusa(raiz, explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO)).toEqual([
      'Texto da tela.',
    ]);
  });

  it('a causa geral igual ao texto de um campo continua no resumo, e a repetida entre gerais não', () => {
    const mista = {
      ...problema([{ field: 'a', code: 'conhecido' }]),
      errors: [
        { field: 'a', code: 'conhecido', message: 'x' },
        { code: 'geral', message: 'Texto da tela.' },
        { code: 'geral', message: 'Texto da tela.' },
      ],
    };

    expect(resumoDaRecusa(mista, explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO)).toEqual([
      'Texto da tela.',
      'Texto da tela.',
    ]);
  });

  it('causa geral sem mensagem leva o texto da tela para o código', () => {
    const resumo = resumoDaRecusa(
      problema([
        { code: 'conhecido', message: '   ' },
        { code: 'outro', message: 'Mensagem inventada.' },
      ]),
      explicarConhecido,
      NENHUMA_NO_CAMPO,
      () => TITULO,
    );

    expect(resumo).toEqual(['Texto da tela.', 'Mensagem inventada.']);
  });

  it('a única causa, sem mensagem e sem texto da tela, leva o título', () => {
    const semMensagem = problema([{ field: 'campo', code: 'outro', message: '' }]);

    const resumo = resumoDaRecusa(semMensagem, explicarConhecido, NENHUMA_NO_CAMPO, () => TITULO);

    expect(resumo).toEqual([TITULO]);
  });
});
