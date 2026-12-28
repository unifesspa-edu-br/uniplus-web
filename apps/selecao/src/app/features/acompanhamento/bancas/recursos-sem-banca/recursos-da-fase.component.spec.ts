import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AceitesPendentes,
  AuthService,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { esperarUmTurno, mockProblemDetails } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { criarUsuarioStub } from '../../../inscricoes/inscricoes-do-processo.testing';
import { analisesDoProcesso, rotaDasAnalises } from '../bancas.testing';
import { RecursosSemBancaPage } from './recursos-sem-banca.page';

describe('Recursos das fases do processo', () => {
  const rota = (fase: string) =>
    `/api/selecao/processos-seletivos/p/fases/${fase}/recursos-sem-banca`;
  let http: HttpTestingController;
  const fixture = () => TestBed.createComponent(RecursosSemBancaPage);
  let tela: ReturnType<typeof fixture>;
  const atualizar = async () => {
    await esperarUmTurno();
    tela.detectChanges();
    TestBed.tick();
    tela.detectChanges();
  };
  const texto = () => (tela.nativeElement as HTMLElement).textContent ?? '';
  const negar = (url: string) =>
    http
      .expectOne((pedido) => pedido.url === url)
      .flush(mockProblemDetails({ status: 403, code: 'uniplus.auth.sem_permissao' }), {
        status: 403,
        statusText: 'Negado',
        headers: { 'content-type': 'application/problem+json' },
      });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: {} },
        { provide: AceitesPendentes, useValue: { solicitar: () => undefined } },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: criarUsuarioStub() },
        { provide: PermissoesService, useValue: { temAlguma: () => true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    tela = fixture();
    tela.componentRef.setInput('id', 'p');
  });
  afterEach(() => http.verify());

  async function abrirFases(): Promise<void> {
    await atualizar();
    const analise = analisesDoProcesso().analises[0];
    http.expectOne(rotaDasAnalises('p')).flush({
      analises: [
        { ...analise, fase: { ...analise.fase, id: 'a', nome: 'A' } },
        { ...analise, fase: { ...analise.fase, id: 'b', nome: 'B' } },
      ],
    });
    await atualizar();
  }

  it('mostra uma fase recusada junto dos recursos e ações da outra e informa total parcial', async () => {
    await abrirFases();
    http
      .expectOne((pedido) => pedido.url === rota('a'))
      .flush(
        [
          {
            processoId: 'p',
            julgamentoId: 'r',
            numeroInscricao: '2027000001',
            recebidoEm: '2027-01-01T00:00:00Z',
            acoes: ['ENCAMINHAR'],
            bancas: [],
            nome: 'Pessoa Candidata 1',
            chamada: { id: 'c', numero: 1 },
            contestado: {
              etapa: { id: 'e', nome: 'Etapa' },
              tipoDeDecisao: { codigo: 'RESULTADO', rotulo: 'Resultado' },
            },
          },
        ],
        { headers: new HttpHeaders({ 'X-Total-Count': '1' }) },
      );
    negar(rota('b'));
    await atualizar();
    expect(texto()).toContain('Total parcial');
    expect(texto()).toContain('Você não tem permissão para ver os recursos');
    expect(texto()).toContain('Pessoa Candidata 1');
    expect(
      (tela.nativeElement as HTMLElement).querySelector(
        'button[aria-label^="Encaminhar o recurso"]',
      ),
    ).not.toBeNull();
    expect((tela.nativeElement as HTMLElement).querySelector('[role="alert"]')).not.toBeNull();
  });

  it('mostra acesso negado quando todas as fases são recusadas', async () => {
    await abrirFases();
    negar(rota('a'));
    negar(rota('b'));
    await atualizar();
    expect(texto()).toContain('Você não tem acesso aos recursos das fases');
  });

  it('mostra acesso negado quando a consulta das análises é recusada', async () => {
    await atualizar();
    negar(rotaDasAnalises('p'));
    await atualizar();
    expect(texto()).toContain('Você não tem acesso às análises');
    http.expectNone(rota('a'));
  });

  it('mantém os totais e a paginação de cada fase independentes', async () => {
    await abrirFases();
    http
      .expectOne((pedido) => pedido.url === rota('a'))
      .flush([], {
        headers: new HttpHeaders({
          'X-Total-Count': '3',
          Link: '</recursos?cursor=proximo>; rel="next"',
        }),
      });
    http
      .expectOne((pedido) => pedido.url === rota('b'))
      .flush([], { headers: new HttpHeaders({ 'X-Total-Count': '5' }) });
    await atualizar();
    expect(texto()).toContain('8 recursos aguardam banca.');
    const secoes = (tela.nativeElement as HTMLElement).querySelectorAll('sel-recursos-da-fase');
    const proximo = Array.from(secoes[0].querySelectorAll('button')).find((botao) =>
      botao.textContent?.includes('Próximo'),
    );
    expect(proximo).toBeDefined();
    proximo?.click();
    await atualizar();
    const pedido = http.expectOne(
      (requisicao) => requisicao.url === rota('a') && requisicao.params.get('cursor') === 'proximo',
    );
    pedido.flush([], { headers: new HttpHeaders({ 'X-Total-Count': '3' }) });
    await atualizar();
    http.expectNone((pedido) => pedido.url === rota('b'));
    expect(texto()).toContain('8 recursos aguardam banca.');
  });
});
