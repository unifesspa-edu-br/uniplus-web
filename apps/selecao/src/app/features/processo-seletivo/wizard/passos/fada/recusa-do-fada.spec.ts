import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { type CampoDoFada, recusaDoFada } from './recusa-do-fada';

const TITULO = 'A configuração do Fator de Atenuação foi recusada.';
const TODOS: ReadonlySet<CampoDoFada> = new Set([
  'regra',
  'fator',
  'teto',
  'baseLegal',
  'dadoElegibilidade',
]);

function problemaComStatus(status: number, errors: ProblemValidationError[]): ProblemDetails {
  return { type: 'about:blank', title: TITULO, status, code: 'recusa', traceId: '', errors };
}

function problema(...errors: ProblemValidationError[]): ProblemDetails {
  return problemaComStatus(422, errors);
}

describe('recusaDoFada', () => {
  it('põe a causa de campo junto do campo, inclusive a do campo dentro da regra', () => {
    const causa = {
      field: 'regra.codigo',
      code: 'regra_inexistente',
      message: 'Regra inexistente.',
    };

    const recusa = recusaDoFada(problema(causa), TITULO, TODOS);

    expect(recusa.porCampo.get('regra')?.map((item) => item.mensagem)).toEqual([
      'Regra inexistente.',
    ]);
    expect(recusa.mensagens).toEqual([
      'Regra do Fator de Atenuação: Regra inexistente. (código regra_inexistente)',
    ]);
  });

  it('leva à mensagem do passo a causa de campo que não está na tela', () => {
    const causa = { field: 'teto', code: 'teto_invalido', message: 'Teto inválido.' };

    const recusa = recusaDoFada(problema(causa), TITULO, new Set());

    expect(recusa.porCampo.size).toBe(0);
    expect(recusa.mensagens).toHaveLength(1);
    expect(recusa.mensagens[0]).toBe('Teto inválido. (código teto_invalido)');
  });

  it('não perde nenhuma causa: de campo, indexada de lista que o passo não tem e sem campo', () => {
    const recusa = recusaDoFada(
      problema(
        { field: 'fator', code: 'fator_invalido', message: 'Fator inválido.' },
        { field: 'municipios[2]', code: 'municipio_repetido', message: 'Município repetido.' },
        { code: 'processo_publicado', message: 'O processo já foi publicado.' },
      ),
      TITULO,
      TODOS,
    );

    expect(recusa.porCampo.get('fator')?.[0].mensagem).toBe('Fator inválido.');
    expect(recusa.mensagens).toHaveLength(3);
    expect(recusa.mensagens[0]).toBe(
      'Multiplicador da nota: Fator inválido. (código fator_invalido)',
    );
    expect(recusa.mensagens[1]).toContain('Município repetido.');
    expect(recusa.mensagens[2]).toContain('O processo já foi publicado.');
  });

  it('dá o título só à recusa sem causa nenhuma', () => {
    expect(recusaDoFada(problema(), TITULO, TODOS).mensagens).toEqual([TITULO]);
  });

  it.each([[[]], [[{ field: 'teto', code: 'teto_invalido', message: 'Teto inválido.' }]]])(
    'na falha do servidor (500), com ou sem causas (%j), mostra só o título',
    (errors) => {
      const recusa = recusaDoFada(problemaComStatus(500, errors), TITULO, TODOS);

      expect(recusa.porCampo.size).toBe(0);
      expect(recusa.mensagens).toEqual([TITULO]);
    },
  );

  it('no 409 com causa de campo, põe a causa junto do campo', () => {
    const causa = { field: 'teto', code: 'teto_invalido', message: 'Teto inválido.' };

    const recusa = recusaDoFada(problemaComStatus(409, [causa]), TITULO, TODOS);

    expect(recusa.porCampo.get('teto')?.map((item) => item.mensagem)).toEqual(['Teto inválido.']);
    expect(recusa.mensagens).toEqual(['Teto (opcional): Teto inválido. (código teto_invalido)']);
  });

  it('mostra uma só vez a causa repetida no resumo', () => {
    const causa = { field: 'fator', code: 'invalido', message: 'Fator inválido.' };
    expect(recusaDoFada(problema(causa, causa), TITULO, TODOS).mensagens).toEqual([
      'Multiplicador da nota: Fator inválido. (código invalido)',
    ]);
  });

  it('mostra uma vez a mesma linha de campos sem lugar conhecido', () => {
    const causas = [
      { field: 'desconhecido', code: 'invalido', message: 'Erro.' },
      { field: 'outro', code: 'invalido', message: 'Erro.' },
    ];
    expect(recusaDoFada(problema(...causas), TITULO, TODOS).mensagens).toEqual([
      'Erro. (código invalido)',
    ]);
  });

  it('mantém as linhas quando os lugares são diferentes', () => {
    const causas = [
      { field: 'fator', code: 'invalido', message: 'Erro.' },
      { field: 'teto', code: 'invalido', message: 'Erro.' },
    ];
    expect(recusaDoFada(problema(...causas), TITULO, TODOS).mensagens).toEqual([
      'Multiplicador da nota: Erro. (código invalido)',
      'Teto (opcional): Erro. (código invalido)',
    ]);
  });

  it('usa o detalhe da raiz quando não há causas', () => {
    const resposta = { ...problema(), detail: 'Detalhe da recusa.' };
    expect(recusaDoFada(resposta, TITULO, TODOS).mensagens).toEqual(['Detalhe da recusa.']);
  });
});
