import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { RecursosDaInscricaoPage } from './recursos-da-inscricao.page';
import { INSCRICAO_ROUTES } from '../inscricao.routes';

const prazo = {
  prazoDeRecursoId: 'prazo',
  resultado: { tipoNome: 'Classificação', publicadoEm: '2027-01-26T21:00:00Z' },
  prazo: { encerraEm: '2027-01-29T03:00:00Z' },
  decisoesContestaveis: [{ descricao: 'Nota', lugar: 'Resultado' }],
  recurso: null,
  impedimento: null,
  podeApresentar: true,
  podeAlterar: false,
};

describe('RecursosDaInscricaoPage', () => {
  it('abre pela rota da inscrição e consulta o processo indicado', async () => {
    const listar = vi.fn(() => of(okResult([])));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [{ path: 'inscricao', children: INSCRICAO_ROUTES }],
          withComponentInputBinding(),
        ),
        { provide: RecursosDaInscricaoApi, useValue: { listar } },
      ],
    });
    const navegador = await RouterTestingHarness.create();
    const pagina = await navegador.navigateByUrl(
      '/inscricao/processo/recursos',
      RecursosDaInscricaoPage,
    );
    expect(pagina.processoId()).toBe('processo');
    expect(listar).toHaveBeenCalledWith('processo');
  });

  it('mostra o carregamento e os dados de cada prazo', async () => {
    const resposta = new Subject<ReturnType<typeof okResult<(typeof prazo)[]>>>();
    TestBed.configureTestingModule({
      imports: [RecursosDaInscricaoPage],
      providers: [
        provideRouter([]),
        { provide: RecursosDaInscricaoApi, useValue: { listar: () => resposta } },
      ],
    });
    const tela = TestBed.createComponent(RecursosDaInscricaoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Carregando');
    resposta.next(okResult([prazo]));
    resposta.complete();
    await Promise.resolve();
    TestBed.inject(ApplicationRef).tick();
    tela.detectChanges();
    expect(elemento.textContent).toContain('Classificação');
    expect(elemento.textContent).toContain('Nota (Resultado)');
    expect(elemento.textContent).toContain('horário de Belém');
    expect(elemento.textContent).toContain('Você ainda não enviou recurso');
    expect(elemento.querySelector('li a')?.getAttribute('href')).toBe(
      '/inscricao/processo/recursos/prazo',
    );
  });

  it('mostra quando não há prazos', async () => {
    TestBed.configureTestingModule({
      imports: [RecursosDaInscricaoPage],
      providers: [
        provideRouter([]),
        { provide: RecursosDaInscricaoApi, useValue: { listar: () => of(okResult([])) } },
      ],
    });
    const tela = TestBed.createComponent(RecursosDaInscricaoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Nenhum recurso disponível');
  });

  it('permite nova tentativa após falha de comunicação', async () => {
    const listar = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('Falha')))
      .mockReturnValue(of(okResult([])));
    TestBed.configureTestingModule({
      imports: [RecursosDaInscricaoPage],
      providers: [provideRouter([]), { provide: RecursosDaInscricaoApi, useValue: { listar } }],
    });
    const tela = TestBed.createComponent(RecursosDaInscricaoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const botao = [...(tela.nativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Tentar novamente'),
    );
    expect(botao).toBeDefined();
    botao?.click();
    await tela.whenStable();
    tela.detectChanges();
    expect(listar).toHaveBeenCalledTimes(2);
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Nenhum recurso disponível');
  });

  it('mostra a recusa definitiva sem oferecer nova tentativa', async () => {
    const problem = mockProblemDetails({ status: 404, detail: 'Você não tem inscrição.' });
    TestBed.configureTestingModule({
      imports: [RecursosDaInscricaoPage],
      providers: [
        provideRouter([]),
        { provide: RecursosDaInscricaoApi, useValue: { listar: () => of({ ok: false, problem }) } },
      ],
    });
    const tela = TestBed.createComponent(RecursosDaInscricaoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Você não tem inscrição.');
    expect((tela.nativeElement as HTMLElement).textContent).not.toContain('Tentar novamente');
  });
});
