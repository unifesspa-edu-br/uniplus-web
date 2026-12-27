import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { ComprovanteDoRecursoPage } from './comprovante-do-recurso.page';

const documento = {
  numeroInscricao: '123',
  nome: 'Pessoa candidata',
  processo: 'Processo seletivo',
  resultado: 'Classificação',
  versao: 1,
  vale: false,
  apresentadaEm: '2027-01-27T14:05:00Z',
  codigoDeVerificacao: 'abc123',
  decisoes: ['Nota'],
  secoes: [],
  termos: [],
  documentos: [],
};

function configurarFalhasDeConsulta() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          obterComprovante: () =>
            of({
              ok: false,
              problem: mockProblemDetails({
                status: 404,
                code: 'uniplus.selecao.recurso.versao_nao_encontrada',
              }),
            }),
          listarVersoes: () => of({ ok: false, problem: mockProblemDetails({ status: 503 }) }),
        },
      },
    ],
  });
}

describe('ComprovanteDoRecursoPage', () => {
  it('distingue versão não encontrada de falha temporária na lista', async () => {
    configurarFalhasDeConsulta();
    const tela = TestBed.createComponent(ComprovanteDoRecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.componentRef.setInput('numero', '1');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain(
      'Não encontramos esta versão',
    );
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Tente de novo');
  });
  it('mostra os documentos da versão consultada e sua situação', async () => {
    const obterComprovante = vi.fn(() =>
      of(
        okResult({
          ...documento,
          documentos: [
            {
              arquivoId: 'arquivo-1',
              exigenciaId: 'documento-1',
              nome: 'Declaração',
              rotulo: 'Arquivo 1',
              hashSha256: null,
              situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
              mensagem: 'Aguarde a verificação.',
              podeAbrir: false,
              pessoaDaFamilia: null,
            },
          ],
        }),
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: { obterComprovante, listarVersoes: () => of(okResult([])) },
        },
      ],
    });
    const tela = TestBed.createComponent(ComprovanteDoRecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.componentRef.setInput('numero', '1');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const texto = (tela.nativeElement as HTMLElement).textContent;
    expect(texto).toContain('Declaração');
    expect(texto).toContain('Arquivo 1');
    expect(texto).toContain('Em verificação');
    expect(texto).toContain('Aguarde a verificação.');
  });

  it('mostra o comprovante e permite escolher versões sem ler as outras', async () => {
    const obterComprovante = vi.fn(() => of(okResult(documento)));
    const listarVersoes = vi.fn(() =>
      of(
        okResult([
          { versao: 1, vale: false, apresentadaEm: documento.apresentadaEm },
          { versao: 2, vale: true, apresentadaEm: documento.apresentadaEm },
        ]),
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: RecursosDaInscricaoApi, useValue: { obterComprovante, listarVersoes } },
      ],
    });
    const tela = TestBed.createComponent(ComprovanteDoRecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.componentRef.setInput('numero', '1');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Substituída');
    expect(elemento.textContent).toContain('vigente');
    expect(elemento.textContent).toContain('abc123');
    expect(elemento.textContent).toContain('Nota');
    expect(elemento.querySelector('a[href$="/versoes/2"]')).not.toBeNull();
    expect(obterComprovante).toHaveBeenCalledOnce();
    expect(obterComprovante).toHaveBeenCalledWith(
      { processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' },
      1,
    );
    tela.componentRef.setInput('numero', '2');
    tela.detectChanges();
    await tela.whenStable();
    expect(obterComprovante).toHaveBeenLastCalledWith(
      { processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' },
      2,
    );
  });

  it('recusa número inválido sem consultar comprovante', async () => {
    const obterComprovante = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: RecursosDaInscricaoApi,
          useValue: { obterComprovante, listarVersoes: () => of(okResult([])) },
        },
      ],
    });
    const tela = TestBed.createComponent(ComprovanteDoRecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.componentRef.setInput('numero', '0');
    tela.detectChanges();
    await tela.whenStable();
    tela.detectChanges();
    expect(obterComprovante).not.toHaveBeenCalled();
    expect((tela.nativeElement as HTMLElement).textContent).toContain(
      'Não encontramos este comprovante',
    );
  });
});
