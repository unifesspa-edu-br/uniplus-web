import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoDoResultadoContestadoCodigo,
  type ConteudoDoRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';
import { ConteudoDoRecursoComponent } from './conteudo-do-recurso.component';

const BASE = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j';
const documento = {
  arquivoId: 'a',
  exigenciaId: 'e',
  nome: 'Declaração',
  rotulo: 'Arquivo 1',
  situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
  podeAbrir: true,
};
const conteudo = {
  pessoa: { nome: 'Pessoa fictícia' },
  recursos: [
    { versao: 1, apresentadaEm: '2026-12-02T12:00:00Z', secoes: [], documentos: [documento] },
  ],
  resultadoContestado: {
    situacao: { codigo: SituacaoDoResultadoContestadoCodigo.PARECER, rotulo: 'Parecer' },
    itensDoEdital: [],
    documentos: [
      {
        exigencia: { id: 'exigencia', nome: 'Certidão' },
        arquivos: [
          {
            arquivoId: 'c',
            rotulo: 'Arquivo 2',
            formato: { codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' },
            tamanhoBytes: 200,
          },
        ],
      },
    ],
  },
} satisfies ConteudoDoRecursoParaABancaDto;

describe('abertura dos arquivos do recurso', () => {
  const aba = { opener: window, location: { href: '' }, close: vi.fn() };
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<ConteudoDoRecursoComponent>>;
  const tela = () => fixture.nativeElement as HTMLElement;
  const assentar = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
  };
  const botao = (nome: string) =>
    [...tela().querySelectorAll('button')].find((b) =>
      b.getAttribute('aria-label')?.includes(nome),
    );
  const acesso = (arquivo: string, forma: string) =>
    `${BASE}/arquivos/${arquivo}/acesso?forma=${forma}`;

  beforeEach(async () => {
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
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
    fixture.componentRef.setInput('id', 'p');
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('bancaId', 'b');
    fixture.componentRef.setInput('julgamentoId', 'j');
    await assentar();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });

  it('pede endereço novo para ver e baixar os arquivos das duas origens', async () => {
    http.expectOne(`${BASE}/conteudo`).flush(conteudo);
    await assentar();
    for (const [nome, arquivo, forma, url] of [
      ['Abrir Arquivo 1', 'a', 'PARA_VER', 'https://arquivo.invalid/um'],
      ['Abrir Arquivo 1', 'a', 'PARA_VER', 'https://arquivo.invalid/dois'],
      ['Baixar Arquivo 2', 'c', 'PARA_BAIXAR', 'https://arquivo.invalid/tres'],
    ]) {
      botao(nome)?.click();
      http.expectOne(acesso(arquivo, forma)).flush({ url });
      await assentar();
      expect(aba.location.href).toBe(url);
      expect(tela().innerHTML).not.toContain(url);
    }
    expect(window.open).toHaveBeenCalledTimes(3);
  });

  it('não oferece abertura sem permissão ou sem arquivos', async () => {
    http.expectOne(`${BASE}/conteudo`).flush({
      ...conteudo,
      recursos: [{ ...conteudo.recursos[0], documentos: [{ ...documento, podeAbrir: false }] }],
      resultadoContestado: {
        ...conteudo.resultadoContestado,
        documentos: [{ ...conteudo.resultadoContestado.documentos[0], arquivos: [] }],
      },
    });
    await assentar();
    expect(tela().querySelector('button')).toBeNull();
  });

  it.each([403, 404])('retira o conteúdo ao receber %s na abertura', async (status) => {
    http.expectOne(`${BASE}/conteudo`).flush(conteudo);
    await assentar();
    botao('Abrir Arquivo 1')?.click();
    http
      .expectOne(acesso('a', 'PARA_VER'))
      .flush(
        { code: 'recusa', status, title: 'Recusa' },
        { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await assentar();
    expect(tela().textContent).not.toContain('Pessoa fictícia');
    expect(tela().querySelector('[role="alert"]')).not.toBeNull();
  });

  it('mostra recusa do registro e permite repetir o pedido', async () => {
    http.expectOne(`${BASE}/conteudo`).flush(conteudo);
    await assentar();
    botao('Baixar Arquivo 2')?.click();
    http.expectOne(acesso('c', 'PARA_BAIXAR')).flush(
      {
        code: 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar',
        status: 503,
        title: 'Falha',
      },
      {
        status: 503,
        statusText: 'Erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await assentar();
    expect(tela().textContent).toContain('Não foi possível registrar o seu acesso ao arquivo');
    [...tela().querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Tentar de novo'))
      ?.click();
    http.expectOne(acesso('c', 'PARA_BAIXAR')).flush({ url: 'https://arquivo.invalid/novo' });
    await assentar();
    expect(aba.location.href).toBe('https://arquivo.invalid/novo');
  });
});
