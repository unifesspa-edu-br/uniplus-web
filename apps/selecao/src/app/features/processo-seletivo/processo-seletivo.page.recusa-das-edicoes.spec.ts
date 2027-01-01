import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ClassificacaoDoProcessoApi,
  OrigemCandidatosCodigo,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PAGE_PROVIDERS, semVocabulariosDaRegraDaPagina } from './processo-seletivo.page.testing';
import { ROTULOS_DOS_PASSOS } from './wizard/processo-seletivo.data';
import { BASE, PROCESSO_ID } from './wizard/passos/pagamento/pagamento.testing';

const OPCOES = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/dados/EDICOES_DO_ENEM/opcoes`;
const FORMULA = ROTULOS_DOS_PASSOS.indexOf('Fórmula e precisão');
const RECUSA = {
  type: 'about:blank',
  title: 'Edições recusadas.',
  status: 422,
  code: 'uniplus.selecao.recusa',
  traceId: '0af7651916cd43dd8448eb211c80319c',
  errors: [{ code: 'ano', field: 'opcoes[0].codigo', message: 'Ano recusado.' }],
};
const COMO_PROBLEMA = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'content-type': 'application/problem+json' },
};

describe('Recusa das edições do ENEM na página', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ProcessoSeletivoPage],
      providers: [
        ...PAGE_PROVIDERS,
        ClassificacaoDoProcessoApi,
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    semVocabulariosDaRegraDaPagina();
    await TestBed.compileComponents();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  function montarNaFormula() {
    const fixture = TestBed.createComponent(ProcessoSeletivoPage);
    const http = TestBed.inject(HttpTestingController);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    prepararEdicoes(page.store);
    fixture.detectChanges();
    http.expectOne((pedido) => pedido.url.includes('leiautes-de-arquivo-do-inep')).flush([]);
    return { fixture, http, page, el: fixture.nativeElement as HTMLElement };
  }

  function prepararEdicoes(store: ProcessoSeletivoPage['store']): void {
    store.processoSeletivoId.set(PROCESSO_ID);
    store.goTo(FORMULA);
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('classificacao', { baseadoEmEnem: true, edicoesEnem: ['2025'] });
    store.classificacao.baseadaEmEnemGravada.set(true);
  }

  function enviarEdicoes(montagem: ReturnType<typeof montarNaFormula>) {
    const clicar = (texto: string) => {
      [...montagem.el.querySelectorAll('button')]
        .find((botao) => botao.textContent?.trim() === texto)
        ?.click();
      montagem.fixture.detectChanges();
    };
    clicar('Gravar edições do ENEM');
    clicar('Gravar edições');
    return montagem.http.expectOne(OPCOES);
  }

  it('trava a navegação durante o envio e a libera na resposta', async () => {
    const montagem = montarNaFormula();

    const pedido = enviarEdicoes(montagem);
    montagem.page.previous();

    expect(montagem.page.store.salvando()).toBe(true);
    expect(montagem.page.store.passoAtual()).toBe(FORMULA);
    pedido.flush(RECUSA, COMO_PROBLEMA);
    await vi.waitFor(() => expect(montagem.page.store.salvando()).toBe(false));
    montagem.page.previous();
    expect(montagem.page.store.passoAtual()).toBe(FORMULA - 1);
  });

  it('leva o foco à caixa de erro do passo, que lista a recusa', async () => {
    const montagem = montarNaFormula();

    enviarEdicoes(montagem).flush(RECUSA, COMO_PROBLEMA);
    await vi.waitFor(() => {
      montagem.fixture.detectChanges();
      expect(document.activeElement).toBe(montagem.el.querySelector('.step-error'));
    });

    const itens = [...montagem.el.querySelectorAll('.step-error li')];
    expect(itens.map((item) => item.textContent?.trim())).toEqual([
      'ENEM 2025: Ano recusado. (código ano)',
    ]);
    expect(montagem.page.store.salvando()).toBe(false);
  });
});
