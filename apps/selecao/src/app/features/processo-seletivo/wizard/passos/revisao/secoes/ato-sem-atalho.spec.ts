import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../servicos/publicacao-do-processo.service';
import { AtoDaPublicacaoComponent } from './ato-da-publicacao.component';

it('mantém a fase e esconde o atalho quando desabilitado', () => {
  TestBed.configureTestingModule({
    providers: [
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
        useValue: {
          fasesSemUnidadeDaRecusa: signal([{ codigo: 'FASE', nome: 'Inscrição' }]),
          erroDeDocumentoOuAto: signal(null),
        },
      },
      { provide: PublicacaoDoProcesso, useValue: { jaPublicado: signal(false) } },
    ],
  });
  const tela = TestBed.createComponent(AtoDaPublicacaoComponent);
  tela.componentRef.setInput('comAtalhoParaOPasso', false);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).toContain('Inscrição');
  expect(texto).not.toContain('Ir para a fase');
});
