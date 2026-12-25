import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PERMISSAO, PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { aparelhoNoFuso } from '@uniplus/shared-testing';
import { IndicadoresDoProcessoComponent } from './indicadores-do-processo.component';
import { IndicadoresDoProcessoConsulta } from './indicadores-do-processo.consulta';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const rota = (id: string) => `/api/selecao/processos-seletivos/${id}/indicadores`;
const processo = (id: string, codigo = 'PUBLICADO') => ({
  id,
  situacao: { codigo },
});
const indicadores = (id: string, rotulo: string, valor: number) => ({
  processoSeletivoId: id,
  consultadoEm: '2026-01-15T12:00:00Z',
  indicadores: [{ codigo: 'INSCRICOES', rotulo, valor, descricao: 'Total fictício' }],
  _links: { self: rota(id), processo: `/api/selecao/processos-seletivos/${id}` },
});

describe('IndicadoresDoProcessoComponent', () => {
  let fixture: ComponentFixture<IndicadoresDoProcessoComponent>;
  let http: HttpTestingController;
  let consulta: IndicadoresDoProcessoConsulta;
  let estadoDasPermissoes: ReturnType<typeof signal<string>>;
  let codigosPermitidos: ReturnType<typeof signal<readonly string[]>>;
  let usuario: ReturnType<typeof signal<string>>;

  beforeEach(() => {
    estadoDasPermissoes = signal('carregada');
    codigosPermitidos = signal<readonly string[]>([]);
    usuario = signal('usuario-a');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: { user: () => ({ id: usuario() }) } },
        {
          provide: PermissoesService,
          useValue: {
            estado: () => estadoDasPermissoes(),
            tem: (codigo: string) => codigosPermitidos().includes(codigo),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IndicadoresDoProcessoComponent);
    consulta = fixture.debugElement.injector.get(IndicadoresDoProcessoConsulta);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));
  const atualizarTela = async () => {
    await Promise.resolve();
    fixture.detectChanges();
    TestBed.tick();
  };
  const mostrar = async (id: string, situacao = 'PUBLICADO') => {
    fixture.componentRef.setInput('processo', processo(id, situacao));
    await atualizarTela();
  };
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const responder = async (id: string, rotulo: string, valor: number) => {
    const pedido = http.expectOne(rota(id));
    pedido.flush(indicadores(id, rotulo, valor));
    await atualizarTela();
  };
  const dados = () => {
    const situacao = consulta.situacao();
    return situacao.estado === 'lido'
      ? situacao.dados
      : situacao.estado === 'falha'
        ? (situacao.anterior?.dados ?? null)
        : null;
  };

  it('aguarda as permissões serem carregadas sem consultar os indicadores', async () => {
    estadoDasPermissoes.set('carregando');
    await mostrar(ID_A);
    expect(consulta.situacao().estado).toBe('aguardando');
    expect(texto()).toContain('Carregando indicadores');
    http.expectNone(() => true);
  });

  it('solicita os indicadores com o tipo de mídia do contrato', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    const pedido = http.expectOne(rota(ID_A));
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.indicadores-do-processo.v1+json',
    );
    pedido.flush(indicadores(ID_A, 'Inscrições recebidas', 42));
    await atualizarTela();
  });

  it.each([
    ['RASCUNHO', PERMISSAO.selecao.processosAcompanhar],
    ['PUBLICADO', PERMISSAO.selecao.processosConfigurar],
  ])(
    'sem a permissão exigida para %s, nega acesso e não consulta',
    async (situacao, outraPermissao) => {
      codigosPermitidos.set([outraPermissao]);
      await mostrar(ID_A, situacao);
      expect(consulta.situacao().estado).toBe('sem-acesso');
      expect(texto()).toContain('Acesso negado');
      http.expectNone(() => true);
    },
  );

  it.each([
    ['RASCUNHO', PERMISSAO.selecao.processosConfigurar],
    ['PUBLICADO', PERMISSAO.selecao.processosAcompanhar],
  ])(
    'com a permissão exigida para %s, consulta e mostra os indicadores',
    async (situacao, permissao) => {
      codigosPermitidos.set([permissao]);
      await mostrar(ID_A, situacao);
      await responder(ID_A, 'Inscrições recebidas', 42);
      expect(consulta.situacao().estado).toBe('lido');
      expect(texto()).toContain('Inscrições recebidas');
      expect(texto()).toContain('42');
      expect(texto()).toContain('Total fictício');
      expect(texto()).toContain('Consultado em');
    },
  );

  it('em falha mostra o erro e atualizar consulta novamente', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    await atualizarTela();
    expect(consulta.situacao().estado).toBe('falha');
    expect(texto()).toContain('Não foi possível carregar os indicadores.');
    const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');
    expect(botao?.textContent).toContain('Atualizar');
    botao?.click();
    await atualizarTela();
    await responder(ID_A, 'Inscrições atualizadas', 12);
    expect(texto()).toContain('Inscrições atualizadas');
  });

  it('permite tentar novamente após falha nos indicadores', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    await atualizarTela();
    const botao = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((elemento) => elemento.textContent?.includes('Tentar novamente'));
    expect(botao).toBeTruthy();
    botao?.click();
    await atualizarTela();
    await responder(ID_A, 'Indicador recuperado', 12);
    expect(texto()).toContain('Indicador recuperado');
  });

  it('mostra a mensagem da resposta de erro', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    http.expectOne(rota(ID_A)).flush(
      { title: 'Indicadores indisponíveis', status: 503, code: 'api.erro' },
      {
        status: 503,
        statusText: 'Erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizarTela();
    expect(texto()).toContain('Indicadores indisponíveis');
  });

  it('ao trocar o processo descarta os dados e cancela a resposta anterior', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Indicador anterior', 10);
    consulta.atualizar();
    await atualizarTela();
    const anterior = http.expectOne(rota(ID_A));
    await mostrar(ID_B);
    expect(dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(indicadores(ID_A, 'Resposta tardia', 99))).toThrow();
    await responder(ID_B, 'Indicador atual', 20);
    expect(texto()).toContain('Indicador atual');
    expect(texto()).not.toContain('Resposta tardia');
  });

  it('ao trocar o usuário descarta os dados e cancela a resposta anterior', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Indicador anterior', 10);
    consulta.atualizar();
    await atualizarTela();
    const anterior = http.expectOne(rota(ID_A));
    usuario.set('usuario-b');
    await atualizarTela();
    expect(dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(indicadores(ID_A, 'Resposta tardia', 99))).toThrow();
    await responder(ID_A, 'Indicador atual', 20);
    expect(texto()).toContain('Indicador atual');
    expect(texto()).not.toContain('Resposta tardia');
  });

  it.each([
    [401, 'Você não tem acesso aos indicadores deste processo seletivo.'],
    [403, 'Você não tem acesso aos indicadores deste processo seletivo.'],
    [404, 'Este processo não foi encontrado.'],
  ])(
    'após sucesso, a resposta %s remove os dados e mostra a mensagem adequada',
    async (status, mensagem) => {
      codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
      await mostrar(ID_A);
      await responder(ID_A, 'Indicador anterior', 42);
      consulta.atualizar();
      await atualizarTela();
      http.expectOne(rota(ID_A)).flush({}, { status, statusText: 'Erro' });
      await atualizarTela();
      expect(texto()).toContain(mensagem);
      expect(texto()).not.toContain('Indicador anterior');
      expect(texto()).not.toContain('Consultado em');
      expect(texto()).not.toContain('API');
      expect(dados()).toBeNull();
    },
  );

  it('mostra o instante da consulta no horário da Unifesspa, e não no do aparelho', async () => {
    aparelhoNoFuso('Asia/Tokyo');
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Indicador', 42);
    vi.restoreAllMocks();

    expect(texto()).toContain('Consultado em 15/01/2026, 09:00');
  });

  it('mantém os dados e a data da consulta após falha na atualização', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Indicador anterior', 42);
    const situacao = consulta.situacao();
    const data = situacao.estado === 'lido' ? situacao.consultadoEm : null;
    consulta.atualizar();
    await atualizarTela();
    http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    await atualizarTela();
    expect(texto()).toContain('Não foi possível carregar os indicadores.');
    expect(texto()).toContain('Indicador anterior');
    expect(texto()).toContain(`Consultado em ${data}`);
  });

  it('descarta os dados e ignora a resposta tardia quando a permissão é revogada', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Indicador anterior', 10);
    consulta.atualizar();
    await atualizarTela();
    const anterior = http.expectOne(rota(ID_A));
    codigosPermitidos.set([]);
    await atualizarTela();
    expect(dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(texto()).not.toContain('Consultado em');
    expect(texto()).toContain('Acesso negado');
    anterior.flush(indicadores(ID_A, 'Resposta tardia', 99));
    await atualizarTela();
    expect(dados()).toBeNull();
    expect(texto()).not.toContain('Resposta tardia');
    expect(texto()).toContain('Acesso negado');
  });

  it('informa a falha das permissões e permite tentar novamente sem consultar indicadores', async () => {
    estadoDasPermissoes.set('indisponivel');
    let tentativas = 0;
    TestBed.inject(PermissoesService).recarregar = () => {
      tentativas++;
      return Promise.resolve();
    };
    await mostrar(ID_A);
    expect(texto()).toContain('Não foi possível conferir suas permissões. Tente novamente.');
    expect(texto()).not.toContain('Carregando indicadores');
    http.expectNone(() => true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')?.click();
    expect(tentativas).toBe(1);
    http.expectNone(() => true);
  });

  it('usa o rótulo como título do cartão e o valor como texto', async () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await mostrar(ID_A);
    await responder(ID_A, 'Inscrições recebidas', 42);
    const cartao = (fixture.nativeElement as HTMLElement).querySelector('article');
    expect(cartao?.querySelector('h2')?.textContent).toContain('Inscrições recebidas');
    expect(cartao?.querySelector('p.indicador__valor')?.textContent).toContain('42');
    expect(cartao?.querySelectorAll('h2')).toHaveLength(1);
  });
});
