import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';

describe('AnuncioDaInscricao', () => {
  it('cria uma ocorrência para cada ação e limpa sem criar outra', () => {
    TestBed.configureTestingModule({ providers: [AnuncioDaInscricao] });
    const anuncio = TestBed.inject(AnuncioDaInscricao);
    anuncio.dizer('a');
    const primeira = anuncio.aviso();
    anuncio.dizer('a');
    const segunda = anuncio.aviso();
    expect(primeira).toEqual({ texto: 'a', ocorrencia: 1 });
    expect(segunda).toEqual({ texto: 'a', ocorrencia: 2 });
    expect(segunda).not.toBe(primeira);
    anuncio.limpar();
    expect(anuncio.aviso()).toEqual({ texto: '', ocorrencia: 2 });
  });
});
