import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';
import { RotulosDoCatalogo } from './rotulos-do-catalogo';

function configurarTeste(): void {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: RetificacaoEmEdicao,
        useValue: { documento: signal(null), reservas: signal(null) },
      },
      { provide: RotulosDoCatalogo, useValue: { mapa: signal(new Map()), adicionar: vi.fn() } },
      { provide: CatalogoDeBancas, useValue: { bancas: signal([]) } },
    ],
  });
}

it('mostra um nome legível quando a fase não tem nome', () => {
  configurarTeste();
  TestBed.overrideComponent(ParteDeBancasDaRetificacaoComponent, {
    set: { template: '{{ nome() }}' },
  });
  const tela = TestBed.createComponent(ParteDeBancasDaRetificacaoComponent);
  tela.componentRef.setInput('fase', { chave: 'CHAVE_INTERNA' });
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Fase sem nome informado');
});
