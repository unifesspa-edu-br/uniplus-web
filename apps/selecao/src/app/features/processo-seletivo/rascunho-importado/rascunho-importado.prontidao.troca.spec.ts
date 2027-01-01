import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { type WritableSignal, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { provedoresDaPagina, simularLeitura } from './rascunho-importado.testing';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Seleção de exemplo' },
};

function botaoTentarNovamente(raiz: HTMLElement): HTMLButtonElement | undefined {
  return Array.from(raiz.querySelectorAll<HTMLButtonElement>('button')).find(
    (botao) => botao.textContent?.trim() === 'Tentar novamente',
  );
}

function simularCarregar(leitura: RascunhoAbertoService, estado: WritableSignal<unknown>): void {
  vi.mocked(leitura.carregar).mockImplementation((id: string) => {
    leitura.idDoRascunho.set(id);
    estado.set({ tipo: 'carregando' });
  });
}

describe('RascunhoImportadoPage: troca de processo na nova tentativa da prontidão', () => {
  it('trocar o processo recomeça o acompanhamento da prontidão', async () => {
    const estado = signal<unknown>({ tipo: 'aberto', documento, etag: '"1"' });
    const prontidao = {
      erro: signal<string | null>('Falha da prontidão'),
      carregando: signal(false),
      recarregar: vi.fn(),
    };
    const parametros = new BehaviorSubject(convertToParamMap({ id: 'exemplo' }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: parametros } },
      ],
    });
    TestBed.overrideComponent(RascunhoImportadoPage, {
      set: {
        providers: [
          ...provedoresDaPagina(),
          simularLeitura(estado),
          { provide: ProntidaoDaPublicacao, useValue: prontidao },
        ],
      },
    });
    const tela = TestBed.createComponent(RascunhoImportadoPage);
    document.body.append(tela.nativeElement);
    tela.detectChanges();
    await tela.whenStable();
    const leitura = tela.debugElement.injector.get(RascunhoAbertoService);
    leitura.idDoRascunho.set('exemplo');
    simularCarregar(leitura, estado);

    botaoTentarNovamente(tela.nativeElement as HTMLElement)?.click();
    tela.detectChanges();
    prontidao.erro.set(null);
    prontidao.carregando.set(true);
    tela.detectChanges();

    parametros.next(convertToParamMap({ id: 'outro' }));
    tela.detectChanges();
    estado.set({ tipo: 'aberto', documento, etag: '"2"' });
    prontidao.carregando.set(false);
    prontidao.erro.set('Falha da prontidão');
    tela.detectChanges();
    await tela.whenStable();

    const raiz = tela.nativeElement as HTMLElement;
    expect(raiz.textContent).not.toContain('também falhou');
    expect(botaoTentarNovamente(raiz)).toBeDefined();
  });
});
