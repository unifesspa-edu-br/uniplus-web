import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
  type DocumentoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { DocumentosDoRecursoComponent } from './documentos-do-recurso.component';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';
import { decisao, DOCUMENTO_NAO_ACEITO } from './recurso.testing';
import {
  ALVO,
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';

describe('documentos do recurso', () => {
  it.each(['opcional', 'não aceito'])(
    'mostra uma vez o arquivo relido e confirmado: %s',
    async (tipo) => {
      TestBed.configureTestingModule({
        providers: [
          EnvioDeDocumentosDoRecurso,
          {
            provide: RecursosDaInscricaoApi,
            useValue: {
              iniciarEnvioDeDocumento: () => of(okResult(DESTINO)),
              confirmarEnvioDeDocumento: () => of(okResult(CONFIRMADO)),
            },
          },
          { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
        ],
      });
      const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
        processoSeletivoId: 'p',
        prazoDeRecursoId: 'r',
      });
      const arquivo: DocumentoDoRecursoDto = {
        arquivoId: CONFIRMADO.arquivoId,
        exigenciaId: 'exigencia',
        nome: 'Comprovante',
        rotulo: 'Arquivo 3',
        tipoDeMidia: 'application/pdf',
        tamanhoBytes: 7,
        confirmadoEm: '2026-12-20T12:00:00Z',
        situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
        mensagem: null,
        naVersaoAtual: true,
        retirado: false,
        podeAbrir: true,
        podeRetirar: true,
      };
      const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
      tela.componentRef.setInput(
        'documentosAceitos',
        tipo === 'opcional'
          ? [
              {
                exigenciaId: 'exigencia',
                nome: 'Comprovante',
                obrigatorio: false,
                formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
                tamanhoMaximoBytes: 1000,
              },
            ]
          : [],
      );
      tela.componentRef.setInput(
        'documentosNaoAceitos',
        tipo === 'não aceito'
          ? [
              {
                ...DOCUMENTO_NAO_ACEITO,
                arquivos: [arquivo],
              },
            ]
          : [],
      );
      tela.componentRef.setInput('documentos', tipo === 'opcional' ? [arquivo] : []);
      tela.componentRef.setInput('envio', envio);
      const chave = tipo === 'opcional' ? 'exigencia' : 'documentos.exigencia.pessoa-1';
      await envio.enviar(
        {
          ...ALVO,
          chave,
          exigenciaId: 'exigencia',
          ocorrenciaId: tipo === 'opcional' ? null : 'pessoa-1',
        },
        new File(['arquivo'], 'arquivo.pdf'),
        vi.fn(),
      );
      tela.detectChanges();
      expect(
        (tela.nativeElement as HTMLElement).querySelectorAll(
          `[data-remover="${arquivo.arquivoId}"]`,
        ),
      ).toHaveLength(1);
    },
  );
  it('explica as partes e liga parecer e recusa ao envio da pessoa sem identificação', () => {
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        { provide: RecursosDaInscricaoApi, useValue: {} },
        { provide: SignedUploadClient, useValue: {} },
      ],
    });
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'p',
      prazoDeRecursoId: 'r',
    });
    const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
    tela.componentRef.setInput('documentosAceitos', []);
    tela.componentRef.setInput('documentosNaoAceitos', [
      { ...DOCUMENTO_NAO_ACEITO, pessoaDaFamilia: null },
    ]);
    tela.componentRef.setInput('documentos', []);
    tela.componentRef.setInput('envio', envio);
    tela.componentRef.setInput('errosDoServidor', [
      { campo: 'documentos.exigencia.pessoa-1', mensagem: 'Anexe o documento.' },
    ]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    if (!campo) throw new Error('O campo de envio não apareceu.');
    expect(elemento.textContent).toContain('Documentos não aceitos');
    expect(elemento.textContent).not.toContain('Documentos opcionais');
    expect(elemento.textContent).toContain('procure atendimento para identificar a pessoa');
    expect(elemento.textContent).toContain('Comprovante');
    const descricoes = (campo.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id) ?? elemento.querySelector(`[id="${id}"]`));
    expect(
      descricoes.some((d) => d?.textContent?.includes('Ilegível') && d.textContent.includes('2.1')),
    ).toBe(true);
    expect(descricoes.some((d) => d?.textContent?.includes('Anexe o documento.'))).toBe(true);
    expect(campo.getAttribute('aria-required')).toBeNull();
    tela.componentRef.setInput('decisoes', [decisao('ANALISE_DOCUMENTAL')]);
    tela.detectChanges();
    expect(campo.getAttribute('aria-required')).toBe('true');
    tela.componentRef.setInput('decisoes', [decisao('CLASSIFICACAO')]);
    tela.detectChanges();
    expect(campo.getAttribute('aria-required')).toBeNull();
  });
  it('mostra a recusa da exigência em todos os cartões correspondentes', () => {
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        { provide: RecursosDaInscricaoApi, useValue: {} },
        { provide: SignedUploadClient, useValue: {} },
      ],
    });
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'p',
      prazoDeRecursoId: 'r',
    });
    const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
    tela.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'exigencia',
        nome: 'Comprovante',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    tela.componentRef.setInput('documentosNaoAceitos', [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
    ]);
    tela.componentRef.setInput('documentos', []);
    tela.componentRef.setInput('envio', envio);
    tela.componentRef.setInput('errosDoServidor', [
      { campo: 'documentos.exigencia', mensagem: 'Recusa da exigência.' },
      { campo: 'documentos.exigencia.pessoa-1', mensagem: 'Recusa da pessoa.' },
    ]);
    tela.detectChanges();
    const cartoes = (tela.nativeElement as HTMLElement).querySelectorAll('section section');
    expect(cartoes).toHaveLength(3);
    for (const cartao of cartoes) expect(cartao.textContent).toContain('Recusa da exigência.');
    expect(cartoes[0].textContent).not.toContain('Recusa da pessoa.');
    expect(cartoes[1].textContent).toContain('Recusa da pessoa.');
    expect(cartoes[2].textContent).not.toContain('Recusa da pessoa.');
  });
  it('separa arquivos do mesmo documento por pessoa e mostra o parecer', async () => {
    const iniciarEnvioDeDocumento = vi
      .fn()
      .mockReturnValueOnce(of(okResult(DESTINO)))
      .mockReturnValueOnce(of(okResult({ ...DESTINO, arquivoId: 'arquivo-2' })));
    const confirmarEnvioDeDocumento = vi
      .fn()
      .mockReturnValueOnce(of(okResult(CONFIRMADO)))
      .mockReturnValueOnce(
        of(okResult({ ...CONFIRMADO, arquivoId: 'arquivo-2', rotulo: 'Arquivo 4' })),
      );
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        {
          provide: RecursosDaInscricaoApi,
          useValue: {
            iniciarEnvioDeDocumento,
            confirmarEnvioDeDocumento,
          },
        },
        { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
      ],
    });
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'p',
      prazoDeRecursoId: 'r',
    });
    const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
    tela.componentRef.setInput('documentosAceitos', []);
    tela.componentRef.setInput('documentos', []);
    tela.componentRef.setInput('documentosNaoAceitos', [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
    ]);
    tela.componentRef.setInput('envio', envio);
    await envio.enviar(
      {
        ...ALVO,
        chave: 'documentos.exigencia.pessoa-1',
        exigenciaId: 'exigencia',
        ocorrenciaId: 'pessoa-1',
      },
      new File(['arquivo'], 'arquivo.pdf'),
      vi.fn(),
    );
    tela.detectChanges();
    const secoes = (tela.nativeElement as HTMLElement).querySelectorAll('section section');
    expect(secoes).toHaveLength(2);
    expect(secoes[0].textContent).toContain('Pessoa um');
    expect(secoes[0].textContent).toContain('Arquivo 3');
    expect(secoes[0].textContent).toContain('Ilegível');
    expect(secoes[0].textContent).toContain('Não foi possível ler.');
    expect(secoes[0].textContent).toContain('2.1');
    expect(secoes[1].textContent).toContain('Pessoa dois');
    expect(secoes[1].textContent).toContain('Não enviado');
    expect(secoes[1].textContent).not.toContain('Arquivo 3');
    await envio.enviar(
      {
        ...ALVO,
        chave: 'documentos.exigencia.pessoa-2',
        exigenciaId: 'exigencia',
        ocorrenciaId: 'pessoa-2',
      },
      new File(['outro'], 'outro.pdf'),
      vi.fn(),
    );
    tela.detectChanges();
    expect(secoes[1].textContent).toContain('Arquivo 4');
    expect(secoes[0].textContent).not.toContain('Arquivo 4');
    expect(iniciarEnvioDeDocumento).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({ exigenciaId: 'exigencia', ocorrenciaId: 'pessoa-1' }),
      expect.anything(),
    );
    expect(iniciarEnvioDeDocumento).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.objectContaining({ exigenciaId: 'exigencia', ocorrenciaId: 'pessoa-2' }),
      expect.anything(),
    );
  });
  it('mostra ausência e os arquivos já enviados, e retira o arquivo pela API', async () => {
    const removerArquivo = vi.fn(() => of(okResult(undefined)));
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        { provide: RecursosDaInscricaoApi, useValue: { removerArquivo } },
        { provide: SignedUploadClient, useValue: {} },
      ],
    });
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'p',
      prazoDeRecursoId: 'r',
    });
    const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
    tela.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'e',
        nome: 'Comprovante',
        obrigatorio: true,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    tela.componentRef.setInput('documentos', []);
    tela.componentRef.setInput('envio', envio);
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Não enviado');
    const arquivo: DocumentoDoRecursoDto = {
      arquivoId: 'a',
      exigenciaId: 'e',
      nome: 'Comprovante',
      rotulo: 'Arquivo 1',
      tipoDeMidia: 'application/pdf',
      tamanhoBytes: 10,
      confirmadoEm: '2026-12-20T12:00:00Z',
      situacao: { codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO, rotulo: 'Verificado' },
      mensagem: null,
      naVersaoAtual: true,
      retirado: false,
      podeAbrir: true,
      podeRetirar: true,
    };
    tela.componentRef.setInput('documentos', [arquivo]);
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Arquivo 1');
    const remover = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[data-remover]',
    );
    expect(remover).not.toBeNull();
    remover?.click();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Não enviado');
    expect(removerArquivo).toHaveBeenCalled();
  });
});
