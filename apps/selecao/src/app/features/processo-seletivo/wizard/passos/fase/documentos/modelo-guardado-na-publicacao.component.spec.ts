import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { ModeloGuardadoNaPublicacaoComponent } from './modelo-guardado-na-publicacao.component';
import { ModelosGuardadosNaPublicacao } from './modelos-guardados-na-publicacao.service';

const URL = 'https://api.exemplo/api/selecao/certames/123';
const MODELO = {
  nome: 'Declaração',
  arquivos: [
    { formato: { codigo: 'PDF', rotulo: 'PDF' }, tamanhoBytes: 1024, urlDownload: '/modelo.pdf' },
    {
      formato: { codigo: 'DOCX', rotulo: 'DOCX' },
      tamanhoBytes: 2048,
      urlDownload: '/modelo.docx',
    },
  ],
};
const foraDeRascunho = signal(true);
const processo = {
  processoForaDeRascunho: foraDeRascunho,
  remoteSnapshot: signal({ id: '123', situacao: { codigo: 'PUBLICADO' } }),
};

@Component({
  imports: [ModeloGuardadoNaPublicacaoComponent],
  providers: [ModelosGuardadosNaPublicacao],
  template: `<sel-modelo-guardado-na-publicacao nomeGravado="Nome gravado" />
    <sel-modelo-guardado-na-publicacao nomeGravado="Outro" />`,
})
class TelaDeTeste {}

async function abrir(): Promise<ComponentFixture<TelaDeTeste>> {
  const fixture = TestBed.createComponent(TelaDeTeste);
  fixture.detectChanges();
  await Promise.resolve();
  return fixture;
}

async function atualizar(fixture: ComponentFixture<TelaDeTeste>): Promise<HTMLElement> {
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function responder(modelos: readonly unknown[]): void {
  TestBed.inject(HttpTestingController).expectOne(URL).flush({ documentosExigidos: modelos });
}

function exigencia(modelo: unknown, rotulo = 'Nome gravado') {
  return { rotulo, modelo };
}

function responderRecusa(): void {
  TestBed.inject(HttpTestingController)
    .expectOne(URL)
    .flush(
      { title: 'Consulta recusada', status: 403, code: 'acesso_negado' },
      {
        status: 403,
        statusText: 'Forbidden',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
}

describe('Modelo guardado na publicação', () => {
  beforeEach(() => {
    foraDeRascunho.set(true);
    processo.remoteSnapshot.set({ id: '123', situacao: { codigo: 'PUBLICADO' } });
    TestBed.configureTestingModule({
      imports: [TelaDeTeste],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'https://api.exemplo' },
        { provide: ProcessoSeletivoStore, useValue: processo },
      ],
    });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('aguarda a leitura e compartilha uma requisição entre duas linhas', async () => {
    const fixture = await abrir();
    expect(fixture.nativeElement.textContent).toContain(
      'Consultando o modelo guardado na publicação',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Sem modelo');
    responder([exigencia(null), exigencia(null, 'Outro')]);
    expect((await atualizar(fixture)).textContent).toContain('Sem modelo');
  });

  it('mostra nome, arquivos, formatos, tamanhos e texto para leitor de tela', async () => {
    const fixture = await abrir();
    responder([exigencia(MODELO)]);
    const tela = await atualizar(fixture);
    const links = tela.querySelectorAll('a');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toBe('/modelo.pdf');
    expect(links[0].textContent).toContain('PDF');
    expect(links[0].textContent).toContain('1 KB');
    expect(links[0].querySelector('.sr-only')?.textContent).toContain('Nome gravado: Declaração');
  });

  it('não identifica quando não há correspondência', async () => {
    const fixture = await abrir();
    responder([]);
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain(
      'Não foi possível identificar o modelo guardado deste documento na publicação.',
    );
    expect(texto).not.toContain('Sem modelo');
  });

  it('aceita homônimas iguais e usa o nome gravado mesmo após renomear o cadastro', async () => {
    const fixture = await abrir();
    responder([
      exigencia(MODELO),
      exigencia({ ...MODELO, arquivos: [...MODELO.arquivos].reverse() }),
      exigencia(null, 'Nome atual'),
    ]);
    expect((await atualizar(fixture)).querySelectorAll('a')).toHaveLength(2);
  });

  it('não identifica homônimas com endereços diferentes', async () => {
    const fixture = await abrir();
    responder([exigencia(MODELO), exigencia({ ...MODELO, arquivos: [] })]);
    expect((await atualizar(fixture)).textContent).toContain('Não foi possível identificar');
  });

  it('não escolhe entre homônimas divergentes', async () => {
    const fixture = await abrir();
    responder([exigencia(MODELO), exigencia({ ...MODELO, nome: 'Outro modelo' })]);
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain('Não foi possível identificar');
    expect(texto).not.toContain('Sem modelo');
  });

  it('informa falha e permite tentar novamente', async () => {
    const fixture = await abrir();
    responderRecusa();
    const tela = await atualizar(fixture);
    expect(tela.textContent).toContain(
      'Não foi possível consultar o modelo guardado na publicação',
    );
    expect(tela.textContent).toContain('Consulta recusada');
    expect(tela.textContent).not.toContain('Sem modelo');
    tela.querySelector('button')?.click();
    fixture.detectChanges();
    await Promise.resolve();
    responder([exigencia(null)]);
    expect((await atualizar(fixture)).textContent).toContain('Sem modelo');
  });

  it.each([404, 406, 422, 500])('mostra falha para resposta %i', async (status) => {
    const fixture = await abrir();
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(null, { status, statusText: 'Erro' });
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain('Não foi possível consultar o modelo guardado na publicação');
    expect(texto).toContain('Tentar novamente');
    expect(texto).not.toContain('Sem modelo');
  });

  it('mostra falha quando não há conexão', async () => {
    const fixture = await abrir();
    TestBed.inject(HttpTestingController).expectOne(URL).error(new ProgressEvent('error'));
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain('Não foi possível consultar o modelo guardado na publicação');
    expect(texto).not.toContain('Sem modelo');
  });

  it('não consulta quando a publicação ainda não foi confirmada', async () => {
    foraDeRascunho.set(false);
    const fixture = await abrir();
    TestBed.inject(HttpTestingController).expectNone(URL);
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).toContain(
      'A publicação ainda não foi confirmada. Recarregue o processo para ver o modelo guardado.',
    );
    expect(texto).not.toContain('Sem modelo');
  });
  it('não consulta publicação de processo cancelado sem comprovação de publicação', async () => {
    processo.remoteSnapshot.set({ id: '123', situacao: { codigo: 'CANCELADO' } });
    const fixture = await abrir();
    TestBed.inject(HttpTestingController).expectNone(URL);
    const texto = (await atualizar(fixture)).textContent;
    expect(texto).not.toContain('Sem modelo');
    expect(texto).not.toContain('Não foi possível consultar');
    expect(texto).toContain('Não é possível confirmar o modelo da publicação.');
  });
});
