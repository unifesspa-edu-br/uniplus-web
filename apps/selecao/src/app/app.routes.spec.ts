import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from '@uniplus/shared-data/selecao';
import type { CapacidadesNaBancaDto } from '@uniplus/shared-data/selecao';
import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { PERMISSOES_DOS_ATALHOS_DO_ACOMPANHAMENTO } from './acesso/permissoes-das-telas';
import { appRoutes } from './app.routes';
const telaVazia = vi.hoisted(() => async () => {
  const { Component } = await import('@angular/core');
  return Component({ template: '', standalone: true })(class {});
});

/**
 * A árvore de rotas é a real; as telas, não. Carregar cada tela traria o código de todos os seus
 * componentes para dentro do teste, e nenhuma delas é instanciada aqui.
 */
vi.mock('./layout/layout', async () => ({ LayoutComponent: await telaVazia() }));
vi.mock('./features/dashboard/dashboard.page', async () => ({ DashboardPage: await telaVazia() }));
vi.mock('./features/homologacao/homologacao', async () => ({
  HomologacaoComponent: await telaVazia(),
}));
vi.mock('./features/notas/notas', async () => ({ NotasComponent: await telaVazia() }));
vi.mock('./features/classificacao/classificacao', async () => ({
  ClassificacaoComponent: await telaVazia(),
}));
vi.mock('./features/acompanhamento/processo/acompanhamento-do-processo.page', async () => ({
  AcompanhamentoDoProcessoPage: await telaVazia(),
}));
vi.mock('./features/inscricoes/detalhe-da-inscricao.page', async () => ({
  DetalheDaInscricaoPage: await telaVazia(),
}));
vi.mock('./features/inscricoes/comprovante/comprovante-da-inscricao.page', async () => ({
  ComprovanteDaInscricaoPage: await telaVazia(),
}));
vi.mock('./features/processo-seletivo/processo-seletivo.page', async () => ({
  ProcessoSeletivoPage: await telaVazia(),
}));
vi.mock('./features/processo-seletivo/processos-seletivos-lista.page', async () => ({
  ProcessosSeletivosListaPage: await telaVazia(),
}));
vi.mock('./features/processo-seletivo/simulacao/simulacao-do-processo.page', async () => ({
  SimulacaoDoProcessoPage: await telaVazia(),
}));
vi.mock('./features/processo-seletivo/publicacoes/publicacoes-do-processo.page', async () => ({
  PublicacoesDoProcessoPage: await telaVazia(),
}));
vi.mock('./features/processo-seletivo/notas-do-enem/notas-do-enem.page', async () => ({
  NotasDoEnemPage: await telaVazia(),
}));
vi.mock('./features/homologacao/decisao-das-inscricoes/decisao-das-inscricoes.page', async () => ({
  DecisaoDasInscricoesPage: await telaVazia(),
}));

const autenticado = signal(true);
const permissoes = signal<readonly string[]>([]);
const permissoesStub = {
  garantir: () => Promise.resolve(),
  tem: (codigo: string) => permissoes().includes(codigo),
  temNoModulo: (modulo: string) => permissoes().some((codigo) => codigo.startsWith(`${modulo}:`)),
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => permissoes().includes(codigo)),
};
const login = vi.fn();
const NENHUMA_CAPACIDADE: CapacidadesNaBancaDto = {
  gerarEnvioAoInep: false,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: false,
  consultarEnviosDoInep: false,
  resolverConflitoDoInep: false,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
};
const obterCapacidades = vi.fn();

let authStub: {
  authenticated: typeof autenticado;
  sessaoEncerrada: () => boolean;
  sessao: () => string;
  login: typeof login;
};

const ROTAS_E_PERMISSOES = [
  ['/processo-seletivo', 'selecao:processos:configurar'],
  ['/processo-seletivo/abc/inscricoes/i-1', 'selecao:inscricoes:consultar'],
] as const;

/**
 * Navega pela árvore real de rotas, sem outlet: guards, redirecionamentos e carga lazy rodam,
 * mas nenhuma tela é instanciada.
 */
describe('appRoutes — permissões efetivas', () => {
  let router: Router;

  beforeEach(() => {
    autenticado.set(true);
    permissoes.set([]);
    login.mockReset();
    obterCapacidades.mockReset();
    obterCapacidades.mockReturnValue(of(apiOk(NENHUMA_CAPACIDADE, 200, new HttpHeaders())));
    authStub = {
      authenticated: autenticado,
      sessaoEncerrada: () => false,
      sessao: () => 'pessoa:1',
      login,
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        { provide: AuthService, useValue: authStub },
        { provide: PermissoesService, useValue: permissoesStub },
        { provide: CapacidadesNaBancaApi, useValue: { obter: obterCapacidades } },
      ],
    });
    router = TestBed.inject(Router);
  });

  async function ir(url: string): Promise<string> {
    await router.navigateByUrl(url);
    return router.url;
  }

  describe('painel', () => {
    it('abre a quem só tem a sessão, com a lista de permissões vazia', async () => {
      expect(await ir('/dashboard')).toBe('/dashboard');
    });

    it('leva a raiz ao painel, sem exigir permissão', async () => {
      expect(await ir('/')).toBe('/dashboard');
    });

    it('manda quem não tem sessão ao login, sem ciclo', async () => {
      autenticado.set(false);

      await router.navigateByUrl('/dashboard');

      expect(login).toHaveBeenCalledTimes(1);
      expect(login).toHaveBeenCalledWith('/dashboard');
      expect(router.url).toBe('/');
    });
  });

  describe('acompanhamento do processo', () => {
    const URL_DO_ACOMPANHAMENTO = '/acompanhamento/processos/11111111-1111-4111-8111-111111111111';

    it('abre direto por URL a quem só tem a sessão, com a lista de permissões vazia', async () => {
      expect(await ir(URL_DO_ACOMPANHAMENTO)).toBe(URL_DO_ACOMPANHAMENTO);
    });

    it('manda quem não tem sessão ao login', async () => {
      autenticado.set(false);

      await router.navigateByUrl(URL_DO_ACOMPANHAMENTO);

      expect(login).toHaveBeenCalledWith(URL_DO_ACOMPANHAMENTO);
    });

    it.each([
      ['sem permissões', []],
      ['com a de consultar inscrições', ['selecao:inscricoes:consultar']],
    ] as const)(
      'leva o endereço antigo da lista à aba Inscrições do acompanhamento, %s',
      async (_caso, concedidas) => {
        permissoes.set(concedidas);

        for (const url of [
          '/processo-seletivo/abc/inscricoes',
          '/processo-seletivo/abc/inscricoes/',
          '/processo-seletivo/abc/inscricoes?pagina=2',
        ]) {
          expect(await ir(url)).toBe('/acompanhamento/processos/abc?aba=inscricoes');
        }
      },
    );

    it('não redireciona o detalhe nem o comprovante da inscrição', async () => {
      permissoes.set(['selecao:inscricoes:consultar', 'selecao:inscricoes:emitir-comprovante']);

      for (const url of [
        '/processo-seletivo/abc/inscricoes/i-1',
        '/processo-seletivo/abc/inscricoes/i-1/comprovantes/1',
      ]) {
        expect(await ir(url)).toBe(url);
      }
    });

    it.each(['/processo-seletivo/abc', '/processo-seletivo/abc/publicacoes'])(
      'a permissão dos atalhos abre o destino %s',
      async (url) => {
        permissoes.set([...PERMISSOES_DOS_ATALHOS_DO_ACOMPANHAMENTO]);

        expect(await ir(url)).toBe(url);
      },
    );

    it.each(['/processo-seletivo/abc', '/processo-seletivo/abc/publicacoes'])(
      'consultar o acompanhamento não abre o destino %s',
      async (url) => {
        permissoes.set(['selecao:processos:acompanhar']);

        expect(await ir(url)).toBe('/acesso-negado');
      },
    );
  });

  describe('rotas protegidas', () => {
    it.each(ROTAS_E_PERMISSOES)('abre %s com %s', async (url, permissao) => {
      permissoes.set([permissao]);

      expect(await ir(url)).toBe(url);
    });

    it.each(ROTAS_E_PERMISSOES)('nega %s sem a permissão', async (url) => {
      permissoes.set(['selecao:regras-catalogo:consultar']);

      expect(await ir(url)).toBe('/acesso-negado');
    });

    it('não abre a rota protegida só pelo papel plataforma-admin', async () => {
      Object.assign(authStub, { roles: signal(['plataforma-admin']), hasRole: () => true });
      permissoes.set([]);

      expect(await ir('/processo-seletivo')).toBe('/acesso-negado');
    });

    it('abre o cadastro pela permissão efetiva, sem papel', async () => {
      permissoes.set(['selecao:processos:configurar']);

      expect(await ir('/processo-seletivo')).toBe('/processo-seletivo');
    });

    it('abre o detalhe da inscrição a quem só consulta inscrições, sem abrir o que configura', async () => {
      permissoes.set(['selecao:inscricoes:consultar']);

      expect(await ir('/processo-seletivo/abc/inscricoes/i-1')).toBe(
        '/processo-seletivo/abc/inscricoes/i-1',
      );
      for (const url of [
        '/processo-seletivo/novo',
        '/processo-seletivo/abc',
        '/processo-seletivo/abc/publicacoes',
        '/processo-seletivo/abc/simulacao/inscricao',
      ]) {
        expect(await ir(url)).toBe('/acesso-negado');
      }
    });

    it('abre o comprovante de uma inscrição só a quem também pode emitir', async () => {
      const url = '/processo-seletivo/abc/inscricoes/i-1/comprovantes/1';

      permissoes.set(['selecao:inscricoes:consultar']);
      expect(await ir(url)).toBe('/acesso-negado');

      permissoes.set(['selecao:inscricoes:consultar', 'selecao:inscricoes:emitir-comprovante']);
      expect(await ir(url)).toBe(url);
    });

    it('nega o comprovante a quem só pode emitir, sem consultar as inscrições do processo', async () => {
      permissoes.set(['selecao:inscricoes:emitir-comprovante']);

      expect(await ir('/processo-seletivo/abc/inscricoes/i-1/comprovantes/1')).toBe(
        '/acesso-negado',
      );
    });

    it('nega o detalhe da inscrição a quem só configura processos', async () => {
      permissoes.set(['selecao:processos:configurar']);

      expect(await ir('/processo-seletivo/abc/inscricoes/i-1')).toBe('/acesso-negado');
    });

    it.each([
      '/processo-seletivo',
      '/processo-seletivo/novo',
      '/processo-seletivo/abc/publicacoes',
      '/processo-seletivo/abc/simulacao/inscricao',
    ])('preserva a rota contextual %s', async (url) => {
      permissoes.set(['selecao:processos:configurar']);

      expect(await ir(url)).toBe(url);
    });
  });

  describe('notas do ENEM do processo', () => {
    const URL_DAS_NOTAS = '/processo-seletivo/abc/notas-do-enem';
    const concede = (campos: Partial<CapacidadesNaBancaDto>) =>
      obterCapacidades.mockReturnValue(
        of(apiOk({ ...NENHUMA_CAPACIDADE, ...campos }, 200, new HttpHeaders())),
      );

    it.each([
      ['gera o envio', { gerarEnvioAoInep: true }],
      ['importa o retorno', { importarRetornoDoInep: true }],
      ['consulta o retorno', { consultarRetornoDoInep: true }],
      ['resolve conflito', { resolverConflitoDoInep: true }],
      ['consulta os envios', { consultarEnviosDoInep: true }],
    ] as const)('abre a quem %s, sem nenhuma permissão de configurar', async (_caso, campos) => {
      permissoes.set([]);
      concede(campos);

      expect(await ir(URL_DAS_NOTAS)).toBe(URL_DAS_NOTAS);
      expect(obterCapacidades).toHaveBeenCalledWith('abc');
    });

    it('abre a quem configura o processo e é designado', async () => {
      permissoes.set(['selecao:processos:configurar']);
      concede({ gerarEnvioAoInep: true });

      expect(await ir(URL_DAS_NOTAS)).toBe(URL_DAS_NOTAS);
    });

    it('leva ao acesso negado quem não é designado, mesmo podendo configurar o processo', async () => {
      permissoes.set(['selecao:processos:configurar']);

      expect(await ir(URL_DAS_NOTAS)).toBe('/acesso-negado');
    });

    it('leva ao acesso negado quem só pode decidir a homologação', async () => {
      concede({ decidirHomologacao: true });

      expect(await ir(URL_DAS_NOTAS)).toBe('/acesso-negado');
    });

    it('leva ao acesso negado quando a API não encontra o processo', async () => {
      const problema = { status: 404, code: 'x', title: 'x', type: 'x', traceId: '' };
      obterCapacidades.mockReturnValue(
        of(apiFailure(problema as ProblemDetails, 404, new HttpHeaders())),
      );

      expect(await ir(URL_DAS_NOTAS)).toBe('/acesso-negado');
    });

    it('leva ao acesso negado quando a consulta está indisponível', async () => {
      const problema = { status: 503, code: 'x', title: 'x', type: 'x', traceId: '' };
      obterCapacidades.mockReturnValue(
        of(apiFailure(problema as ProblemDetails, 503, new HttpHeaders())),
      );

      expect(await ir(URL_DAS_NOTAS)).toBe('/acesso-negado');
    });

    it('manda quem não tem sessão ao login, sem consultar a capacidade', async () => {
      autenticado.set(false);

      await router.navigateByUrl(URL_DAS_NOTAS);

      expect(login).toHaveBeenCalledWith(URL_DAS_NOTAS);
      expect(obterCapacidades).not.toHaveBeenCalled();
    });

    it('consulta de novo ao trocar de processo na mesma tela', async () => {
      concede({ gerarEnvioAoInep: true });

      await ir(URL_DAS_NOTAS);
      await ir('/processo-seletivo/xyz/notas-do-enem');

      expect(obterCapacidades).toHaveBeenCalledWith('xyz');
    });
  });

  describe('decisão das inscrições', () => {
    const url = '/processo-seletivo/abc/fases/fase/bancas/banca/decisao-da-homologacao';
    it('abre com capacidade de decidir', async () => {
      obterCapacidades.mockReturnValue(
        of(apiOk({ ...NENHUMA_CAPACIDADE, decidirHomologacao: true }, 200, new HttpHeaders())),
      );
      expect(await ir(url)).toBe(url);
    });
    it('nega sem capacidade de decidir', async () => {
      expect(await ir(url)).toBe('/acesso-negado');
    });
  });

  describe('entradas antigas', () => {
    const ENTRADAS = ['/inscricoes', '/homologacao', '/notas', '/classificacao'];

    it.each(ENTRADAS)('redireciona %s ao painel sem exigir a permissão antiga', async (url) => {
      expect(await ir(url)).toBe('/dashboard');
    });

    it.each(ENTRADAS.flatMap((url) => [`${url}/`, `${url}?x=1`, `${url}#topo`]))(
      'redireciona %s',
      async (url) => {
        expect(await ir(url)).toBe('/dashboard');
      },
    );

    it('manda quem não tem sessão ao login, inclusive em acesso direto', async () => {
      autenticado.set(false);

      await router.navigateByUrl('/notas');

      expect(login).toHaveBeenCalledWith('/notas');
      expect(router.url).toBe('/');
    });
  });
});
