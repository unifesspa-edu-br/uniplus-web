import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { AppConfigService } from '@uniplus/shared-data/config';
import { CONFIGURACAO_BASE_PATH, type ModeloPublicoDto } from '@uniplus/shared-data/configuracao';
import { ModeloAtivoComponent } from './modelo-ativo.component';

const URL = 'https://api.exemplo/api/configuracao/modelos-documento';
const MODELO: ModeloPublicoDto = {
  nome: 'Declaração de residência',
  descricao: null,
  tipoDeDocumento: 'Residência',
  codigoDoTipoDeDocumento: 'RESIDENCIA',
  arquivos: [
    { formato: 'PDF', tamanhoEmBytes: 1024, endereco: '/a.pdf' },
    { formato: 'DOCX', tamanhoEmBytes: 2048, endereco: '/a.docx' },
  ],
};

async function abrir(codigo?: string): Promise<ComponentFixture<ModeloAtivoComponent>> {
  const fixture = TestBed.createComponent(ModeloAtivoComponent);
  fixture.componentRef.setInput('codigoDoTipo', codigo);
  fixture.componentRef.setInput('nomeDaExigencia', 'Residência (1º de 2)');
  fixture.detectChanges();
  await Promise.resolve();
  return fixture;
}

async function atualizar(fixture: ComponentFixture<ModeloAtivoComponent>): Promise<HTMLElement> {
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function tentarNovamente(tela: HTMLElement): void {
  const botao = Array.from(tela.querySelectorAll('button')).find((b) =>
    b.textContent?.includes('Tentar novamente'),
  );
  expect(botao).toBeTruthy();
  botao?.click();
}

describe('ModeloAtivoComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ModeloAtivoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: 'https://api.exemplo' },
        {
          provide: AppConfigService,
          useValue: { config: signal({ portalWebUrl: 'https://portal.exemplo/' }) },
        },
      ],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('identifica a região pelo nome da exigência', async () => {
    const fixture = await abrir();
    const tela = await atualizar(fixture);
    expect(tela.querySelector('section')?.getAttribute('aria-label')).toBe(
      'Modelo do documento: Residência (1º de 2)',
    );
  });

  it('mostra o modelo do código, formatos e link público', async () => {
    const fixture = await abrir('RESIDENCIA');
    expect(fixture.nativeElement.textContent).toContain('Consultando o modelo ativo');
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush([{ ...MODELO, codigoDoTipoDeDocumento: 'OUTRO', nome: 'Outro' }, MODELO]);
    const tela = await atualizar(fixture);
    expect(tela.textContent).toContain('Declaração de residência');
    expect(tela.textContent).not.toContain('Outro');
    expect(tela.textContent).toContain('PDF, DOCX');
    expect(tela.textContent).toContain('publicação ou da retificação');
    const link = tela.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://portal.exemplo/modelos-de-documentos');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
    expect(link?.textContent).toContain('(abre em nova aba)');
  });

  it('informa quando o tipo não tem modelo ativo', async () => {
    const fixture = await abrir('RESIDENCIA');
    TestBed.inject(HttpTestingController).expectOne(URL).flush([]);
    expect((await atualizar(fixture)).textContent).toContain('Não há modelo ativo');
  });

  it('não consulta nem afirma ausência quando o código está ausente', async () => {
    const fixture = await abrir();
    TestBed.inject(HttpTestingController).expectNone(URL);
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain(
      'O modelo ativo não pode ser consultado porque o tipo de documento desta exigência não foi identificado.',
    );
    expect(texto).not.toContain('Não há modelo ativo');
  });

  it('informa falha sem afirmar ausência', async () => {
    const fixture = await abrir('RESIDENCIA');
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(null, { status: 503, statusText: 'Indisponível' });
    const tela = await atualizar(fixture);
    expect(tela.textContent).toContain('Não foi possível consultar o modelo ativo');
    expect(tela.textContent).not.toContain('Não há modelo ativo');
    tentarNovamente(tela);
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.inject(HttpTestingController).expectOne(URL).flush([MODELO]);
    expect((await atualizar(fixture)).textContent).toContain('Declaração de residência');
  });

  it('mostra a mensagem da recusa da API', async () => {
    const fixture = await abrir('RESIDENCIA');
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(
        { status: 403, code: 'acesso_negado', title: 'Consulta de modelos não permitida.' },
        {
          status: 403,
          statusText: 'Forbidden',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    expect((await atualizar(fixture)).textContent).toContain('Consulta de modelos não permitida.');
  });

  it('mostra a mensagem de falta de resposta em falha de conexão', async () => {
    const fixture = await abrir('RESIDENCIA');
    TestBed.inject(HttpTestingController).expectOne(URL).error(new ProgressEvent('error'));
    expect((await atualizar(fixture)).textContent).toContain(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });
});
