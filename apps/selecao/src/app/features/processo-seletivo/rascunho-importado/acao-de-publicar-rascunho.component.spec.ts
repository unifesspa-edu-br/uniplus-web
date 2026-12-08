import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterLink, provideRouter } from '@angular/router';
import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';

@Component({ selector: 'sel-dialogo-de-confirmacao-da-publicacao', template: '' })
class DialogoSimulado {
  readonly confirmacao = input<unknown>();
  readonly salvando = input(false);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
}

function montar() {
  const validar = vi.fn(() => ({ valid: true, messages: [] as string[] }));
  const persistir = vi.fn().mockResolvedValue({ valid: true });
  const falha = signal<null | {
    type: string;
    title: string;
    code: string;
    traceId: string;
    status: number;
    errors: { field: string; code: string; message: string }[];
  }>(null);
  const naoConfirmada = signal(false);
  const obter = vi.fn(() => of(apiOk({}, 200, new HttpHeaders({ ETag: '1' }))));
  const conferirRevisao = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          salvando: signal(false),
          publicacaoNaoConfirmada: naoConfirmada,
          processoSeletivoId: signal('exemplo'),
          draft: () => ({
            cronograma: { fases: [] },
            publicacao: {
              numero: '1',
              ato: { tipoAtoCodigo: 'edital' },
              periodoInscricaoInicio: '',
              periodoInscricaoFim: '',
            },
          }),
        },
      },
      { provide: OperacoesDePublicacaoDoRascunho, useValue: { falhaDaPublicacao: falha } },
      { provide: ConferenciaDaPublicacao, useValue: { validar } },
      { provide: PublicacaoDoProcesso, useValue: { persistir } },
      { provide: ProntidaoDaPublicacao, useValue: { tiposAto: () => [] } },
      { provide: CatalogoDeFases, useValue: { fasePorId: () => new Map() } },
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
      {
        provide: RascunhoAbertoService,
        useValue: { conferirRevisao, revisaoDivergente: signal(false) },
      },
      { provide: CadastroInicial, useValue: { obterDetalhe: vi.fn() } },
    ],
  });
  TestBed.overrideComponent(AcaoDePublicarRascunhoComponent, {
    set: { imports: [DialogoSimulado, RouterLink] },
  });
  const tela = TestBed.createComponent(AcaoDePublicarRascunhoComponent);
  tela.detectChanges();
  return { tela, validar, persistir, falha, naoConfirmada, obter, conferirRevisao };
}

describe('ação de publicação do rascunho', () => {
  it('mostra todas as pendências e não envia', () => {
    const { tela, validar, persistir } = montar();
    validar.mockReturnValue({
      valid: false,
      messages: ['Primeira pendência', 'Segunda pendência'],
    });
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Primeira pendência');
    expect(tela.nativeElement.textContent).toContain('Segunda pendência');
    expect(persistir).not.toHaveBeenCalled();
  });
  it('impede a ação quando há revisão divergente ou fase desconhecida', () => {
    const { tela, persistir } = montar();
    tela.componentRef.setInput('impedido', true);
    tela.detectChanges();
    expect((tela.nativeElement.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    expect(persistir).not.toHaveBeenCalled();
  });
  it('mostra todas as causas da resposta de publicação', () => {
    const { tela, falha } = montar();
    falha.set({
      type: 'https://exemplo.test/erro',
      title: 'Recusado',
      code: 'ERRO',
      traceId: '',
      status: 422,
      errors: [
        { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
        { field: '/segundo', code: 'DOIS', message: 'Segunda causa' },
      ],
    });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('/primeiro');
    expect(tela.nativeElement.textContent).toContain('Primeira causa');
    expect(tela.nativeElement.textContent).toContain('/segundo');
    expect(tela.nativeElement.textContent).toContain('Segunda causa');
  });
  it('relê o rascunho antes de liberar uma nova tentativa', async () => {
    const { tela, naoConfirmada, obter, conferirRevisao } = montar();
    naoConfirmada.set(true);
    tela.detectChanges();
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await tela.whenStable();
    expect(obter).toHaveBeenCalledWith('exemplo');
    expect(conferirRevisao).toHaveBeenCalledWith('1');
    expect(naoConfirmada()).toBe(false);
  });
  it('só grava após a confirmação e navega depois do sucesso', async () => {
    const { tela, persistir } = montar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (tela.nativeElement.querySelector('button') as HTMLButtonElement).click();
    tela.detectChanges();
    expect(persistir).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
    const dialogo = tela.debugElement.query(By.directive(DialogoSimulado))
      .componentInstance as DialogoSimulado;
    dialogo.confirmar.emit();
    await tela.whenStable();
    expect(persistir).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/processo-seletivo', 'exemplo']);
  });
  it('oferece o processo e preserva a mensagem no conflito', () => {
    const { tela, falha } = montar();
    falha.set({
      type: 'https://exemplo.test/erro',
      title: 'Já publicado',
      code: 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado',
      traceId: '',
      status: 409,
      errors: [],
    });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Já publicado');
    expect(tela.nativeElement.textContent).toContain(
      'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado',
    );
    expect(tela.nativeElement.querySelector('a[href="/processo-seletivo/exemplo"]')).not.toBeNull();
  });
});
