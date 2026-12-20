import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MotivoDaEdicaoDoProcesso } from '../../../editor/motivo-da-edicao-do-processo.service';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';

describe('Motivo atual da edição do processo', () => {
  it('vale nulo sem provedor específico', () => {
    expect(TestBed.inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO)()).toBeNull();
  });

  it('usa o sinal do motivo da página', () => {
    configurarPagina();
    const injetor = montarPagina().fixture.debugElement.injector;
    expect(injetor.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO)).toBe(
      injetor.get(MotivoDaEdicaoDoProcesso).idDoMotivo,
    );
  });
});
