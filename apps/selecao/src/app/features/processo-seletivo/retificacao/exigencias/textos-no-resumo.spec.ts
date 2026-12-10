import { HttpErrorResponse, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  apiResultInterceptor,
  ProblemI18nService,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { firstValueFrom, throwError } from 'rxjs';
import { expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from '../resumo-da-publicacao.component';

function prepararTela() {
  TestBed.configureTestingModule({
    imports: [ResumoDaPublicacaoComponent],
    providers: [
      {
        provide: PublicacaoDaRetificacao,
        useValue: {
          recusasDasExigencias: () => [],
          nomeDoCampo: () => 'Documento fictício',
        },
      },
    ],
  });
  return TestBed.createComponent(ResumoDaPublicacaoComponent);
}

async function problemaDaResposta(erro: HttpErrorResponse) {
  const eventos = TestBed.runInInjectionContext(() =>
    apiResultInterceptor(new HttpRequest('GET', '/ficticio'), () => throwError(() => erro)),
  );
  const resposta = (await firstValueFrom(eventos)) as HttpResponse<ApiResult<unknown>>;
  if (!resposta.body || resposta.body.ok) throw new Error('Era esperada uma falha');
  return resposta.body.problem;
}

it.each([422, 500, 503])('mostra o título da resposta Uni+ com status %i', async (status) => {
  const tela = prepararTela();
  const erro = new HttpErrorResponse({
    status,
    headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
    error: { title: 'Título recebido', status, code: 'uniplus.selecao.ficticio' },
  });
  tela.componentRef.setInput('problema', await problemaDaResposta(erro));
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain('Título recebido');
});

it.each([503, 404, 0])(
  'mostra a mensagem padrão sem código nem link para status %i',
  async (status) => {
    const tela = prepararTela();
    const problema = await problemaDaResposta(new HttpErrorResponse({ status }));
    tela.componentRef.setInput('problema', problema);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain(TestBed.inject(ProblemI18nService).semResposta().title);
    expect(elemento.textContent).not.toContain('Código:');
    expect(elemento.textContent).not.toContain('uniplus.client.');
    expect(elemento.querySelector('a')).toBeNull();
  },
);
