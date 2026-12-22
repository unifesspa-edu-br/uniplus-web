import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AceitesPendentes,
  AuthService,
  PerfisDeAcessoService,
  PermissoesService,
  UserContextService,
  type EstadoDosPerfis,
  AUTORIZACAO_BASE_PATH,
} from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { LayoutComponent } from './layout';

const concedidas = signal<readonly string[]>([]);
const permissoesStub = {
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => concedidas().includes(codigo)),
};
const estadoDosPerfis = signal<EstadoDosPerfis>('carregada');
const rotulosDosPerfis = signal<readonly string[]>([]);
const perfisStub = { estado: estadoDosPerfis, rotulos: rotulosDosPerfis, perfis: signal([]) };
const userContextStub = {
  user: signal({
    id: 'u-1',
    username: 'leandro',
    nome: 'Leandro',
    email: 'leandro@exemplo.test',
  }),
  displayName: signal('Leandro'),
  firstDisplayName: signal('Leandro'),
};

const PERMISSOES_DA_ADMINISTRACAO = [
  'autorizacao:pedidos:aprovar-funcional',
  'autorizacao:pedidos:aprovar-protecao-de-dados',
  'autorizacao:concessoes:administrar',
  'autorizacao:perfis:manter',
];
const MENU_DA_ADMINISTRACAO = [
  'Modalidade',
  'Meus pedidos',
  'Providências',
  'Fila da gestão de acessos',
  'Fila do Representante do controlador',
  'Histórico de pedidos',
  'Concessões',
  'Perfis de acesso',
  'Divergências da governança',
];
const MENU_DE_CONSULTA = [
  'Modalidade',
  'Meus pedidos',
  'Histórico de pedidos',
  'Concessões',
  'Perfis de acesso',
  'Divergências da governança',
];

describe('LayoutComponent — menu pelas permissões efetivas', () => {
  beforeEach(async () => {
    concedidas.set([]);
    estadoDosPerfis.set('carregada');
    rotulosDosPerfis.set([]);
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [
        { provide: AceitesPendentes, useValue: { reabrir: vi.fn() } },
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { logout: () => undefined } },
        { provide: PerfisDeAcessoService, useValue: perfisStub },
        { provide: UserContextService, useValue: userContextStub },
        { provide: PermissoesService, useValue: permissoesStub },
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
      ],
    }).compileComponents();
  });

  function itensDoMenu(): string[] {
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'nav[aria-label="Navegação principal"] a',
      ),
    )
      .map((a) => a.textContent?.trim() ?? '')
      .filter((texto) => texto.length > 0);
  }

  it('mostra as telas permitidas e as abertas a toda pessoa autenticada', () => {
    concedidas.set(['configuracao:campi:manter', 'organizacao:unidades:manter']);

    expect(itensDoMenu()).toEqual(['Campus', 'Unidade', 'Modalidade', 'Meus pedidos']);
  });

  it('mostra Tipo de Ato a quem tem a permissão de Publicações', () => {
    concedidas.set(['publicacoes:tipos-ato:manter']);

    expect(itensDoMenu()).toEqual(['Modalidade', 'Tipo de Ato', 'Meus pedidos']);
  });

  it('sem permissão alguma, mostra as telas abertas a toda pessoa autenticada', () => {
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    expect(itensDoMenu()).toEqual(['Modalidade', 'Meus pedidos']);
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav .sidebar__label'),
    ).toHaveLength(2);
  });

  it('mostra a administração de acesso conforme a permissão de cada tela', () => {
    concedidas.set(PERMISSOES_DA_ADMINISTRACAO);

    expect(itensDoMenu()).toEqual(MENU_DA_ADMINISTRACAO);
  });

  it('oferece a fila das providências a quem só solicita providência, para acompanhá-la', () => {
    concedidas.set(['autorizacao:providencias:solicitar']);

    expect(itensDoMenu()).toEqual(['Modalidade', 'Meus pedidos', 'Providências']);
  });

  it('não oferece a fila do Representante do controlador a quem só aprova como gestor', () => {
    concedidas.set(['autorizacao:pedidos:aprovar-funcional']);

    expect(itensDoMenu()).toEqual([
      'Modalidade',
      'Meus pedidos',
      'Fila da gestão de acessos',
      'Histórico de pedidos',
    ]);
  });

  it('oferece as versões e as janelas da etapa a quem só tem a permissão de aprovar, com a lista de perfis', () => {
    concedidas.set(['autorizacao:perfis:aprovar-funcional']);

    expect(itensDoMenu()).toEqual([
      'Modalidade',
      'Meus pedidos',
      'Perfis de acesso',
      'Versões na gestão de acessos',
      'Revisões das concessões na gestão de acessos',
      'Reclassificações na gestão de acessos',
    ]);
  });

  it('não oferece as janelas da proteção de dados a quem só aprova pela gestão de acessos', () => {
    concedidas.set(['autorizacao:perfis:aprovar-funcional']);

    expect(itensDoMenu()).not.toContain('Revisões das concessões na proteção de dados');
  });

  it('oferece a reclassificação da etapa e as divergências a quem tem a permissão de cada tela', () => {
    concedidas.set(['autorizacao:perfis:aprovar-protecao-de-dados']);

    expect(itensDoMenu()).toEqual([
      'Modalidade',
      'Meus pedidos',
      'Perfis de acesso',
      'Versões na proteção de dados',
      'Revisões das concessões na proteção de dados',
      'Reclassificações na proteção de dados',
      'Divergências da governança',
    ]);
  });

  it('oferece a reclassificação da gestão de acessos sem as divergências a quem só aprova por ela', () => {
    concedidas.set(['autorizacao:perfis:aprovar-funcional']);

    const itens = itensDoMenu();
    expect(itens).toContain('Reclassificações na gestão de acessos');
    expect(itens).not.toContain('Divergências da governança');
    expect(itens).not.toContain('Reclassificações na proteção de dados');
  });

  it('oferece as divergências, mas não a reclassificação, a quem só mantém perfis', () => {
    concedidas.set(['autorizacao:perfis:manter']);

    const itens = itensDoMenu();
    expect(itens).toContain('Divergências da governança');
    expect(itens).not.toContain('Reclassificações na gestão de acessos');
  });

  it.each([
    'autorizacao:revisoes:conduzir',
    'autorizacao:revisoes:rever-protecao-de-dados',
    'autorizacao:revisoes:consultar',
  ])('oferece as revisões de acesso a quem tem %s', (permissao) => {
    concedidas.set([permissao]);

    expect(itensDoMenu()).toEqual(['Modalidade', 'Meus pedidos', 'Revisões de acesso']);
  });

  it('não oferece as revisões de acesso a quem não as conduz, revê nem consulta', () => {
    concedidas.set(PERMISSOES_DA_ADMINISTRACAO);

    expect(itensDoMenu()).not.toContain('Revisões de acesso');
  });

  it('a quem só consulta pedidos, concessões e versões, oferece as telas de leitura e nenhuma fila de decisão', () => {
    concedidas.set([
      'autorizacao:pedidos:consultar',
      'autorizacao:concessoes:consultar',
      'autorizacao:perfis:consultar-versoes',
    ]);

    expect(itensDoMenu()).toEqual(MENU_DE_CONSULTA);
  });

  it('oferece a publicação do termo só a quem tem a permissão de publicar', () => {
    concedidas.set(['autorizacao:termos:publicar']);
    expect(itensDoMenu()).toEqual([
      'Modalidade',
      'Meus pedidos',
      'Termo de confidencialidade e responsabilidade',
    ]);

    concedidas.set(PERMISSOES_DA_ADMINISTRACAO);
    expect(itensDoMenu()).not.toContain('Termo de confidencialidade e responsabilidade');
  });

  it('oferece os motivos de decisão só a quem tem a permissão de manter', () => {
    concedidas.set(['selecao:motivos-de-decisao:manter']);
    expect(itensDoMenu()).toContain('Motivos de Decisão');

    concedidas.set(['configuracao:tipos-processo:consultar']);
    expect(itensDoMenu()).not.toContain('Motivos de Decisão');
  });

  it('aponta o Início do breadcrumb para a entrada, que escolhe uma tela permitida', () => {
    concedidas.set(['configuracao:tipos-processo:consultar']);
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    const inicio = (fixture.nativeElement as HTMLElement).querySelector(
      'nav[aria-label="Breadcrumb"] a, nav[aria-label*="readcrumb" i] a',
    );

    expect(inicio?.getAttribute('href')).toBe('/');
  });

  it('usa o componente compartilhado do perfil na barra lateral, com o username', () => {
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();

    const barra = (fixture.nativeElement as HTMLElement).querySelector('.sidebar__user-info');
    expect(barra?.querySelector('auth-perfis-da-barra')?.textContent?.trim()).toBe('@leandro');
  });

  async function menuComTotais(totais: object, status = 200): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('http://api.test/api/autorizacao/filas-de-acesso/totais')
      .flush(totais, { status, statusText: 'Resposta' });
    await fixture.whenStable();
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('.sidebar nav') as HTMLElement;
  }

  function totaisExibidos(menu: HTMLElement): Record<string, string> {
    const comTotal = Array.from(menu.querySelectorAll('a')).filter((link) =>
      link.querySelector('.count-badge'),
    );
    return Object.fromEntries(
      comTotal.map((link) => [
        link.getAttribute('href') ?? '',
        link.querySelector('.count-badge')?.textContent?.trim() ?? '',
      ]),
    );
  }

  it('mostra o total de cada uma das três filas, sem mudar o destino do link', async () => {
    concedidas.set(PERMISSOES_DA_ADMINISTRACAO);

    const menu = await menuComTotais({
      providencias: 3,
      gestaoDeAcessos: 1,
      representanteDoControlador: 12,
    });

    expect(totaisExibidos(menu)).toEqual({
      '/acessos/providencias': '3',
      '/acessos/fila-do-gestor': '1',
      '/acessos/fila-da-protecao-de-dados': '12',
    });
  });

  it('não mostra total zero nem a fila sem acesso, mesmo que a resposta traga número', async () => {
    concedidas.set(['autorizacao:providencias:solicitar', 'autorizacao:pedidos:aprovar-funcional']);

    const menu = await menuComTotais({
      providencias: 3,
      gestaoDeAcessos: 0,
      representanteDoControlador: 7,
    });

    expect(totaisExibidos(menu)).toEqual({ '/acessos/providencias': '3' });
    expect(menu.querySelector('a[href="/acessos/fila-do-gestor"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/acessos/fila-da-protecao-de-dados"]')).toBeNull();
  });

  it.each([
    ['o total vem nulo', { providencias: null }, 200],
    ['a consulta falha', {}, 500],
  ])('mantém o menu sem total quando %s', async (_caso, totais, status) => {
    concedidas.set(['autorizacao:providencias:solicitar']);

    const menu = await menuComTotais(totais, status);

    expect(totaisExibidos(menu)).toEqual({});
    expect(menu.querySelector('a[href="/acessos/providencias"]')).not.toBeNull();
  });
});
