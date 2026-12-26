import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { MotivosDoDialogo, motivosDoDialogo } from './motivos-do-dialogo';
import { MotivosDoParecer } from './motivos-do-parecer';

const motivos = {
  disponiveis: signal([{ id: 'desfavoravel', descricao: 'Desfavorável' }]),
  carregando: signal(false),
  erro: signal(null),
  carregar: vi.fn(),
  recarregar: vi.fn(),
};
const cadastro = {
  favoraveis: signal([{ id: 'favoravel', descricao: 'Favorável' }]),
  carregando: signal(false),
  erro: signal(null),
  carregar: vi.fn(),
  recarregar: vi.fn(),
};

describe('motivos do diálogo', () => {
  it('usa os motivos fornecidos pelo ato', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MotivosDoDialogo, useValue: motivos }],
    });
    const catalogo = TestBed.runInInjectionContext(() => motivosDoDialogo());
    expect(catalogo.disponiveis()).toEqual([{ id: 'desfavoravel', descricao: 'Desfavorável' }]);
    catalogo.carregar();
    expect(motivos.carregar).toHaveBeenCalledOnce();
  });

  it('oferece os motivos favoráveis do cadastro quando o ato não fornece outros', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MotivosDoParecer, useValue: cadastro }],
    });
    const catalogo = TestBed.runInInjectionContext(() => motivosDoDialogo());
    expect(catalogo.disponiveis()).toEqual([{ id: 'favoravel', descricao: 'Favorável' }]);
    catalogo.recarregar();
    expect(cadastro.recarregar).toHaveBeenCalledOnce();
  });
});
