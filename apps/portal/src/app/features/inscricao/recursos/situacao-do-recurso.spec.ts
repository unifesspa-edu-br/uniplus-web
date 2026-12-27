import { describe, expect, it } from 'vitest';
import type { RecursoDaInscricaoDto, RecursoDto } from '@uniplus/shared-data/selecao';
import { FORA_DO_PRAZO, prazoTerminou } from './situacao-do-recurso';

describe('prazoTerminou', () => {
  it('não presume o fim do prazo quando a alteração está indisponível', () => {
    const naLista = { impedimento: null } as RecursoDaInscricaoDto;
    const recurso = { podeAlterar: false } as RecursoDto;
    expect(prazoTerminou({ naLista, gravado: { recurso, eTag: '"1"' } })).toBe(false);
  });

  it('reconhece o impedimento de prazo enviado pela API', () => {
    const naLista = { impedimento: { codigo: FORA_DO_PRAZO } } as RecursoDaInscricaoDto;
    expect(prazoTerminou({ naLista, gravado: null })).toBe(true);
  });
});
