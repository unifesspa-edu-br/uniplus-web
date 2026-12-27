import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarUsuarioStub } from '../inscricoes/inscricoes-do-processo.testing';
import { RecursosPage } from './recursos.page';

const ROTA =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/julgamentos-de-recurso';
const RECURSO = {
  id: 'recurso',
  numeroInscricao: '123',
  nome: 'Pessoa fictícia',
  analiseContestada: { nome: 'Documentos' },
  situacao: { codigo: 'DECIDIDO', rotulo: 'Decidido' },
  fimDoPrazoDeRecurso: '2026-12-01T12:00:00Z',
};

describe('RecursosPage', () => {
  let fixture: ComponentFixture<RecursosPage>;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RecursosPage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: criarUsuarioStub() },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecursosPage);
    fixture.componentRef.setInput('id', 'processo');
    fixture.componentRef.setInput('faseId', 'fase');
    fixture.componentRef.setInput('bancaId', 'banca');
  });
  afterEach(() => http.verify());
  const host = () => fixture.nativeElement as HTMLElement;
  const texto = () => host().textContent?.replace(/\s+/g, ' ') ?? '';
  const pedido = () => http.expectOne((r) => r.url === ROTA);
  const botao = (nome: string) =>
    Array.from(host().querySelectorAll('button')).find((b) => b.textContent?.includes(nome));
  async function propagar() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }
  async function abrir() {
    await propagar();
  }
  async function responder(linhas: object[], headers: Record<string, string> = {}) {
    pedido().flush(linhas, { headers });
    await propagar();
  }
  async function recusar(status: number) {
    pedido().flush(
      { type: 'about:blank', title: 'Falha', status, code: 'x', traceId: 't' },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
  }
  it('mostra os dados enviados e o total', async () => {
    await abrir();
    const consulta = pedido();
    expect(consulta.request.params.get('include_total')).toBe('true');
    consulta.flush([]);
    await propagar();
  });
  it('apresenta a lista e o total', async () => {
    await abrir();
    await responder([RECURSO], { 'X-Total-Count': '3' });
    expect(texto()).toContain('Pessoa fictícia');
    expect(texto()).toContain('Documentos');
    expect(texto()).toContain('3 recursos no total');
  });
  it('mostra a atribuição somente quando há decisão por uma pessoa', async () => {
    await abrir();
    await responder([
      RECURSO,
      {
        ...RECURSO,
        id: 'outro',
        decididoPorUmaPessoa: true,
        atribuicao: { situacao: { codigo: 'LIVRE', rotulo: 'Livre' } },
      },
      {
        ...RECURSO,
        id: 'aguarda',
        decididoPorUmaPessoa: true,
        atribuicao: {
          situacao: { codigo: 'AGUARDA_NOVA_ATRIBUICAO', rotulo: 'Aguarda nova atribuição' },
        },
      },
    ]);
    expect(texto()).toContain('Com quem está');
    expect(texto()).toContain('Livre');
    expect(texto()).toContain('Aguarda nova atribuição');
    expect(texto()).toContain('Banca decide por votação');
  });
  it('oferece o número da inscrição como link para o julgamento', async () => {
    await abrir();
    await responder([RECURSO]);
    const link = host().querySelector('a[aria-label="Inscrição 123"]');
    expect(link?.textContent?.trim()).toBe('123');
    expect(link?.getAttribute('href')).toContain('recurso');
  });
  it('apresenta o vazio', async () => {
    await abrir();
    await responder([]);
    expect(texto()).toContain('Nenhum recurso encontrado');
  });
  it('filtra pela situação escolhida', async () => {
    await abrir();
    await responder([]);
    const campo = host().querySelector('select') as HTMLSelectElement;
    campo.value = 'DECIDIDO';
    campo.dispatchEvent(new Event('change'));
    await propagar();
    const consulta = pedido();
    expect(consulta.request.params.get('situacao')).toBe('DECIDIDO');
    consulta.flush([]);
    await propagar();
  });
  it('segue o cursor da página seguinte', async () => {
    await abrir();
    await responder([RECURSO], { Link: `<${ROTA}?cursor=seguinte&direction=next>; rel="next"` });
    botao('Próximo')?.click();
    await propagar();
    const consulta = pedido();
    expect(consulta.request.params.get('cursor')).toBe('seguinte');
    consulta.flush([RECURSO]);
    await propagar();
  });
  it('oferece nova tentativa em falha 503', async () => {
    await abrir();
    await recusar(503);
    expect(texto()).toContain('Não foi possível carregar os recursos');
    botao('Tentar novamente')?.click();
    await propagar();
    await responder([]);
  });
  it('retira os dados ao recusar a próxima página', async () => {
    await abrir();
    await responder([RECURSO], { Link: `<${ROTA}?cursor=seguinte&direction=next>; rel="next"` });
    botao('Próximo')?.click();
    await propagar();
    await recusar(403);
    expect(texto()).not.toContain('Pessoa fictícia');
    expect(texto()).toContain('Sem permissão');
  });
});
