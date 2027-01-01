import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { ComprovanteDoRecursoPage } from './comprovante-do-recurso.page';

type Resposta = ReturnType<typeof okResult>;

function falhaTemporaria() {
  return { ok: false as const, problem: mockProblemDetails({ status: 503 }) };
}

async function assentar(tela: ComponentFixture<ComprovanteDoRecursoPage>): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver));
  TestBed.tick();
  tela.detectChanges();
}

function botaoTentarNovamente(tela: ComponentFixture<ComprovanteDoRecursoPage>) {
  return Array.from(
    (tela.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
  ).find((botao) => botao.textContent?.trim() === 'Tentar novamente');
}

describe('ComprovanteDoRecursoPage: troca de versão na nova tentativa', () => {
  it('trocar a versão recomeça o acompanhamento do comprovante', async () => {
    const daVersaoUm = new Subject<Resposta>();
    const daVersaoDois = new Subject<Resposta>();
    const obterComprovante = vi
      .fn()
      .mockReturnValueOnce(of(falhaTemporaria()))
      .mockReturnValueOnce(daVersaoUm)
      .mockReturnValueOnce(daVersaoDois);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: { obterComprovante, listarVersoes: () => of(okResult([])) },
        },
      ],
    });
    const tela = TestBed.createComponent(ComprovanteDoRecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.componentRef.setInput('numero', '1');
    tela.detectChanges();
    await assentar(tela);

    botaoTentarNovamente(tela)?.click();
    await assentar(tela);
    tela.componentRef.setInput('numero', '2');
    tela.detectChanges();
    await assentar(tela);
    daVersaoDois.next(falhaTemporaria() as never);
    daVersaoDois.complete();
    await assentar(tela);

    const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
    expect(obterComprovante).toHaveBeenLastCalledWith(
      { processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' },
      2,
    );
    expect(texto).not.toContain('também falhou');
    expect(botaoTentarNovamente(tela)).toBeDefined();
  });
});
