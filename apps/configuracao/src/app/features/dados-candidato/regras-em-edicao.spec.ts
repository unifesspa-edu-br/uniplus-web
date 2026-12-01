import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { RegrasEmEdicao } from './regras-em-edicao';

const recusa = (errors: ProblemDetails['errors']): ProblemDetails => ({
  type: 'about:blank',
  title: 'Requisição inválida',
  status: 422,
  code: 'uniplus.validation_failed',
  traceId: 't',
  errors,
});

function duasRegras(): RegrasEmEdicao {
  const regras = new RegrasEmEdicao();
  regras.acrescentar('SIM_OU_NAO');
  regras.acrescentar('SIM_OU_NAO');
  return regras;
}

describe('RegrasEmEdicao — recusa da API', () => {
  it('mostra junto da regra todas as causas que a API deu para ela', () => {
    const regras = duasRegras();

    const sobra = regras.aplicarRecusa(
      recusa([
        { field: 'regras[1].contribui', code: 'a', message: 'Valor não aceito.' },
        { field: 'regras[1].quando[0][0]', code: 'b', message: 'Condição não aceita.' },
      ]),
    );

    expect(sobra).toEqual([]);
    expect(regras.errosDasRegras()).toEqual({ 1: 'Valor não aceito. Condição não aceita.' });
  });

  it('não repete a causa que a API mandou duas vezes para a mesma regra', () => {
    const regras = duasRegras();
    const causa = { field: 'regras[0].contribui', code: 'a', message: 'Valor não aceito.' };

    regras.aplicarRecusa(recusa([causa, causa]));

    expect(regras.errosDasRegras()).toEqual({ 0: 'Valor não aceito.' });
  });

  it('devolve a causa sem campo, que não é de regra', () => {
    const regras = new RegrasEmEdicao();
    const geral = { code: 'c', message: 'Dado inativo.' };

    const sobra = regras.aplicarRecusa(recusa([geral]));

    expect(sobra).toEqual([geral]);
    expect(regras.errosDasRegras()).toEqual({});
  });

  it('devolve, sem marcar, a causa de regra que não está na tela', () => {
    const regras = duasRegras();
    const causa = { field: 'regras[9].contribui', code: 'a', message: 'Valor não aceito.' };

    const sobra = regras.aplicarRecusa(recusa([causa]));

    expect(sobra).toEqual([causa]);
    expect(regras.errosDasRegras()).toEqual({});
  });
});
