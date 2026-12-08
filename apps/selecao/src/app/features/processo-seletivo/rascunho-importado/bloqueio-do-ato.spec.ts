import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { AtoDaPublicacaoComponent } from '../wizard/passos/revisao/secoes/ato-da-publicacao.component';

const provedores = [
  ProcessoSeletivoStore,
  {
    provide: RecusasDaPublicacao,
    useValue: { recusas: signal([]), rascunhoAlterado: signal(false) },
  },
  { provide: CatalogoDeFases, useValue: { fasePorId: signal(new Map()) } },
  {
    provide: ProntidaoDaPublicacao,
    useValue: { carregando: signal(true), erro: signal(null), tiposAto: signal([]) },
  },
  {
    provide: ConferenciaDaPublicacao,
    useValue: { fasesSemUnidadeDaRecusa: signal([]), erroDeDocumentoOuAto: signal(null) },
  },
  { provide: PublicacaoDoProcesso, useValue: { jaPublicado: signal(false) } },
];

function montar() {
  TestBed.configureTestingModule({ providers: provedores });
  const store = TestBed.inject(ProcessoSeletivoStore);
  const tela = TestBed.createComponent(AtoDaPublicacaoComponent);
  tela.detectChanges();
  return { store, tela };
}

function camposDoAto(elemento: HTMLElement): HTMLInputElement[] {
  return Array.from(elemento.querySelectorAll('.form-grid input, .form-grid select'));
}

it('mantém os campos do ato travados enquanto a publicação não é confirmada', () => {
  const { store, tela } = montar();
  const campos = camposDoAto(tela.nativeElement);
  expect(campos.length).toBeGreaterThan(0);
  expect(campos.every((campo) => !campo.disabled)).toBe(true);
  store.publicacaoNaoConfirmada.set(true);
  tela.detectChanges();
  expect(campos.every((campo) => campo.disabled)).toBe(true);
  store.publicacaoNaoConfirmada.set(false);
  tela.detectChanges();
  const camposLiberados = camposDoAto(tela.nativeElement);
  expect(camposLiberados.length).toBeGreaterThan(0);
  expect(camposLiberados.every((campo) => !campo.disabled)).toBe(true);
});
