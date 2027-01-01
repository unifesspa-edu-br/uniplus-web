import { DOCUMENT } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import {
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
  type FormularioDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import type { ArquivoEnviado } from '@uniplus/shared-inscricao/formulario';
import { okResult } from '@uniplus/shared-testing';
import { DOCUMENTO_NAO_ACEITO } from './recurso.testing';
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

const RETIRADA = 'Arquivo 1: removido em outra aba ou aparelho.';

function respostaDaRemocao(
  origem: 'documentos' | 'naoAceito',
  retirado: boolean,
): Pick<FormularioDoRecursoDto, 'documentos' | 'documentosNaoAceitos'> {
  const arquivoPresente = retirado ? [{ ...documento, retirado: true }] : [];
  if (origem === 'documentos') return { documentos: arquivoPresente, documentosNaoAceitos: [] };
  return {
    documentos: [],
    documentosNaoAceitos: [{ ...DOCUMENTO_NAO_ACEITO, arquivos: arquivoPresente }],
  };
}

describe('verificação dos anexos do recurso', () => {
  const consultar = vi.fn();
  const arquivos = signal<readonly ArquivoEnviado[]>([]);
  const disponivel = signal(true);
  const destaAba = new Set<string>();
  const aoRetirar = vi.fn((ids: readonly string[]) => {
    const retirados = new Set(ids);
    arquivos.update((lista) => lista.filter((a) => !retirados.has(a.arquivoId)));
    return destaAba;
  });
  let verificacao: VerificacaoDosAnexos;
  let documentoDaPagina: Document;

  beforeEach(() => {
    vi.useFakeTimers();
    consultar.mockReset();
    aoRetirar.mockClear();
    destaAba.clear();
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
        aoRetirar,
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
    const emVerificacao = {
      ...documento,
      arquivoId: 'outro',
      situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
    };
    primeira.next(okResult({ documentos: [documento, emVerificacao], documentosNaoAceitos: [] }));
    primeira.complete();
    arquivos.update((lista) => lista.map((a) => atualizarArquivo(a, verificacao.resultados())));
    const anuncio = verificacao.aviso();
    expect(anuncio).toContain('Verificado');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(4000);
    segunda.next(
      okResult({
        documentos: [documento, { ...documento, arquivoId: 'outro' }],
        documentosNaoAceitos: [],
      }),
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

  it.each([
    ['documento opcional, ausente', 'documentos', false],
    ['documento opcional, retirado', 'documentos', true],
    ['documento não aceito, ausente', 'naoAceito', false],
    ['documento não aceito, retirado', 'naoAceito', true],
  ] as const)('retira da lista quando %s', async (_nome, origem, retirado) => {
    const resposta = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValue(resposta);
    await vi.advanceTimersByTimeAsync(1000);
    resposta.next(okResult(respostaDaRemocao(origem, retirado)));
    resposta.complete();
    TestBed.tick();
    expect(aoRetirar).toHaveBeenCalledWith(['arquivo']);
    expect(verificacao.aviso()).toBe(RETIRADA);
    expect(arquivos().map((a) => a.arquivoId)).not.toContain('arquivo');
  });

  it('diz só removido quando a remoção sem resposta foi desta aba', async () => {
    destaAba.add('arquivo');
    consultar.mockReturnValue(of(okResult({ documentos: [], documentosNaoAceitos: [] })));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    expect(verificacao.aviso()).toBe('Arquivo 1: removido.');
  });

  it('mostra na tela o aviso que traz retirada', async () => {
    consultar.mockReturnValue(of(okResult({ documentos: [], documentosNaoAceitos: [] })));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    expect(verificacao.avisoNaTela()).toBe(true);
  });

  it('deixa só para leitor de tela o aviso do resultado da verificação', async () => {
    consultar.mockReturnValue(of(okResult({ documentos: [documento], documentosNaoAceitos: [] })));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    expect(verificacao.aviso()).toContain('Verificado');
    expect(verificacao.avisoNaTela()).toBe(false);
  });

  it('mantém o aviso depois de uma consulta seguinte sem novidade', async () => {
    const outro = { ...arquivo, arquivoId: 'outro' };
    const emVerificacao = {
      ...documento,
      arquivoId: 'outro',
      situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
    };
    arquivos.set([arquivo, outro]);
    TestBed.tick();
    consultar.mockReturnValue(
      of(okResult({ documentos: [emVerificacao], documentosNaoAceitos: [] })),
    );
    await vi.advanceTimersByTimeAsync(2000);
    TestBed.tick();
    expect(verificacao.aviso()).toBe(RETIRADA);
    expect(verificacao.avisoNaTela()).toBe(true);
    await vi.advanceTimersByTimeAsync(4000);
    TestBed.tick();
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(verificacao.aviso()).toBe(RETIRADA);
    expect(verificacao.avisoNaTela()).toBe(true);
  });

  it('anuncia junto a recusa e a retirada na mesma resposta', async () => {
    const outro = { ...arquivo, arquivoId: 'outro' };
    arquivos.set([arquivo, outro]);
    consultar.mockReturnValue(
      of(
        okResult({
          documentos: [
            {
              ...documento,
              arquivoId: 'outro',
              situacao: { codigo: 'RECUSADO', rotulo: 'Recusado' },
              mensagem: 'Arquivo não aceito.',
            },
          ],
          documentosNaoAceitos: [],
        }),
      ),
    );
    await vi.advanceTimersByTimeAsync(2000);
    TestBed.tick();
    expect(verificacao.aviso()).toBe(
      'Arquivo 1: Recusado. Arquivo não aceito. Arquivo 1: removido em outra aba ou aparelho.',
    );
  });

  it('para de consultar depois da retirada', async () => {
    consultar.mockReturnValue(of(okResult({ documentos: [], documentosNaoAceitos: [] })));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    expect(aoRetirar).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(30000);
    expect(consultar).toHaveBeenCalledOnce();
  });

  it('continua consultando quando outro arquivo segue em verificação', async () => {
    const outro = { ...arquivo, arquivoId: 'outro' };
    arquivos.set([arquivo, outro]);
    consultar.mockReturnValue(
      of(
        okResult({
          documentos: [
            {
              ...documento,
              arquivoId: 'outro',
              situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
            },
          ],
          documentosNaoAceitos: [],
        }),
      ),
    );
    await vi.advanceTimersByTimeAsync(2000);
    TestBed.tick();
    expect(aoRetirar).toHaveBeenCalledWith(['arquivo']);
    await vi.advanceTimersByTimeAsync(30000);
    expect(consultar.mock.calls.length).toBeGreaterThan(1);
    expect(aoRetirar).toHaveBeenCalledOnce();
  });

  it.each([
    ['em verificação', SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO],
    ['verificado', SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO],
  ] as const)(
    'não retira o arquivo confirmado durante a consulta, %s, e o retira na seguinte',
    async (_nome, codigo) => {
      const confirmado = { ...arquivo, arquivoId: 'confirmado', situacao: codigo };
      const documentoEmVerificacao = {
        ...documento,
        situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
      };
      const primeira = new Subject<ReturnType<typeof okResult>>();
      const segunda = new Subject<ReturnType<typeof okResult>>();
      consultar.mockReturnValueOnce(primeira).mockReturnValueOnce(segunda);
      await vi.advanceTimersByTimeAsync(1000);
      expect(consultar).toHaveBeenCalledTimes(1);
      arquivos.set([arquivo, confirmado]);
      primeira.next(okResult({ documentos: [documentoEmVerificacao], documentosNaoAceitos: [] }));
      primeira.complete();
      TestBed.tick();
      expect(aoRetirar).not.toHaveBeenCalled();
      expect(arquivos().some((a) => a.arquivoId === 'confirmado')).toBe(true);
      await vi.advanceTimersByTimeAsync(10000);
      expect(consultar).toHaveBeenCalledTimes(2);
      segunda.next(okResult({ documentos: [documentoEmVerificacao], documentosNaoAceitos: [] }));
      segunda.complete();
      TestBed.tick();
      expect(aoRetirar).toHaveBeenCalledWith(['confirmado']);
    },
  );

  it('não anuncia como removido em outra aba o arquivo removido nesta aba durante a consulta', async () => {
    const outro = { ...arquivo, arquivoId: 'outro' };
    arquivos.set([arquivo, outro]);
    const resposta = new Subject<ReturnType<typeof okResult>>();
    consultar.mockReturnValue(resposta);
    await vi.advanceTimersByTimeAsync(2000);
    expect(consultar).toHaveBeenCalledOnce();
    arquivos.set([outro]);
    resposta.next(
      okResult({ documentos: [{ ...documento, arquivoId: 'outro' }], documentosNaoAceitos: [] }),
    );
    resposta.complete();
    TestBed.tick();
    expect(aoRetirar).not.toHaveBeenCalled();
    expect(verificacao.aviso()).not.toContain('removido em outra aba');
  });
});
