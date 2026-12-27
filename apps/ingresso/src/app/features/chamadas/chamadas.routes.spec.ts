import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { INGRESSO_BASE_PATH } from '@uniplus/shared-data/ingresso';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { BASE, CHAMADA_ID, PROCESSO_ID, ROTA_DA_VERSAO_PUBLICADA } from './chamadas.testing';
import { CHAMADAS_ROUTES } from './chamadas.routes';
import { MANIFESTACOES_DE_INTERESSE_ROUTES } from '../manifestacoes-de-interesse/manifestacoes-de-interesse.routes';

const SESSAO = { authenticated: () => true, sessaoEncerrada: () => false };
const SO_CONSULTA = {
  temAlguma: (...codigos: string[]) => codigos.includes('ingresso:chamadas:consultar'),
  garantir: async () => undefined,
};

@Component({ template: '' })
class AcessoNegadoDeTeste {}

async function abrir(endereco: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter(
        [
          { path: 'chamadas', children: CHAMADAS_ROUTES },
          { path: 'manifestacoes-de-interesse', children: MANIFESTACOES_DE_INTERESSE_ROUTES },
          { path: 'acesso-negado', component: AcessoNegadoDeTeste },
        ],
        withComponentInputBinding(),
      ),
      { provide: AuthService, useValue: SESSAO },
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: INGRESSO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: SO_CONSULTA },
    ],
  });
  const tela = await RouterTestingHarness.create(endereco);
  return tela.routeNativeElement as HTMLElement;
}

const voltar = (pagina: HTMLElement) => pagina.querySelector('a')?.getAttribute('href');

describe('endereços das chamadas', () => {
  it('mostra o título e a descrição na lista de processos', async () => {
    const pagina = await abrir('/chamadas');

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Chamadas');
    expect(pagina.textContent).toContain('Escolha o processo para ver as chamadas.');
  });

  it('mostra o título na escolha de fase', async () => {
    const pagina = await abrir(`/chamadas/${PROCESSO_ID}`);

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Chamadas');
  });

  it.each([
    [
      '/manifestacoes-de-interesse',
      'Escolha o processo para registrar o prazo ou ver quem confirmou o interesse.',
    ],
    [`/manifestacoes-de-interesse/${PROCESSO_ID}`, null],
  ])('mantém os textos da manifestação em %s', async (endereco, descricao) => {
    const pagina = await abrir(endereco);

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Manifestação de interesse');
    if (descricao) expect(pagina.textContent).toContain(descricao);
  });

  it.each([
    [`/chamadas/${PROCESSO_ID}`, '/chamadas'],
    [`/chamadas/${PROCESSO_ID}/MATRICULA`, '/chamadas'],
    [`/chamadas/${PROCESSO_ID}/MATRICULA/${CHAMADA_ID}`, `/chamadas/${PROCESSO_ID}/MATRICULA`],
  ])('em %s o «Voltar» leva a %s', async (endereco, destino) => {
    const pagina = await abrir(endereco);

    expect(voltar(pagina)).toBe(destino);
    TestBed.inject(HttpTestingController).expectOne(
      (pedido) => pedido.url === ROTA_DA_VERSAO_PUBLICADA,
    );
  });

  it('quem só consulta não abre a preparação da chamada', async () => {
    await abrir(`/chamadas/${PROCESSO_ID}/MATRICULA/nova`);

    expect(TestBed.inject(Router).url).toBe('/acesso-negado');
  });
});
