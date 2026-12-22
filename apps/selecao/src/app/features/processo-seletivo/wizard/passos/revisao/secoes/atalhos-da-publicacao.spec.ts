import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { passoPeloRotulo } from '../destino-das-pendencias';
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

function configurarRecusas(recusa = RECUSA): void {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      {
        provide: RecusasDaPublicacao,
        useValue: {
          recusas: signal([recusa]),
          rascunhoAlterado: signal(false),
          destino: signal(null),
        },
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

const PASSO_DE_VAGAS = passoPeloRotulo('Vagas').indice;
const RECUSA_DO_MOMENTO = {
  ...RECUSA,
  campo: '/preenchimentoDasVagas/regraDoMomentoDoRemanejamento',
};

function clicar(tela: HTMLElement, texto: string): HTMLButtonElement {
  const botao = [...tela.querySelectorAll('button')].find((b) => b.textContent?.includes(texto));
  if (!botao) throw new Error(`Botão ${texto} ausente`);
  botao.click();
  return botao;
}

it('a recusa do momento leva ao campo dela no passo Vagas', () => {
  configurarRecusas(RECUSA_DO_MOMENTO);
  const tela = TestBed.createComponent(RecusasDaPublicacaoComponent);
  tela.detectChanges();
  clicar(tela.nativeElement, 'Ir ao campo');
  const store = TestBed.inject(ProcessoSeletivoStore);
  expect(store.campoDasVagasEmFoco()).toBe('momento');
  expect(store.passoAtual()).toBe(PASSO_DE_VAGAS);
  expect(TestBed.inject(RecusasDaPublicacao).destino()).toBeNull();
});

it('com uma gravação em andamento, a recusa do momento não muda de passo', () => {
  configurarRecusas(RECUSA_DO_MOMENTO);
  const tela = TestBed.createComponent(RecusasDaPublicacaoComponent);
  tela.detectChanges();
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.salvando.set(true);
  clicar(tela.nativeElement, 'Ir ao campo');
  expect(store.campoDasVagasEmFoco()).toBeNull();
  expect(store.passoAtual()).toBe(0);
});

function configurarPendencia(campoDasVagas: 'momento' | undefined) {
  const item = { ...ITEM, passo: { indice: PASSO_DE_VAGAS, nome: 'Vagas' }, campoDasVagas };
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      { provide: ProntidaoDaPublicacao, useValue: { carregando: signal(false) } },
      {
        provide: ConferenciaDaPublicacao,
        useValue: {
          estruturalOk: signal(false),
          gruposEstruturais: signal([{ dimensao: 'vagas', ok: false, itens: [item] }]),
        },
      },
    ],
  });
}

it.each(['momento', undefined] as const)(
  'a pendência leva ao passo e, quando há, ao campo: %s',
  (campo) => {
    configurarPendencia(campo);
    const tela = TestBed.createComponent(ConformidadeEstruturalComponent);
    tela.detectChanges();
    const store = TestBed.inject(ProcessoSeletivoStore);
    const goTo = vi.spyOn(store, 'goTo');
    const botao = clicar(tela.nativeElement, 'Ir para Vagas');
    expect(goTo).toHaveBeenCalledWith(PASSO_DE_VAGAS);
    expect(store.campoDasVagasEmFoco()).toBe(campo ?? null);
    expect(botao.getAttribute('aria-describedby')).toBe('mensagem orientacao');
  },
);
