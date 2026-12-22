import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AUTORIZACAO_BASE_PATH, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { alteracoesDeAcessoInterceptor } from '../acesso/alteracoes-de-acesso.interceptor';
import { TotaisDasFilas } from './totais-das-filas.service';

const URL_DOS_TOTAIS = 'http://api.test/api/autorizacao/filas-de-acesso/totais';
const TOTAIS = { providencias: 3, gestaoDeAcessos: 0, representanteDoControlador: null };

const concedidas = signal<readonly string[]>([]);
const permissoesStub = {
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => concedidas().includes(codigo)),
};

@Component({ template: '' })
class TelaDeTeste {}

function configurar(): void {
  TestBed.configureTestingModule({
    providers: [
      TotaisDasFilas,
      provideRouter([{ path: 'tela', component: TelaDeTeste }]),
      provideHttpClient(withInterceptors([alteracoesDeAcessoInterceptor, apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
      { provide: PermissoesService, useValue: permissoesStub },
    ],
  });
}

function iniciar(): TotaisDasFilas {
  const totais = TestBed.inject(TotaisDasFilas);
  TestBed.tick();
  return totais;
}

function requisicaoDosTotais() {
  TestBed.tick();
  return TestBed.inject(HttpTestingController).expectOne(URL_DOS_TOTAIS);
}

function semNovaConsulta(): void {
  TestBed.tick();
  TestBed.inject(HttpTestingController).expectNone(URL_DOS_TOTAIS);
}

function estabilizar(): Promise<void> {
  return TestBed.inject(ApplicationRef).whenStable();
}

async function comTotaisRecebidos(): Promise<TotaisDasFilas> {
  const totais = iniciar();
  requisicaoDosTotais().flush(TOTAIS);
  await estabilizar();
  expect(totais.totalDaTela('acessos/providencias')).toBe(3);
  return totais;
}

function escrever(url: string, status = 204): void {
  TestBed.inject(HttpClient).post(url, {}).subscribe();
  TestBed.inject(HttpTestingController)
    .expectOne(url)
    .flush({}, { status, statusText: 'Resposta' });
}

describe('TotaisDasFilas', () => {
  beforeEach(() => {
    concedidas.set(['autorizacao:providencias:solicitar']);
    configurar();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('faz uma única consulta e entrega o total de cada tela', async () => {
    const totais = iniciar();
    const requisicao = requisicaoDosTotais();
    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('totais-das-filas-de-acesso', 1),
    );
    requisicao.flush(TOTAIS);
    await estabilizar();

    expect(totais.totalDaTela('acessos/providencias')).toBe(3);
    expect(totais.totalDaTela('acessos/fila-do-gestor')).toBe(0);
    expect(totais.totalDaTela('acessos/fila-da-protecao-de-dados')).toBeUndefined();
    expect(totais.totalDaTela('acessos/concessoes')).toBeUndefined();
  });

  it.each([
    'autorizacao:concessoes:administrar',
    'autorizacao:pedidos:aprovar-funcional',
    'autorizacao:pedidos:aprovar-protecao-de-dados',
  ])('consulta para quem tem %s', (permissao) => {
    concedidas.set([permissao]);
    iniciar();

    expect(requisicaoDosTotais().request.method).toBe('GET');
  });

  it('não consulta quem não tem acesso a nenhuma das três filas', () => {
    concedidas.set(['autorizacao:perfis:manter']);
    const totais = iniciar();

    semNovaConsulta();
    expect(totais.totalDaTela('acessos/providencias')).toBeUndefined();
  });

  it('não repete a consulta quando as permissões são renovadas sem mudança', async () => {
    await comTotaisRecebidos();

    concedidas.set(['autorizacao:providencias:solicitar']);

    semNovaConsulta();
  });

  it('consulta de novo quando a pessoa ganha acesso a outra fila', async () => {
    await comTotaisRecebidos();

    concedidas.set(['autorizacao:providencias:solicitar', 'autorizacao:pedidos:aprovar-funcional']);

    expect(requisicaoDosTotais().request.method).toBe('GET');
  });

  it('limpa o total quando a pessoa perde o acesso', async () => {
    const totais = await comTotaisRecebidos();

    concedidas.set([]);

    semNovaConsulta();
    expect(totais.totalDaTela('acessos/providencias')).toBeUndefined();
  });

  it('após escrita aceita, oculta o total durante a nova consulta e mostra o novo', async () => {
    const totais = await comTotaisRecebidos();

    escrever('http://api.test/api/autorizacao/pedidos');
    const nova = requisicaoDosTotais();
    expect(totais.totalDaTela('acessos/providencias')).toBeUndefined();

    nova.flush({ ...TOTAIS, providencias: 2 });
    await estabilizar();
    expect(totais.totalDaTela('acessos/providencias')).toBe(2);
  });

  it('consulta de novo a cada navegação concluída', async () => {
    await comTotaisRecebidos();

    await TestBed.inject(Router).navigateByUrl('/tela');

    expect(requisicaoDosTotais().request.method).toBe('GET');
  });

  it.each([
    ['escrita recusada', 'http://api.test/api/autorizacao/pedidos', 409],
    ['regra não atendida', 'http://api.test/api/autorizacao/pedidos', 422],
    ['escrita em outro módulo', 'http://api.test/api/configuracao/campi', 204],
  ])('não consulta de novo após %s', async (_caso, url, status) => {
    await comTotaisRecebidos();

    escrever(url, status);

    semNovaConsulta();
  });

  it('não mostra total na primeira carga', () => {
    const totais = iniciar();

    expect(totais.totalDaTela('acessos/providencias')).toBeUndefined();
    requisicaoDosTotais();
  });

  it('limpa o total quando a nova consulta falha', async () => {
    const totais = await comTotaisRecebidos();

    escrever('http://api.test/api/autorizacao/pedidos');
    requisicaoDosTotais().flush({}, { status: 500, statusText: 'Erro' });
    await estabilizar();

    expect(totais.totalDaTela('acessos/providencias')).toBeUndefined();
  });
});
