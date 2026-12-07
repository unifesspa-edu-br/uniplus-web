import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { tokenInterceptor } from '@uniplus/shared-auth/interceptors';
import { AUTH_ALLOWED_URLS, RenovacaoDoAcesso } from '@uniplus/shared-auth/bootstrap';
import { ProblemI18nService, apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH, type ModeloPublicoDto } from '@uniplus/shared-data/configuracao';
import { ModelosDeDocumentosPage } from './modelos-de-documentos.page';

const modelos: readonly ModeloPublicoDto[] = [
  {
    nome: 'Declaração',
    descricao: 'Para preencher.',
    tipoDeDocumento: 'Renda',
    codigoDoTipoDeDocumento: 'RENDA',
    arquivos: [
      { formato: 'PDF', tamanhoEmBytes: 122880, endereco: 'https://acervo.exemplo/a.pdf' },
      { formato: 'DOCX', tamanhoEmBytes: 46080, endereco: 'https://acervo.exemplo/a.docx' },
    ],
  },
  {
    nome: 'Termo',
    descricao: 'Para assinar.',
    tipoDeDocumento: 'Termo',
    codigoDoTipoDeDocumento: 'TERMO',
    arquivos: [{ formato: 'PDF', tamanhoEmBytes: 1024, endereco: 'https://acervo.exemplo/b.pdf' }],
  },
];

const url = 'https://api.exemplo/api/configuracao/modelos-documento';
type Fixture = ComponentFixture<ModelosDeDocumentosPage>;

function montar(): void {
  TestBed.configureTestingModule({
    imports: [ModelosDeDocumentosPage],
    providers: [
      provideHttpClient(withInterceptors([tokenInterceptor, apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: CONFIGURACAO_BASE_PATH, useValue: 'https://api.exemplo' },
      { provide: AUTH_ALLOWED_URLS, useValue: ['https://api.exemplo'] },
      { provide: RenovacaoDoAcesso, useValue: { acessoParaOPedido: async () => undefined } },
    ],
  });
}

async function abrir(): Promise<Fixture> {
  const fixture = TestBed.createComponent(ModelosDeDocumentosPage);
  fixture.detectChanges();
  await Promise.resolve();
  return fixture;
}

async function atualizar(fixture: Fixture): Promise<HTMLElement> {
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

async function comResposta(resposta: readonly ModeloPublicoDto[]): Promise<HTMLElement> {
  const fixture = await abrir();
  TestBed.inject(HttpTestingController).expectOne(url).flush(resposta);
  return atualizar(fixture);
}

async function comFalha(): Promise<HTMLElement> {
  const fixture = await abrir();
  TestBed.inject(HttpTestingController)
    .expectOne(url)
    .flush({ title: 'detalhe técnico' }, { status: 503, statusText: 'Service Unavailable' });
  return atualizar(fixture);
}

async function prepararNovaTentativa(): Promise<Fixture> {
  const fixture = await abrir();
  TestBed.inject(HttpTestingController).expectOne(url).flush(null, {
    status: 503,
    statusText: 'Service Unavailable',
  });
  return fixture;
}

describe('ModelosDeDocumentosPage', () => {
  beforeEach(montar);
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('mostra nome, descrição e tipo de cada modelo', async () => {
    const tela = await comResposta(modelos);
    for (const modelo of modelos) {
      expect(tela.textContent).toContain(modelo.nome);
      expect(tela.textContent).toContain(modelo.descricao);
      expect(tela.textContent).toContain(modelo.tipoDeDocumento);
    }
  });

  it('não mostra parágrafo de descrição quando ela é nula ou vazia', async () => {
    const tela = await comResposta([
      { ...modelos[0], descricao: null },
      { ...modelos[1], descricao: '' },
    ]);
    const itens = tela.querySelectorAll(':scope > ul > li');
    expect(itens).toHaveLength(2);
    expect([...itens].map((item) => item.querySelectorAll(':scope > p').length)).toEqual([1, 1]);
  });

  it('mostra modelos de tipos diferentes com o mesmo nome', async () => {
    const tela = await comResposta([modelos[0], { ...modelos[1], nome: modelos[0].nome }]);
    expect([...tela.querySelectorAll('h2')].map((titulo) => titulo.textContent?.trim())).toEqual([
      'Declaração',
      'Declaração',
    ]);
    expect(tela.textContent).toContain('Tipo de documento: Renda');
    expect(tela.textContent).toContain('Tipo de documento: Termo');
  });

  it('mostra um link por arquivo na ordem recebida, com formato e tamanho', async () => {
    const tela = await comResposta(modelos);
    expect([...tela.querySelectorAll('a')].map((link) => link.textContent?.trim())).toEqual([
      'Baixar Declaração (PDF, 120 KB)',
      'Baixar Declaração (DOCX, 45 KB)',
      'Baixar Termo (PDF, 1 KB)',
    ]);
  });

  it('aponta cada link para o endereço do respectivo formato', async () => {
    const tela = await comResposta(modelos);
    expect(
      [...tela.querySelectorAll('a')].every(
        (link) => !link.hasAttribute('target') && !link.hasAttribute('download'),
      ),
    ).toBe(true);
    expect([...tela.querySelectorAll('a')].map((link) => link.href)).toEqual(
      modelos.flatMap((modelo) => modelo.arquivos.map((arquivo) => arquivo.endereco)),
    );
  });

  it('mostra somente o link do formato disponível', async () => {
    const tela = await comResposta([modelos[1]]);
    expect(tela.querySelectorAll('a')).toHaveLength(1);
    expect(tela.querySelector('a')?.textContent).toContain('Termo (PDF, 1 KB)');
  });

  it('mostra mensagem de vazio e nenhum modelo quando a lista está vazia', async () => {
    const tela = await comResposta([]);
    expect(tela.textContent).toContain('Ainda não há modelos de documentos disponíveis');
    expect(tela.querySelectorAll('li')).toHaveLength(0);
  });

  it('mostra a mensagem da recusa da API', async () => {
    const fixture = await abrir();
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush(
        { title: 'Consulta indisponível para este pedido', status: 403, code: 'acesso_negado' },
        {
          status: 403,
          statusText: 'Forbidden',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    expect((await atualizar(fixture)).textContent).toContain(
      'Consulta indisponível para este pedido',
    );
  });

  it('mostra a mensagem de falta de resposta em falha de conexão', async () => {
    const fixture = await abrir();
    TestBed.inject(HttpTestingController).expectOne(url).error(new ProgressEvent('error'));
    expect((await atualizar(fixture)).textContent).toContain(
      new ProblemI18nService().semResposta().title,
    );
  });

  it('orienta a tentar novamente em caso de falha', async () => {
    const tela = await comFalha();
    expect(tela.textContent).toContain(new ProblemI18nService().semResposta().title);
  });

  it('não mostra detalhes técnicos da falha', async () => {
    const tela = await comFalha();
    expect(tela.textContent).not.toContain('detalhe técnico');
  });

  it('refaz a leitura ao tentar novamente', async () => {
    const fixture = await prepararNovaTentativa();
    const tela = await atualizar(fixture);
    const botao = tela.querySelector('button');
    botao?.focus();
    botao?.click();
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.inject(HttpTestingController).expectOne(url).flush([]);
    expect((await atualizar(fixture)).textContent).toContain('Ainda não há modelos');
  });

  it('carrega sem autorização quando não há acesso disponível', async () => {
    const fixture = await abrir();
    const pedido = TestBed.inject(HttpTestingController).expectOne(url);
    expect(pedido.request.headers.has('Authorization')).toBe(false);
    pedido.flush(modelos);
    expect((await atualizar(fixture)).textContent).toContain('Declaração');
  });
});
