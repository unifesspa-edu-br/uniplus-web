import { resolve } from 'node:path';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';

const folha = lerFolhaDeEstilo(resolve(__dirname, '../../../styles/components.css'));

describe('texto das células da tabela', () => {
  it('a regra do texto principal da linha declara o peso e nenhuma cor', () => {
    const principal = declaracoesDaRegra(folha, '.table-responsive__primary');

    expect(principal.get('font-weight')).toBe('var(--weight-medium)');
    expect(principal.has('color')).toBe(false);
  });

  it('a regra do nome que abre a linha mantém a cor de link declarada', () => {
    const alvo = declaracoesDaRegra(folha, '.table-responsive__alvo');

    expect(alvo.get('color')).toBe('var(--color-primary)');
  });
});
