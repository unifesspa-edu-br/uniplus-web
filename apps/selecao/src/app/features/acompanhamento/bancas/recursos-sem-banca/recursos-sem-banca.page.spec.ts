import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AceitesPendentes,
  AuthService,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  TipoMotivoDeDecisaoCodigo,
  type RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno, mockProblemDetails } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { criarUsuarioStub } from '../../../inscricoes/inscricoes-do-processo.testing';
import { analisesDoProcesso, rotaDasAnalises } from '../bancas.testing';
import { RecursosSemBancaPage } from './recursos-sem-banca.page';

const ROTA = '/api/selecao/processos-seletivos/p/fases/f/recursos-sem-banca';
const DESCRICAO = 'inscrição 2027000001, chamada 1, Heteroidentificação — Resultado';
const BOTAO = `button[aria-label="Encaminhar o recurso: ${DESCRICAO}"]`;

const RECURSO: RecursoSemBancaDto = {
  processoId: 'p',
  julgamentoId: 'r1',
  numeroInscricao: '2027000001',
  recebidoEm: '2027-01-01T00:00:00Z',
  acoes: ['ENCAMINHAR'],
  bancas: [],
  nome: 'Pessoa Candidata 1',
  chamada: { id: 'c1', numero: 1 },
  contestado: {
    etapa: { id: 'e1', nome: 'Heteroidentificação' },
    tipoDeDecisao: { codigo: TipoMotivoDeDecisaoCodigo.HETEROIDENTIFICACAO, rotulo: 'Resultado' },
  },
};

describe('RecursosSemBancaPage', () => {
  let fixture: ComponentFixture<RecursosSemBancaPage>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
        { provide: AuthService, useValue: {} },
        { provide: AceitesPendentes, useValue: { solicitar: () => undefined } },
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: criarUsuarioStub() },
        { provide: PermissoesService, useValue: { temAlguma: () => true } },
      ],
    });
  });

  afterEach(() => {
    document.body.replaceChildren();
    http.verify();
  });

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const texto = (): string => host().textContent?.replace(/\s+/g, ' ') ?? '';
  const lista = () => http.expectOne((pedido) => pedido.url === ROTA);
  const encaminhamento = () =>
    http.expectOne('/api/selecao/processos-seletivos/p/julgamentos-de-recurso/r1/encaminhamentos');
  const botao = (seletor = BOTAO) => host().querySelector(seletor) as HTMLButtonElement;
  const botaoComTexto = (rotulo: string): HTMLButtonElement => {
    const encontrado = Array.from(host().querySelectorAll('button')).find(
      (item) => item.textContent?.trim() === rotulo,
    );
    if (!encontrado) throw new Error(`Botão não encontrado: ${rotulo}`);
    return encontrado;
  };

  async function propagar(): Promise<void> {
    await esperarUmTurno();
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }

  async function responderLista(recursos: readonly RecursoSemBancaDto[]): Promise<void> {
    lista().flush(recursos, {
      headers: new HttpHeaders({ 'X-Total-Count': String(recursos.length) }),
    });
    await propagar();
  }

  async function abrir(): Promise<void> {
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecursosSemBancaPage);
    document.body.appendChild(host());
    fixture.componentRef.setInput('id', 'p');
    await propagar();
    const analises = http.match(rotaDasAnalises('p'));
    if (analises.length) {
      const resposta = analisesDoProcesso();
      analises[0].flush({
        analises: resposta.analises.map((item) => ({ ...item, fase: { ...item.fase, id: 'f' } })),
      });
      await propagar();
    }
  }

  async function abrirComRecurso(): Promise<void> {
    await abrir();
    await responderLista([RECURSO]);
  }

  async function encaminhar(): Promise<void> {
    botao().click();
    await propagar();
  }

  async function recusar(
    pedido: TestRequest,
    status: number,
    code: string,
    detail = 'Mensagem da API',
  ): Promise<void> {
    pedido.flush(mockProblemDetails({ title: detail, detail, status, code }), {
      status,
      statusText: 'Erro',
      headers: { 'content-type': 'application/problem+json' },
    });
    await propagar();
  }

  it('mostra quantos aguardam e, de cada um, inscrição, nome, chamada e o contestado', async () => {
    await abrirComRecurso();

    expect(texto()).toContain('1 recurso aguarda banca.');
    expect(texto()).toContain('2027000001');
    expect(texto()).toContain('Pessoa Candidata 1');
    expect(texto()).toContain('Heteroidentificação — Resultado');
  });

  it('informa a falta de permissão para consultar as análises sem consultar os recursos', async () => {
    TestBed.overrideProvider(PermissoesService, { useValue: { temAlguma: () => false } });
    await abrir();

    expect(texto()).toContain('Você não tem permissão para consultar as análises');
    http.expectNone((pedido) => pedido.url === ROTA);
    expect(host().querySelector('table')).toBeNull();
  });

  it('sem nenhum, diz isso em texto', async () => {
    await abrir();
    await responderLista([]);

    expect(texto()).toContain('Nenhum recurso aguarda banca.');
    expect(host().querySelector('table')).toBeNull();
  });

  it('informa que o total zero é parcial enquanto há fase sem consulta concluída', async () => {
    await abrir();
    const mensagem = texto();
    await responderLista([]);
    expect(mensagem).toContain(
      'Nenhum recurso aguarda banca nas fases já consultadas. Total parcial.',
    );
    expect(mensagem).not.toContain('Nenhum recurso aguarda banca. Total parcial.');
  });

  it('encaminha sem corpo, confirma, relê a lista e leva o foco ao aviso', async () => {
    await abrirComRecurso();
    botao().focus();

    await encaminhar();
    botao().click();
    const pedido = encaminhamento();
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    await responderLista([]);

    expect(texto()).toContain(`Recurso encaminhado a uma banca: ${DESCRICAO}.`);
    expect(texto()).toContain('Nenhum recurso aguarda banca.');
    expect(document.activeElement?.textContent).toContain('Recurso encaminhado');
  });

  it('sem banca apta: mostra a mensagem da API, relê e mantém a linha devolvida', async () => {
    await abrirComRecurso();
    await encaminhar();

    await recusar(
      encaminhamento(),
      422,
      'uniplus.selecao.recurso.sem_banca_apta',
      'Nenhuma banca pode julgar.',
    );
    await responderLista([RECURSO]);

    expect(texto()).toContain('Nenhuma banca pode julgar.');
    expect(texto()).toContain('O recurso continua recebido.');
    expect(botao()).not.toBeNull();
  });

  it.each([
    [409, 'uniplus.selecao.recurso.ja_encaminhado'],
    [404, 'uniplus.recurso.nao_encontrado'],
  ])('a linha pode ter saído (%i): explica e relê', async (status, code) => {
    await abrirComRecurso();
    await encaminhar();

    await recusar(encaminhamento(), status, code, 'O recurso já saiu da lista.');
    await responderLista([]);

    expect(texto()).toContain('O recurso já saiu da lista.');
  });

  it.each(['banca_nao_apta', 'ja_encaminhado', 'incerta', 'incerta-403', 'incerta-ja'])(
    'indicação atualiza a lista (%s)',
    async (caso) => {
      const banca = { bancaId: 'b', numero: 1, nome: 'Banca', podeReceber: true };
      const recurso = { ...RECURSO, acoes: ['INDICAR_BANCA'], bancas: [banca] };
      await abrir();
      await responderLista([recurso]);
      botao(`button[aria-label="Indicar banca para o recurso: ${DESCRICAO}"]`).click();
      await propagar();
      http
        .expectOne('/api/selecao/processos-seletivos/p/fases/f/analises-com-bancas')
        .flush({ analises: [] });
      await propagar();
      host().querySelector<HTMLInputElement>('input[type=radio]')?.click();
      await propagar();
      botaoComTexto('Continuar').click();
      await propagar();
      botaoComTexto('Confirmar indicação').click();
      await propagar();
      const pedido = http.expectOne(
        '/api/selecao/processos-seletivos/p/julgamentos-de-recurso/r1/indicacoes-de-banca',
      );
      if (caso.startsWith('incerta')) {
        pedido.error(new ProgressEvent('error'));
        await propagar();
        if (caso !== 'incerta') {
          await responderLista([recurso]);
          botaoComTexto('Repetir envio').click();
          await propagar();
          const repetido = http.expectOne(
            '/api/selecao/processos-seletivos/p/julgamentos-de-recurso/r1/indicacoes-de-banca',
          );
          await recusar(
            repetido,
            caso === 'incerta-403' ? 403 : 409,
            caso === 'incerta-403'
              ? 'uniplus.auth.sem_permissao'
              : 'uniplus.selecao.recurso.ja_encaminhado',
            'Recusa da repetição.',
          );
        }
      } else {
        await recusar(
          pedido,
          422,
          `uniplus.selecao.recurso.${caso}`,
          'A banca indicada não pode julgar este recurso.',
        );
      }
      await responderLista([{ ...recurso, bancas: [{ ...banca, podeReceber: false }] }]);
      expect(texto()).toContain('Nenhuma banca pode receber este recurso agora.');
      expect(texto().includes('Nada foi gravado.')).toBe(!caso.startsWith('incerta'));
      expect(texto().includes('Outra operação já encaminhou este recurso.')).toBe(
        caso === 'ja_encaminhado' || caso === 'incerta-ja',
      );
      if (caso === 'incerta-403' || caso === 'incerta-ja') {
        expect(texto()).toContain('Recusa da repetição.');
      }
      if (caso === 'ja_encaminhado') {
        expect(texto()).toContain('Nada foi gravado. Outra operação já encaminhou este recurso.');
      }
    },
  );

  it('sem resposta, só se repete o mesmo envio, com a mesma chave', async () => {
    await abrirComRecurso();
    await encaminhar();
    const primeiro = encaminhamento();
    primeiro.error(new ProgressEvent('error'));
    await propagar();
    await responderLista([RECURSO]);

    expect(botao().getAttribute('aria-disabled')).toBe('true');
    const botoes = Array.from(host().querySelectorAll('button'));
    const repetir = botoes.find((item) => item.textContent?.trim() === 'Repetir envio');
    expect(repetir).toBeDefined();
    expect(repetir?.getAttribute('aria-disabled')).not.toBe('true');
    repetir?.click();
    await propagar();

    const repetido = encaminhamento();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await propagar();
    await responderLista([]);
  });

  it.each([
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo', 'Acesso negado'],
    [403, 'uniplus.auth.sem_permissao', 'Acesso negado'],
    [404, 'uniplus.recurso.nao_encontrado', 'Acesso negado'],
  ])('a consulta recusada (%i) não mostra lista', async (status, code, esperado) => {
    await abrir();

    await recusar(lista(), status, code);

    expect(texto()).toContain(esperado);
    expect(host().querySelector('table')).toBeNull();
  });
});
