import {
  HttpResponse,
  provideHttpClient,
  withInterceptors,
  type HttpInterceptorFn,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { AuthService, PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InscricoesDoProcessoComponent } from './inscricoes-do-processo.component';
import { criarUsuarioStub, FERNANDA, PROCESSO_ID } from './inscricoes-do-processo.testing';

const ROTA = `/api/selecao/processos-seletivos/${PROCESSO_ID}/inscricoes`;
const PROXIMO = `<${ROTA}?cursor=PROXIMO&direction=next>; rel="next"`;
const OUTRA = { ...FERNANDA, id: 'outra-inscricao', numeroInscricao: '2027-000202' };

describe('Inscrições na troca de sessão', () => {
  let fixture: ComponentFixture<InscricoesDoProcessoComponent>;
  let http: HttpTestingController;
  let usuario: ReturnType<typeof criarUsuarioStub>;
  let concedida: ReturnType<typeof signal<boolean>>;
  let sessao: ReturnType<typeof signal<number>>;
  let respostaAtrasada: Subject<HttpResponse<unknown>> | null;
  const atrasar: HttpInterceptorFn = (req, next) =>
    respostaAtrasada !== null && req.url === ROTA ? respostaAtrasada : next(req);

  beforeEach(() => {
    usuario = criarUsuarioStub();
    sessao = signal(1);
    concedida = signal(true);
    respostaAtrasada = null;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor, atrasar])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: usuario },
        { provide: AuthService, useValue: { sessao } },
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: concedida },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());
  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const pedido = (): TestRequest => http.expectOne((r) => r.url === ROTA);
  const semPedido = (): void => http.expectNone((r) => r.url === ROTA);
  const propagar = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    fixture.detectChanges();
    TestBed.tick();
  };
  const criar = async (): Promise<void> => {
    fixture = TestBed.createComponent(InscricoesDoProcessoComponent);
    fixture.componentRef.setInput('processoId', PROCESSO_ID);
    await propagar();
  };
  const primeiraPagina = async (): Promise<void> => {
    await criar();
    pedido().flush([FERNANDA], { headers: { Link: PROXIMO } });
    await propagar();
  };
  const segundaPagina = async (): Promise<void> => {
    await primeiraPagina();
    const botao = Array.from(tela().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Próximo',
    );
    if (!botao) throw new Error('Botão Próximo ausente');
    botao.click();
    await propagar();
    const segunda = pedido();
    expect(segunda.request.params.get('cursor')).toBe('PROXIMO');
    segunda.flush([FERNANDA], { headers: { Link: PROXIMO } });
    await propagar();
  };
  const semLinhas = (): void => {
    expect(tela().querySelector('tbody tr')).toBeNull();
    expect(tela().textContent).not.toContain(FERNANDA.numeroInscricao);
  };
  const semCursor = (requisicao: TestRequest): void => {
    expect(requisicao.request.params.has('cursor')).toBe(false);
  };

  it('troca de pessoa descarta a página e consulta sem cursor', async () => {
    await segundaPagina();
    usuario.user.set({ id: 'pessoa-b' });
    await propagar();
    const nova = pedido();
    semCursor(nova);
    semLinhas();
    nova.flush([OUTRA]);
    await propagar();
    expect(tela().textContent).toContain(OUTRA.numeroInscricao);
  });

  it('ao perder e recuperar a permissão, consulta novamente sem cursor', async () => {
    await segundaPagina();
    concedida.set(false);
    await propagar();
    semPedido();
    semLinhas();
    concedida.set(true);
    await propagar();
    const nova = pedido();
    semCursor(nova);
    semLinhas();
    nova.flush([OUTRA]);
    await propagar();
    expect(tela().textContent).toContain(OUTRA.numeroInscricao);
  });

  it('renovação da mesma pessoa mantém o cursor e não consulta', async () => {
    await segundaPagina();
    sessao.set(2);
    usuario.user.set({ id: 'pessoa-a' });
    await propagar();
    semPedido();
    const botao = Array.from(tela().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Próximo',
    );
    if (!botao) throw new Error('Botão Próximo ausente');
    botao.click();
    await propagar();
    const seguinte = pedido();
    expect(seguinte.request.params.get('cursor')).toBe('PROXIMO');
    seguinte.flush([FERNANDA]);
    await propagar();
  });

  it('ao encerrar a sessão, não consulta nem mostra linhas', async () => {
    await primeiraPagina();
    usuario.isAuthenticated.set(false);
    await propagar();
    semPedido();
    semLinhas();
  });

  it('ignora resposta atrasada da pessoa anterior', async () => {
    respostaAtrasada = new Subject<HttpResponse<unknown>>();
    const resposta = respostaAtrasada;
    await criar();
    respostaAtrasada = null;
    usuario.user.set({ id: 'pessoa-b' });
    await propagar();
    const nova = pedido();
    semCursor(nova);
    nova.flush([OUTRA]);
    await propagar();
    resposta.next(new HttpResponse({ body: [FERNANDA] }));
    resposta.complete();
    await propagar();
    expect(tela().textContent).toContain(OUTRA.numeroInscricao);
    expect(tela().textContent).not.toContain(FERNANDA.numeroInscricao);
  });
});
