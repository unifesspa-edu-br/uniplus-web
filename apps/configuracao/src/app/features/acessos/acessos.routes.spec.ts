import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Route, UrlTree, provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService, PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { EtapaDaVersao } from '@uniplus/shared-data/autorizacao';
import {
  PERMISSOES_DA_CONCESSAO,
  PERMISSOES_DA_JANELA_DE_MIGRACAO,
  PERMISSOES_DA_PROVIDENCIA,
  PERMISSOES_DA_RECLASSIFICACAO,
  PERMISSOES_DA_REVISAO,
  PERMISSOES_DAS_TELAS,
} from '../../acesso/permissoes-das-telas';
import { ACESSOS_ROUTES } from './acessos.routes';

const raiz = ACESSOS_ROUTES[0] as Route;
const filhas = (raiz.children ?? []) as Route[];
const rota = (caminho: string): Route => {
  const encontrada = filhas.find((item) => item.path === caminho);
  if (!encontrada) throw new Error(`rota ausente: ${caminho}`);
  return encontrada;
};

function provedoresDeSessao(concedidas: readonly string[]) {
  const temAlguma = (...codigos: string[]) => codigos.some((c) => concedidas.includes(c));
  return [
    provideRouter([]),
    {
      provide: AuthService,
      useValue: { authenticated: () => true, sessaoEncerrada: () => false, login: vi.fn() },
    },
    { provide: PermissoesService, useValue: { garantir: () => Promise.resolve(), temAlguma } },
  ];
}

/** Executa a guarda da rota para quem tem sessão e as permissões informadas. */
async function decidirAcesso(caminho: string, concedidas: readonly string[]) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: provedoresDeSessao(concedidas) });
  const [guarda] = rota(caminho).canActivate as CanActivateFn[];
  return TestBed.runInInjectionContext(() =>
    guarda({} as never, { url: `/acessos/${caminho}` } as never),
  );
}

const PROTEGIDAS = [
  ['fila-do-gestor', 'acessos/fila-do-gestor'],
  ['fila-da-protecao-de-dados', 'acessos/fila-da-protecao-de-dados'],
  ['historico', 'acessos/historico'],
  ['concessoes', 'acessos/concessoes'],
  ['perfis', 'acessos/perfis'],
  ['perfis/:id', 'acessos/perfis'],
  ['perfis/:id/versoes/:versaoId', 'acessos/perfis'],
  ['versoes-de-perfil/gestao-de-acessos', 'acessos/versoes-de-perfil/gestao-de-acessos'],
  ['versoes-de-perfil/protecao-de-dados', 'acessos/versoes-de-perfil/protecao-de-dados'],
  ['janelas-de-migracao/gestao-de-acessos', 'acessos/janelas-de-migracao/gestao-de-acessos'],
  ['janelas-de-migracao/protecao-de-dados', 'acessos/janelas-de-migracao/protecao-de-dados'],
  ['reclassificacoes/gestao-de-acessos', 'acessos/reclassificacoes/gestao-de-acessos'],
  ['reclassificacoes/protecao-de-dados', 'acessos/reclassificacoes/protecao-de-dados'],
  ['governanca/divergencias', 'acessos/governanca/divergencias'],
  ['revisoes', 'acessos/revisoes'],
  ['termo-de-responsabilidade', 'acessos/termo-de-responsabilidade'],
  ['providencias', 'acessos/providencias'],
] as const;

const permissoesDa = (tela: (typeof PROTEGIDAS)[number][1]): readonly string[] =>
  PERMISSOES_DAS_TELAS[tela];

describe('rotas dos acessos', () => {
  it('abre nos próprios pedidos e espera as permissões antes de qualquer tela', () => {
    expect(raiz.canActivate).toHaveLength(1);
    expect(rota('').redirectTo).toBe('pedidos');
  });

  describe.each(PROTEGIDAS)('%s', (caminho, tela) => {
    const exigidas = permissoesDa(tela);

    it.each(exigidas)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso(caminho, [permissao])).toBe(true);
    });

    it('leva ao acesso negado sem nenhuma permissão', async () => {
      const decisao = await decidirAcesso(caminho, []);
      expect(decisao).toBeInstanceOf(UrlTree);
      expect((decisao as UrlTree).toString()).toBe('/acesso-negado');
    });

    it('leva ao acesso negado com a permissão de outra tela', async () => {
      const dasOutras = PROTEGIDAS.filter(([, outra]) => outra !== tela).flatMap(([, outra]) =>
        permissoesDa(outra).filter((permissao) => !exigidas.includes(permissao)),
      );
      expect(dasOutras.length).toBeGreaterThan(0);
      expect(await decidirAcesso(caminho, dasOutras)).toBeInstanceOf(UrlTree);
    });
  });

  describe('perfis/:id/janela', () => {
    it.each(PERMISSOES_DA_JANELA_DE_MIGRACAO)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso('perfis/:id/janela', [permissao])).toBe(true);
    });

    it('leva ao acesso negado com a permissão de outra tela', async () => {
      const decisao = await decidirAcesso('perfis/:id/janela', [
        ...PERMISSOES_DAS_TELAS['acessos/concessoes'],
      ]);
      expect(decisao).toBeInstanceOf(UrlTree);
    });
  });

  describe('reclassificacoes/:id', () => {
    it.each(PERMISSOES_DA_RECLASSIFICACAO)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso('reclassificacoes/:id', [permissao])).toBe(true);
    });

    it('leva ao acesso negado com a permissão de outra tela', async () => {
      const decisao = await decidirAcesso('reclassificacoes/:id', [
        ...PERMISSOES_DAS_TELAS['acessos/concessoes'],
      ]);
      expect(decisao).toBeInstanceOf(UrlTree);
    });
  });

  describe('concessoes/:id', () => {
    it.each(PERMISSOES_DA_CONCESSAO)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso('concessoes/:id', [permissao])).toBe(true);
    });

    it('leva ao acesso negado só com a permissão de consultar revisões', async () => {
      const decisao = await decidirAcesso('concessoes/:id', [
        PERMISSAO.autorizacao.revisoesConsultar,
      ]);
      expect(decisao).toBeInstanceOf(UrlTree);
    });
  });

  describe('providencias/:id', () => {
    it.each(PERMISSOES_DA_PROVIDENCIA)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso('providencias/:id', [permissao])).toBe(true);
    });

    it('recusa quem só consulta as concessões', async () => {
      const decisao = await decidirAcesso('providencias/:id', [
        PERMISSAO.autorizacao.concessoesConsultar,
      ]);
      expect(decisao).not.toBe(true);
    });
  });

  describe('revisoes/:id', () => {
    it.each(PERMISSOES_DA_REVISAO)('abre com a permissão %s', async (permissao) => {
      expect(await decidirAcesso('revisoes/:id', [permissao])).toBe(true);
    });

    it('leva ao acesso negado sem permissão de conduzir, rever nem consultar revisões', async () => {
      const decisao = await decidirAcesso('revisoes/:id', [
        ...PERMISSOES_DAS_TELAS['acessos/concessoes'],
        ...PERMISSOES_DAS_TELAS['acessos/fila-da-protecao-de-dados'],
      ]);
      expect(decisao).toBeInstanceOf(UrlTree);
    });
  });

  describe('Encarregado de dados, que só consulta', () => {
    const { autorizacao } = PERMISSAO;
    const SO_CONSULTA = [
      autorizacao.perfisConsultarVersoes,
      autorizacao.pedidosConsultar,
      autorizacao.concessoesConsultar,
    ];

    it.each([
      'historico',
      'concessoes',
      'concessoes/:id',
      'perfis',
      'perfis/:id',
      'perfis/:id/versoes/:versaoId',
      'perfis/:id/janela',
      'reclassificacoes/:id',
      'governanca/divergencias',
    ])('abre a tela de leitura %s', async (caminho) => {
      expect(await decidirAcesso(caminho, SO_CONSULTA)).toBe(true);
    });

    it.each([
      'fila-do-gestor',
      'fila-da-protecao-de-dados',
      'versoes-de-perfil/gestao-de-acessos',
      'versoes-de-perfil/protecao-de-dados',
      'janelas-de-migracao/gestao-de-acessos',
      'janelas-de-migracao/protecao-de-dados',
      'reclassificacoes/gestao-de-acessos',
      'reclassificacoes/protecao-de-dados',
      'termo-de-responsabilidade',
    ])('leva ao acesso negado na fila de decisão %s', async (caminho) => {
      expect(await decidirAcesso(caminho, SO_CONSULTA)).toBeInstanceOf(UrlTree);
    });
  });

  it.each(['pedidos', 'pedidos/novo', 'pedidos/:id'])(
    '%s fica aberta a quem tem sessão, sem permissão de administração',
    (caminho) => {
      expect(rota(caminho).canActivate).toBeUndefined();
    },
  );

  it.each([
    ['pedidos', 'meus'],
    ['fila-do-gestor', 'gestor'],
    ['fila-da-protecao-de-dados', 'protecao_de_dados'],
    ['historico', 'todos'],
  ])('%s lista a fila %s', (caminho, fila) => {
    expect(rota(caminho).data?.['fila']).toBe(fila);
  });

  it.each([
    ['versoes-de-perfil/gestao-de-acessos', EtapaDaVersao.GESTAO_DE_ACESSOS],
    ['versoes-de-perfil/protecao-de-dados', EtapaDaVersao.PROTECAO_DE_DADOS],
    ['janelas-de-migracao/gestao-de-acessos', EtapaDaVersao.GESTAO_DE_ACESSOS],
    ['janelas-de-migracao/protecao-de-dados', EtapaDaVersao.PROTECAO_DE_DADOS],
    ['reclassificacoes/gestao-de-acessos', EtapaDaVersao.GESTAO_DE_ACESSOS],
    ['reclassificacoes/protecao-de-dados', EtapaDaVersao.PROTECAO_DE_DADOS],
  ])('%s lista a etapa %s', (caminho, etapa) => {
    expect(rota(caminho).data?.['etapa']).toBe(etapa);
  });

  const GRUPOS_DE_TELAS: readonly (readonly [string, RegExp])[] = [
    ['pedidos', /^(pedidos|fila-|historico)/u],
    ['concessões', /^concessoes/u],
    ['janela e revisões', /^(janelas-de-migracao|perfis\/:id\/janela$|revisoes)/u],
    ['perfis e versões', /^(perfis|versoes-de-perfil|reclassificacoes|governanca)/u],
    ['termo', /^termo-de-responsabilidade$/u],
    ['providências', /^providencias/u],
  ];
  const carregaveis = filhas.filter((item) => item.loadComponent !== undefined);
  const grupoDe = (item: Route) =>
    GRUPOS_DE_TELAS.find(([, padrao]) => padrao.test(item.path ?? ''))?.[0];

  it('carrega sob demanda as 25 telas, cada uma num grupo', () => {
    expect(carregaveis).toHaveLength(25);
    expect(carregaveis.filter((item) => grupoDe(item) === undefined)).toEqual([]);
  });

  it.each(GRUPOS_DE_TELAS.map(([nome]) => nome))(
    'carrega sob demanda as telas de %s',
    async (nome) => {
      const doGrupo = carregaveis.filter((item) => grupoDe(item) === nome);
      expect(doGrupo.length).toBeGreaterThan(0);
      for (const item of doGrupo) {
        expect(await (item.loadComponent as () => Promise<unknown>)()).toBeTypeOf('function');
      }
    },
  );
});
