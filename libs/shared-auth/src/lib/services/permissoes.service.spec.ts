import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { AUTORIZACAO_BASE_PATH } from '../tokens/auth.tokens';
import { AuthService } from './auth.service';
import { AceitesPendentes } from './aceites-pendentes.service';
import { PermissoesService } from './permissoes.service';

const URL = 'http://api.test/api/autorizacao/permissoes/efetivas';

const MOTIVOS = { codigo: 'selecao:motivos-de-decisao:manter', nome: 'Manter motivos' } as const;
const CAMPI = { codigo: 'configuracao:campi:manter', nome: 'Manter campi' } as const;
const PERMISSOES_DE_EXEMPLO = [MOTIVOS, CAMPI];

describe('PermissoesService', () => {
  const sessao = signal<string | null>(null);
  const aceitesRegistrados = signal(0);
  let http: HttpTestingController;
  let service: PermissoesService;

  beforeEach(() => {
    aceitesRegistrados.set(0);
    sessao.set('leandro:0');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
        { provide: AuthService, useValue: { sessao } },
        { provide: AceitesPendentes, useValue: { aceitesRegistrados } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(PermissoesService);
  });

  afterEach(() => http.verify());

  async function carregar(permissoes: unknown[]): Promise<void> {
    const pronta = service.garantir();
    http.expectOne(URL).flush(permissoes);
    await pronta;
  }

  function permissoesVigentes(): string[] {
    return PERMISSOES_DE_EXEMPLO.filter(({ codigo }) => service.tem(codigo)).map(
      ({ codigo }) => codigo,
    );
  }

  it('consulta a API com o media type versionado', async () => {
    const pronta = service.garantir();
    const requisicao = http.expectOne(URL);
    expect(requisicao.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.permissao-efetiva.v1+json',
    );
    requisicao.flush([MOTIVOS, CAMPI]);
    await pronta;
  });

  it('expõe os códigos recebidos', async () => {
    await carregar([MOTIVOS, CAMPI]);

    expect(service.estado()).toBe('carregada');
    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(true);
    expect(service.tem('selecao:processos:configurar')).toBe(false);
    expect(service.temAlguma('selecao:processos:configurar', 'configuracao:campi:manter')).toBe(
      true,
    );
    expect(service.temNoModulo('configuracao')).toBe(true);
    expect(service.temNoModulo('publicacoes', 'organizacao')).toBe(false);
  });

  it('carrega uma vez por sessão, ainda que várias partes perguntem', async () => {
    const primeira = service.garantir();
    const segunda = service.garantir();
    http.expectOne(URL).flush([CAMPI]);
    await Promise.all([primeira, segunda]);

    await service.garantir();

    expect(service.tem('configuracao:campi:manter')).toBe(true);
  });

  it('recarrega na troca de sessão e descarta as permissões do usuário anterior', async () => {
    await carregar([MOTIVOS]);

    sessao.set('caroline:0');
    const pronta = service.garantir();

    expect(service.estado()).toBe('carregando');
    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(false);
    http.expectOne(URL).flush([CAMPI]);
    await pronta;

    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });

  it('recarrega na renovação do token sem esvaziar as permissões do mesmo usuário', async () => {
    await carregar([MOTIVOS]);

    sessao.set('leandro:1');
    const pronta = service.garantir();
    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(true);
    http.expectOne(URL).flush([CAMPI]);
    await pronta;

    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });

  it('esvazia as permissões no logout e não consulta a API sem sessão', async () => {
    await carregar([MOTIVOS]);

    sessao.set(null);
    await service.garantir();

    expect(service.estado()).toBe('pendente');
    expect(service.codigos().size).toBe(0);
    http.expectNone(URL);
  });

  it('trata a lista vazia sem erro', async () => {
    await carregar([]);

    expect(service.estado()).toBe('carregada');
    expect(service.tem('selecao:processos:configurar')).toBe(false);
    expect(service.temNoModulo('selecao')).toBe(false);
  });

  it('fica sem permissões quando a API recusa (401)', async () => {
    const pronta = service.garantir();
    http.expectOne(URL).flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401 },
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await pronta;

    expect(service.estado()).toBe('indisponivel');
    expect(service.codigos().size).toBe(0);
  });

  function renovar(): Promise<void> {
    sessao.update((atual) => `${atual?.split(':')[0]}:${Number(atual?.split(':')[1]) + 1}`);
    return service.garantir();
  }

  it('mantém as permissões da mesma pessoa quando a recarga da renovação falha por rede', async () => {
    await carregar([MOTIVOS]);

    const pronta = renovar();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await pronta;

    expect(service.estado()).toBe('carregada');
    expect(permissoesVigentes()).toEqual([MOTIVOS.codigo]);
  });

  it('mantém as permissões da mesma pessoa quando o servidor responde com erro 500', async () => {
    await carregar([MOTIVOS]);

    const pronta = renovar();
    http.expectOne(URL).flush(null, { status: 500, statusText: 'Server Error' });
    await pronta;

    expect(service.estado()).toBe('carregada');
    expect(permissoesVigentes()).toEqual([MOTIVOS.codigo]);
  });

  it('esvazia as permissões da mesma pessoa quando a API a recusa na recarga (401)', async () => {
    await carregar([MOTIVOS]);

    const pronta = renovar();
    http.expectOne(URL).flush(
      { type: 'about:blank', title: 'Unauthorized', status: 401 },
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await pronta;

    expect(service.estado()).toBe('indisponivel');
    expect(service.codigos().size).toBe(0);
  });

  it('não esconde as permissões que já valem enquanto a recarga da mesma pessoa não responde', async () => {
    await carregar([MOTIVOS]);

    const pronta = renovar();

    expect(service.estado()).toBe('carregada');
    expect(permissoesVigentes()).toEqual([MOTIVOS.codigo]);
    http.expectOne(URL).flush([MOTIVOS]);
    await pronta;
  });

  it('mantém as permissões em falhas seguidas e adota a lista nova na primeira recarga que dá certo', async () => {
    await carregar([MOTIVOS, CAMPI]);

    for (let falhas = 0; falhas < 2; falhas++) {
      const pronta = renovar();
      http.expectOne(URL).error(new ProgressEvent('error'));
      await pronta;
      expect(permissoesVigentes()).toEqual([MOTIVOS.codigo, CAMPI.codigo]);
    }
    const pronta = renovar();
    http.expectOne(URL).flush([CAMPI]);
    await pronta;

    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });

  it('uma resposta atrasada de uma recarga já substituída não troca o que a mais recente deixou', async () => {
    await carregar([MOTIVOS]);

    const antiga = renovar();
    const antigaRequisicao = http.expectOne(URL);
    const recente = renovar();
    const recenteRequisicao = http.expectOne(URL);
    recenteRequisicao.error(new ProgressEvent('error'));
    await recente;
    antigaRequisicao.flush([CAMPI]);
    await antiga;

    expect(service.estado()).toBe('carregada');
    expect(permissoesVigentes()).toEqual([MOTIVOS.codigo]);
  });

  it('uma resposta que não é a lista esperada esvazia as permissões, e não vale como queda', async () => {
    await carregar([MOTIVOS]);

    const pronta = renovar();
    http.expectOne(URL).flush({ inesperado: true });
    await pronta;

    expect(service.estado()).toBe('indisponivel');
    expect(service.codigos().size).toBe(0);
  });

  it('esvazia as permissões mantidas depois de uma falha quando a sessão termina', async () => {
    await carregar([MOTIVOS]);
    const pronta = renovar();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await pronta;

    sessao.set(null);
    await service.garantir();

    expect(service.estado()).toBe('pendente');
    expect(service.codigos().size).toBe(0);
  });

  it('descarta na hora as permissões mantidas quando outra pessoa passa a ser a autenticada', async () => {
    await carregar([MOTIVOS]);
    const pronta = renovar();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await pronta;

    sessao.set('betina:0');
    const outra = service.garantir();

    expect(service.estado()).toBe('carregando');
    expect(service.codigos().size).toBe(0);
    http.expectOne(URL).error(new ProgressEvent('error'));
    await outra;
    expect(service.estado()).toBe('indisponivel');
    expect(service.codigos().size).toBe(0);
  });

  it('fica sem permissões quando a primeira carga da pessoa falha por rede', async () => {
    const pronta = service.garantir();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await pronta;

    expect(service.estado()).toBe('indisponivel');
    expect(service.codigos().size).toBe(0);
  });

  it('não leva as permissões de uma pessoa para outra quando a recarga falha por rede', async () => {
    await carregar([MOTIVOS]);

    sessao.set('betina:0');
    const pronta = service.garantir();
    http.expectOne(URL).error(new ProgressEvent('error'));
    await pronta;

    expect(service.estado()).toBe('indisponivel');
    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(false);
  });

  it('ignora a resposta de uma sessão que já foi substituída', async () => {
    const antiga = service.garantir();
    const requisicaoAntiga = http.expectOne(URL);

    sessao.set('caroline:0');
    const atual = service.garantir();
    const requisicaoAtual = http.expectOne(URL);

    requisicaoAtual.flush([CAMPI]);
    await atual;
    requisicaoAntiga.flush([MOTIVOS]);
    await antiga;

    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });

  it('descarta a resposta antiga entregue depois da troca de sessão e antes de qualquer sincronização', async () => {
    const antiga = service.garantir();
    const requisicaoAntiga = http.expectOne(URL);

    sessao.set('caroline:0');
    requisicaoAntiga.flush([MOTIVOS]);
    await Promise.resolve();

    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(false);

    http.expectOne(URL).flush([CAMPI]);
    await antiga;
    await service.garantir();
    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });

  it('garantir aguarda a carga da sessão vigente quando uma renovação ocorre durante a consulta', async () => {
    const pronta = service.garantir();
    const primeira = http.expectOne(URL);

    sessao.set('leandro:1');
    primeira.flush([MOTIVOS]);
    await new Promise((resolver) => setTimeout(resolver));
    http.expectOne(URL).flush([MOTIVOS, CAMPI]);
    await pronta;

    expect(service.estado()).toBe('carregada');
    expect(permissoesVigentes()).toEqual([MOTIVOS.codigo, CAMPI.codigo]);
  });

  it('recarrega sozinho quando a sessão muda, sem depender de quem pergunta', async () => {
    TestBed.tick();
    http.expectOne(URL).flush([CAMPI]);
    await service.garantir();

    sessao.set('betina:0');
    TestBed.tick();
    http.expectOne(URL).flush([MOTIVOS]);
    await service.garantir();

    expect(service.tem('selecao:motivos-de-decisao:manter')).toBe(true);
  });
  it('reconsulta após aceite e ignora resposta anterior atrasada', async () => {
    TestBed.tick();
    const antiga = http.expectOne(URL);
    aceitesRegistrados.set(1);
    TestBed.tick();
    http.expectOne(URL).flush([CAMPI]);
    await service.garantir();
    antiga.flush([MOTIVOS]);
    await Promise.resolve();
    expect(permissoesVigentes()).toEqual([CAMPI.codigo]);
  });
});
