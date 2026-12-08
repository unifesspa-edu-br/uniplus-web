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

it('oculta as fases sem unidade quando o atalho está desabilitado', () => {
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
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.querySelector('#revisao-fase-sem-unidade')).toBeNull();
  tela.componentRef.setInput('comAtalhoParaOPasso', true);
  tela.detectChanges();
  expect(elemento.querySelector('#revisao-fase-sem-unidade ~ ul')?.textContent).toContain(
    'Ir para a fase Inscrição',
  );
});
