import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';

describe('AnuncioDaInscricao', () => {
  it('limpa sem criar outra ocorrência', () => {
    TestBed.configureTestingModule({ providers: [AnuncioDaInscricao] });
    const anuncio = TestBed.inject(AnuncioDaInscricao);
    anuncio.dizer('a');
    const ocorrencia = anuncio.aviso().ocorrencia;
    anuncio.limpar();
    expect(anuncio.aviso()).toEqual({ texto: '', ocorrencia });
  });
});
