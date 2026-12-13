import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';
import { RotulosDoCatalogo } from './rotulos-do-catalogo';

function configurar(): void {
  TestBed.configureTestingModule({ providers: provedores() });
  TestBed.overrideComponent(ParteDeBancasDaRetificacaoComponent, {
    set: { template: '{{ formularios()[0].rotulo }}' },
  });
}

function provedores() {
  return [
    {
      provide: RetificacaoEmEdicao,
      useValue: {
        documento: signal({ formularios: [{ codigo: 'CODIGO' }] }),
        reservas: signal(null),
      },
    },
    { provide: RotulosDoCatalogo, useValue: { mapa: signal(new Map()), adicionar: vi.fn() } },
    { provide: CatalogoDeBancas, useValue: { bancas: signal([]) } },
  ];
}

it('mostra nome legível para formulário sem título', () => {
  configurar();
  const tela = TestBed.createComponent(ParteDeBancasDaRetificacaoComponent);
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Formulário sem título informado');
});
