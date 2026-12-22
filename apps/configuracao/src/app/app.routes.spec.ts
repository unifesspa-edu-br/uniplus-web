import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { appRoutes } from './app.routes';

const autenticado = signal(true);
const concedidas = signal<readonly string[]>([]);
const login = vi.fn();

const permissoesStub = {
  garantir: () => Promise.resolve(),
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => concedidas().includes(codigo)),
  temNoModulo: (...modulos: string[]) =>
    concedidas().some((codigo) => modulos.some((modulo) => codigo.startsWith(`${modulo}:`))),
};

describe('appRoutes — acesso pelas permissões efetivas', () => {
  let router: Router;

  beforeEach(() => {
    autenticado.set(true);
    concedidas.set([]);
    login.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: { authenticated: autenticado, sessaoEncerrada: () => false, login },
        },
        { provide: PermissoesService, useValue: permissoesStub },
      ],
    });
    router = TestBed.inject(Router);
  });

  async function ir(url: string): Promise<string> {
    await router.navigateByUrl(url);
    return router.url;
  }

  // A primeira navegação carrega a rota preguiçosa, o que passa do tempo padrão com a máquina cheia.
  it('abre a tela cuja permissão a pessoa tem', { timeout: 20_000 }, async () => {
    concedidas.set(['configuracao:campi:manter']);

    expect(await ir('/campi')).toBe('/campi');
  });

  it('nega a tela quando falta a permissão dela, ainda que haja outras do módulo', async () => {
    concedidas.set(['configuracao:campi:manter']);

    expect(await ir('/cursos')).toBe('/acesso-negado');
  });

  it('abre a reserva demográfica só com a permissão de manter as referências', async () => {
    concedidas.set(['configuracao:campi:manter']);
    expect(await ir('/reserva-demografica')).toBe('/acesso-negado');

    concedidas.set(['configuracao:referencias-reserva-demografica:manter']);
    expect(await ir('/reserva-demografica')).toBe('/reserva-demografica');
  });

  it('abre o cadastro de Tipo de Ato pela permissão de Publicações', async () => {
    concedidas.set(['publicacoes:tipos-ato:manter']);

    expect(await ir('/tipos-ato')).toBe('/tipos-ato');
  });

  it('abre a lista de tipos de processo só com a consulta', async () => {
    concedidas.set(['configuracao:tipos-processo:consultar']);

    expect(await ir('/tipos-processo')).toBe('/tipos-processo');
  });

  it('nega a edição de modelo de formulário a quem só consulta', async () => {
    concedidas.set(['configuracao:modelos-formulario:consultar']);

    expect(await ir('/modelos-formulario')).toBe('/modelos-formulario');
    expect(await ir('/modelos-formulario/abc')).toBe('/acesso-negado');
  });

  it('abre a aprovação da proteção do catálogo só com a permissão de aprovar, e não a de manter o cadastro', async () => {
    concedidas.set(['configuracao:tipos-documento:manter']);
    expect(await ir('/protecao-do-catalogo')).toBe('/acesso-negado');

    concedidas.set(['configuracao:protecao-do-catalogo:aprovar']);
    expect(await ir('/protecao-do-catalogo')).toBe('/protecao-do-catalogo');
  });

  it('protege a rota de modelos de documento pela permissão de manutenção', async () => {
    concedidas.set(['configuracao:tipos-documento:manter']);
    expect(await ir('/modelos-documento')).toBe('/acesso-negado');
    const rota = appRoutes
      .flatMap((item) => item.children ?? [])
      .find((item) => item.path === 'modelos-documento');
    expect(rota?.data?.['breadcrumb']).toBe('Modelo de documento');
    expect(rota?.loadChildren).toBeDefined();
  });

  it('sem nenhuma permissão, não abre o módulo e não quebra', async () => {
    expect(await ir('/')).toBe('/acesso-negado');
    expect(await ir('/campi')).toBe('/acesso-negado');
  });

  it('abre a consulta de modalidades sem nenhuma permissão', async () => {
    expect(await ir('/modalidades')).toBe('/modalidades');
    expect(await ir('/modalidades/exemplo')).toBe('/modalidades/exemplo');
  });

  it('abre as turmas de ingresso sem permissão alguma, ao contrário da lista de ofertas', async () => {
    expect(await ir('/ofertas-curso/exemplo/turmas')).toBe('/ofertas-curso/exemplo/turmas');
    expect(await ir('/ofertas-curso')).toBe('/acesso-negado');
  });

  it('manda ao login quem abre as turmas de ingresso sem sessão', async () => {
    autenticado.set(false);

    await router.navigateByUrl('/ofertas-curso/exemplo/turmas');

    expect(login).toHaveBeenCalledWith('/ofertas-curso/exemplo/turmas');
  });

  it('não usa modalidades como destino de entrada', async () => {
    concedidas.set(['configuracao:modalidades:manter']);
    expect(await ir('/')).toBe('/acesso-negado');
  });

  it('a entrada sem destino leva à primeira tela que a pessoa pode abrir', async () => {
    concedidas.set(['configuracao:cursos:manter', 'configuracao:modalidades:manter']);

    expect(await ir('/')).toBe('/cursos');
  });

  it('abre o pedido de acesso a quem está autenticado e não tem nenhuma permissão', async () => {
    expect(await ir('/acessos/pedidos')).toBe('/acessos/pedidos');
    expect(await ir('/acessos/pedidos/novo')).toBe('/acessos/pedidos/novo');
  });

  it('nega cada tela de administração de acesso sem a permissão dela', async () => {
    concedidas.set(['autorizacao:pedidos:aprovar-funcional']);

    expect(await ir('/acessos/fila-do-gestor')).toBe('/acessos/fila-do-gestor');
    expect(await ir('/acessos/fila-da-protecao-de-dados')).toBe('/acesso-negado');
    expect(await ir('/acessos/concessoes')).toBe('/acesso-negado');
    expect(await ir('/acessos/perfis')).toBe('/acesso-negado');
    expect(await ir('/acessos/versoes-de-perfil/gestao-de-acessos')).toBe('/acesso-negado');
    expect(await ir('/acessos/versoes-de-perfil/protecao-de-dados')).toBe('/acesso-negado');
  });

  it('abre o perfil de acesso e o link da versão a quem mantém ou aprova perfis', async () => {
    for (const permissao of [
      'autorizacao:perfis:manter',
      'autorizacao:perfis:aprovar-funcional',
      'autorizacao:perfis:aprovar-protecao-de-dados',
    ]) {
      concedidas.set([permissao]);

      expect(await ir('/acessos/perfis')).toBe('/acessos/perfis');
      expect(await ir('/acessos/perfis/p1')).toBe('/acessos/perfis/p1');
      expect(await ir('/acessos/perfis/p1/versoes/v2')).toBe('/acessos/perfis/p1/versoes/v2');
    }
  });

  it('leva o link da versão ao acesso negado sem permissão de perfis', async () => {
    concedidas.set(['autorizacao:concessoes:administrar']);

    expect(await ir('/acessos/perfis/p1/versoes/v2')).toBe('/acesso-negado');
  });

  it('abre a fila de versões de perfil de cada etapa a quem tem a permissão dela', async () => {
    concedidas.set(['autorizacao:perfis:aprovar-funcional']);

    expect(await ir('/acessos/versoes-de-perfil/gestao-de-acessos')).toBe(
      '/acessos/versoes-de-perfil/gestao-de-acessos',
    );
    expect(await ir('/acessos/versoes-de-perfil/protecao-de-dados')).toBe('/acesso-negado');
  });

  it('manda quem não tem sessão ao login', async () => {
    autenticado.set(false);

    await router.navigateByUrl('/campi');

    expect(login).toHaveBeenCalledWith('/campi');
  });
});
