import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, throwError } from 'rxjs';
import {
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import type { ArquivoEnviado } from '@uniplus/shared-inscricao/formulario';
import { okResult } from '@uniplus/shared-testing';
import { VerificacaoDosAnexos, atualizarArquivo } from './verificacao-dos-anexos';

const arquivo: ArquivoEnviado = {
  arquivoId: 'arquivo',
  apresentacaoId: 'arquivo',
  chave: 'documento',
  situacao: 'EM_VERIFICACAO',
  mensagem: null,
  rotulo: 'Arquivo 1',
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 10,
  confirmadoEm: '2026-12-20T12:00:00Z',
  acoes: { podeRemover: true },
  retiradoNaCorrecaoPendente: false,
  daCorrecaoPendente: false,
};
const documento: DocumentoDoRecursoDto = {
  arquivoId: 'arquivo',
  exigenciaId: 'documento',
  nome: 'Documento',
  rotulo: 'Arquivo 1',
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 10,
  confirmadoEm: '2026-12-20T12:00:00Z',
  situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
  mensagem: null,
  naVersaoAtual: false,
  retirado: false,
  podeAbrir: true,
  podeRetirar: true,
};

describe('verificação dos anexos do recurso', () => {
  const consultar = vi.fn();
  const arquivos = signal<readonly ArquivoEnviado[]>([]);
  const disponivel = signal(true);
  let verificacao: VerificacaoDosAnexos;
  let documentoDaPagina: Document;

  beforeEach(() => {
    vi.useFakeTimers();
    consultar.mockReset();
    arquivos.set([arquivo]);
    disponivel.set(true);
    TestBed.configureTestingModule({
      providers: [
        VerificacaoDosAnexos,
        { provide: RecursosDaInscricaoApi, useValue: { obterFormulario: consultar } },
      ],
    });
    verificacao = TestBed.inject(VerificacaoDosAnexos);
    documentoDaPagina = TestBed.inject(DOCUMENT);
    TestBed.runInInjectionContext(() =>
      verificacao.acompanhar({
        identificacao: () => ({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
        arquivos,
        disponivel,
        formulario: () => null,
      }),
    );
    TestBed.tick();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it.each([
    [SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, 'Verificado', null],
    [SituacaoDoArquivoDoCandidatoCodigo.RECUSADO, 'Recusado', 'Arquivo não aceito.'],
  ])('mostra %s e encerra as consultas', async (codigo, rotulo, mensagem) => {
    const resposta = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValue(resposta);
    await vi.advanceTimersByTimeAsync(1000);
    resposta.next(
      okResult({
        documentos: [{ ...documento, situacao: { codigo, rotulo }, mensagem }],
        documentosNaoAceitos: [],
      }),
    );
    resposta.complete();
    TestBed.tick();
    expect(atualizarArquivo(arquivo, verificacao.resultados())).toMatchObject({
      situacao: codigo,
      mensagem,
    });
    expect(verificacao.aviso()).toContain(rotulo);
    await vi.advanceTimersByTimeAsync(30000);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('continua esperando quando a consulta falha', async () => {
    consultar.mockReturnValue(throwError(() => new Error('Sem resposta')));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(2000);
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(atualizarArquivo(arquivo, verificacao.resultados()).situacao).toBe('EM_VERIFICACAO');
  });

  it('descarta a resposta durante uma operação e volta a consultar ao terminar', async () => {
    const primeira = new Subject<ReturnType<typeof okResult>>();
    const segunda = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValueOnce(primeira).mockReturnValueOnce(segunda);
    await vi.advanceTimersByTimeAsync(1000);
    disponivel.set(false);
    TestBed.tick();
    primeira.next(okResult({ documentos: [documento], documentosNaoAceitos: [] }));
    primeira.complete();
    await vi.advanceTimersByTimeAsync(10000);
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(verificacao.resultados().size).toBe(0);
    disponivel.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    segunda.next(okResult({ documentos: [documento], documentosNaoAceitos: [] }));
    expect(atualizarArquivo(arquivo, verificacao.resultados()).situacao).toBe('VERIFICADO');
  });

  it('descarta resposta de consulta anterior à releitura', async () => {
    const resposta = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValue(resposta);
    await vi.advanceTimersByTimeAsync(1000);
    verificacao.iniciarReleitura();
    resposta.next(okResult({ documentos: [documento], documentosNaoAceitos: [] }));
    resposta.complete();
    expect(verificacao.resultados().size).toBe(0);
    expect(verificacao.aviso()).toBe('');
  });

  it('altera a região de status entre anúncios iguais de consultas separadas', async () => {
    const primeira = new Subject<ReturnType<typeof okResult>>();
    const segunda = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValueOnce(primeira).mockReturnValueOnce(segunda);
    arquivos.set([arquivo, { ...arquivo, arquivoId: 'outro' }]);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(2000);
    primeira.next(okResult({ documentos: [documento], documentosNaoAceitos: [] }));
    primeira.complete();
    const anuncio = verificacao.aviso();
    expect(anuncio).toContain('Verificado');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(4000);
    segunda.next(
      okResult({ documentos: [{ ...documento, arquivoId: 'outro' }], documentosNaoAceitos: [] }),
    );
    expect(verificacao.aviso()).not.toBe(anuncio);
    expect(verificacao.aviso().trim()).toBe(anuncio.trim());
  });

  it('aguarda a volta da aba e interrompe ao sair', async () => {
    Object.defineProperty(documentoDaPagina, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    documentoDaPagina.dispatchEvent(new Event('visibilitychange'));
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(10000);
    expect(consultar).not.toHaveBeenCalled();
    Object.defineProperty(documentoDaPagina, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    documentoDaPagina.dispatchEvent(new Event('visibilitychange'));
    TestBed.tick();
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(10000);
    expect(consultar).not.toHaveBeenCalled();
  });
});
