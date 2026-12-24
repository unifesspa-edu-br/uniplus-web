import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { MENSAGEM_SEM_RESPOSTA } from './mensagem-sem-resposta';
import type { ProblemDetails } from './problem-details';
import { ProblemI18nService } from './problem-i18n.service';
import { textoDaFalhaDaLeitura } from './texto-da-falha-da-leitura';

const RECUSA: ProblemDetails = {
  type: 'about:blank',
  title: 'A banca não foi encontrada',
  status: 404,
  code: 'uniplus.recurso.nao_encontrado',
  traceId: 't',
};

describe('textoDaFalhaDaLeitura', () => {
  it.each([
    ['recusa da API diz o título dela', RECUSA, undefined, RECUSA.title],
    ['erro sem resposta diz que o servidor não responde', null, new Error(), MENSAGEM_SEM_RESPOSTA],
    ['leitura sem falha não tem texto', null, undefined, null],
  ])('%s', (_regra, problema, erro, esperado) => {
    const leitura = { problem: signal(problema), error: signal<Error | undefined>(erro) };

    const texto = textoDaFalhaDaLeitura(leitura, TestBed.inject(ProblemI18nService));

    expect(texto).toBe(esperado);
  });
});
