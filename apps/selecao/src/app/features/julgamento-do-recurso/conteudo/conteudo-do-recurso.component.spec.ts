import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  SELECAO_BASE_PATH,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoDoResultadoContestadoCodigo,
  type ConteudoDoRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { ConteudoDoRecursoComponent } from './conteudo-do-recurso.component';

const URL =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/julgamentos-de-recurso/julgamento/conteudo';
const CONTEUDO = {
  pessoa: {
    nome: 'Pessoa de exibição',
    cpf: '***.456.789-**',
  },
  recursos: [
    {
      versao: 2,
      apresentadaEm: '2026-12-02T12:00:00Z',
      secoes: [
        {
          codigo: 'texto',
          titulo: 'Razões',
          itens: [
            {
              rotulo: 'Justificativa',
              descricao: '',
              tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
              componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
              valor: 'Primeiro parágrafo.\n\nSegundo parágrafo.',
            },
          ],
          grupos: [],
        },
      ],
      documentos: [
        {
          arquivoId: 'arquivo',
          exigenciaId: 'exigencia',
          nome: 'Declaração',
          rotulo: 'Arquivo 1',
          pessoa: {
            nome: 'Pessoa de exibição',
          },
          situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
          podeAbrir: true,
        },
      ],
    },
  ],
  resultadoContestado: {
    situacao: { codigo: SituacaoDoResultadoContestadoCodigo.PARECER, rotulo: 'Parecer' },
    itensDoEdital: [],
    documentos: [],
  },
} satisfies ConteudoDoRecursoParaABancaDto;

function itemDoRecurso(rotulo: string, ordem?: number) {
  return {
    rotulo,
    descricao: '',
    tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
    componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
    valor: rotulo,
    ...(ordem === undefined ? {} : { ordem }),
  };
}

function sequenciaDaSecao(tela: HTMLElement, inicio: string): (string | undefined)[] {
  const elementos = [...tela.querySelectorAll('dt, h4, h5')];
  const comeco = elementos.findIndex(
    (elemento) => elemento.tagName === 'H4' && elemento.textContent?.trim() === inicio,
  );
  const fim = elementos.findIndex(
    (elemento) => elemento.tagName === 'H4' && elemento.textContent?.trim() === 'Documentos',
  );
  return elementos.slice(comeco, fim).map((elemento) => elemento.textContent?.trim());
}

describe('ConteudoDoRecursoComponent', () => {
  let fixture: ComponentFixture<ConteudoDoRecursoComponent>;
  let http: HttpTestingController;
  const host = () => fixture.nativeElement as HTMLElement;
  const texto = () => host().textContent ?? '';
  async function propagar() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConteudoDoRecursoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ConteudoDoRecursoComponent);
    fixture.componentRef.setInput('id', 'processo');
    fixture.componentRef.setInput('faseId', 'fase');
    fixture.componentRef.setInput('bancaId', 'banca');
    fixture.componentRef.setInput('julgamentoId', 'julgamento');
  });
  afterEach(() => http.verify());

  it('mostra pessoa, texto e documentos sem expor os demais dados', async () => {
    await propagar();
    http.expectOne(URL).flush(CONTEUDO);
    await propagar();
    expect(texto()).toContain('Pessoa de exibição');
    expect(texto()).toContain('***.456.789-**');
    expect(texto()).toContain('Parecer');
    expect(texto()).toContain('versão 2');
    expect(texto()).toContain('02/12/2026');
    expect(texto()).toContain('Declaração');
    expect(texto()).toContain('Arquivo 1');
    expect(texto()).toContain('Verificado');
    expect(host().querySelector('.resposta')?.textContent).toContain(
      'Primeiro parágrafo.\n\nSegundo parágrafo.',
    );
    expect(host().querySelector('button')).not.toBeNull();
  });

  it('mostra pergunta, grupo e pergunta na ordem configurada, com o grupo nomeado', async () => {
    const secao = {
      codigo: 'respostas',
      titulo: 'Respostas',
      itens: [itemDoRecurso('Pergunta 0', 0), itemDoRecurso('Pergunta 2', 2)],
      grupos: [
        {
          codigo: 'FAMILIA',
          rotulo: 'Composição familiar',
          ordem: 1,
          ocorrencias: [{ id: 'o1', titulo: 'Pessoa 1', itens: [itemDoRecurso('Renda')] }],
        },
      ],
    };
    await propagar();
    http
      .expectOne(URL)
      .flush({ ...CONTEUDO, recursos: [{ ...CONTEUDO.recursos[0], secoes: [secao] }] });
    await propagar();

    expect(sequenciaDaSecao(host(), 'Respostas')).toEqual([
      'Respostas',
      'Pergunta 0',
      'Composição familiar',
      'Pessoa 1',
      'Renda',
      'Pergunta 2',
    ]);
    const grupo = host().querySelector('[role="group"]');
    expect(grupo?.getAttribute('aria-label')).toBe('Composição familiar');
    expect(grupo?.querySelector('h4')?.textContent?.trim()).toBe('Composição familiar');
  });

  it('mantém a seção só com perguntas igual a hoje', async () => {
    await propagar();
    http.expectOne(URL).flush(CONTEUDO);
    await propagar();

    expect(sequenciaDaSecao(host(), 'Razões')).toEqual(['Razões', 'Justificativa']);
    expect(host().querySelector('[role="group"]')).toBeNull();
    const lista = host().querySelector('section > h4 + dl');
    expect([...(lista?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent?.trim())).toEqual([
      'Justificativa',
    ]);
  });

  it('informa quando não há documentos', async () => {
    await propagar();
    http
      .expectOne(URL)
      .flush({ ...CONTEUDO, recursos: [{ ...CONTEUDO.recursos[0], documentos: [] }] });
    await propagar();
    expect(texto()).toContain('Nenhum documento enviado.');
  });

  it('mostra o resultado e os dados do curso recebidos no conteúdo', async () => {
    await propagar();
    http.expectOne(URL).flush({
      ...CONTEUDO,
      resultadoContestado: {
        situacao: { codigo: 'SEM_PARECER', rotulo: 'Sem parecer' },
        justificativa: 'Primeiro\n\nSegundo',
        itensDoEdital: ['1.2'],
        documentos: [
          {
            exigencia: { id: 'x', nome: 'Certidão' },
            pessoa: {
              ocorrenciaId: 'pessoa',
              grupoCodigo: 'familia',
              rotulo: 'Integrante 1',
              nome: 'Pessoa fictícia',
            },
            arquivos: [
              {
                arquivoId: 'arquivo',
                rotulo: 'certidao.pdf',
                formato: { codigo: 'PDF', rotulo: 'PDF' },
                tamanhoBytes: 200,
              },
            ],
          },
        ],
        cursos: [
          {
            ofertaCursoOrigemId: 'curso',
            opcao: 1,
            nome: 'Curso fictício',
            eliminada: false,
            posicao: null,
            notaFinal: 700,
            notaSemAcrescimo: null,
            acrescimoAplicado: false,
            empateSemCriterio: null,
            causas: [],
          },
        ],
      },
    });
    await propagar();
    expect(texto()).toContain('Sem parecer');
    expect(texto()).toContain('Certidão');
    expect(texto()).toContain('certidao.pdf');
    expect(texto()).toContain('Curso fictício');
    expect(texto()).toContain('700');
    expect(texto().indexOf('Resultado contestado')).toBeLessThan(texto().indexOf('versão 2'));
    expect(host().querySelector('.texto')?.textContent).toBe('Primeiro\n\nSegundo');
  });

  it.each([403, 404])('não mostra dados nem nova tentativa na resposta %s', async (status) => {
    await propagar();
    http
      .expectOne(URL)
      .flush(
        { code: 'uniplus.selecao.recurso.julgamento_nao_encontrado', status, title: 'Falha' },
        { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await propagar();
    expect(texto()).not.toContain('Pessoa de exibição');
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(host().querySelector('button')).toBeNull();
  });

  it.each([409, 422, 503])('mostra a falha %s e permite consultar novamente', async (status) => {
    await propagar();
    http.expectOne(URL).flush(
      {
        code: 'uniplus.selecao.recurso.prazo_em_curso',
        status,
        title: 'Falha',
        detail: 'Mensagem da API',
      },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    expect(texto()).toContain(status === 503 ? 'Falha' : 'Mensagem da API');
    if (status === 503) expect(texto()).not.toContain('Mensagem da API');
    expect(host().querySelector('button')?.textContent).toContain(
      status === 503 ? 'Tentar novamente' : 'Atualizar',
    );
    host().querySelector('button')?.click();
    await propagar();
    http.expectOne(URL).flush(CONTEUDO);
    await propagar();
    expect(texto()).toContain('Pessoa de exibição');
  });
});
