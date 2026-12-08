import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { ProntidaoDaPublicacao } from '../prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../servicos/conferencia-da-publicacao.service';
import { ConformidadeEstruturalComponent } from './conformidade-estrutural.component';
import { RecusasDaPublicacaoComponent } from './recusas-da-publicacao.component';

const ITEM = {
  codigo: 'distribuicao_vagas_oferta_sem_grupo_area_enem',
  mensagem: 'Pendente',
  ok: false,
  idDaMensagem: 'mensagem',
  orientacao: { id: 'orientacao', texto: 'Regrave o passo Vagas.' },
  passo: { indice: 1, nome: 'Vagas' },
  referencia: null,
};

function configurarConformidade(): void {
  TestBed.configureTestingModule({
    providers: [
      { provide: ProcessoSeletivoStore, useValue: { emConsulta: signal(false) } },
      { provide: ProntidaoDaPublicacao, useValue: { carregando: signal(false) } },
      {
        provide: ConferenciaDaPublicacao,
        useValue: {
          estruturalOk: signal(false),
          gruposEstruturais: signal([{ dimensao: 'vagas', ok: false, itens: [ITEM] }]),
        },
      },
    ],
  });
}

it('sem atalho esconde a orientação do passo e mantém a atualização', () => {
  configurarConformidade();
  const tela = TestBed.createComponent(ConformidadeEstruturalComponent);
  tela.componentRef.setInput('comAtalhoParaOPasso', false);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).not.toContain('Ir para Vagas');
  expect(texto).not.toContain('Regrave o passo Vagas.');
  expect(texto).toContain('Atualizar checklist');
});

const RECUSA = {
  campo: '/cronograma/fases/0',
  codigo: 'codigo',
  mensagem: 'Corrija.',
  identificadores: [],
  ordem: 0,
  resposta: 1,
  origem: 'publicacao',
  aConferir: false,
  pagina: null,
};

function configurarRecusas(): void {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      {
        provide: RecusasDaPublicacao,
        useValue: { recusas: signal([RECUSA]), rascunhoAlterado: signal(false) },
      },
    ],
  });
}

it('sem atalho mostra o ponto do documento em cada recusa', () => {
  configurarRecusas();
  const tela = TestBed.createComponent(RecusasDaPublicacaoComponent);
  tela.componentRef.setInput('comAtalhoParaOPasso', false);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).toContain('/cronograma/fases/0');
  expect(texto).not.toContain('Sem campo nesta tela.');
  expect(texto).not.toContain('Ir ao campo');
});
