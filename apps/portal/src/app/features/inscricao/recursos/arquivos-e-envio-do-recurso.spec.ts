import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { FormatoPermitidoCodigo, RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import {
  CONFIRMADO,
  DESTINO,
  respostaDoArmazenamento,
} from '../formulario/envio-de-documentos-da-inscricao.testing';
import { RecursoPage } from './recurso.page';

describe('arquivos e envio do recurso', () => {
  it('só envia o recurso pelo botão após incluir e excluir arquivo', async () => {
    const apresentar = vi.fn(() =>
      of(
        okResult({ versao: 1, apresentadaEm: '2026-12-20T15:30:00Z', codigoDeVerificacao: 'ABC' }),
      ),
    );
    const alterar = vi.fn();
    const removerArquivo = vi.fn(() => of(okResult(undefined)));
    const modelo = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
    const formulario = {
      ...FORMULARIO_DE_INSCRICAO_MOCK,
      formulario: {
        ...modelo,
        paginas: modelo.paginas.slice(0, 1),
        termos: [],
        coleta: { ...modelo.coleta, itens: modelo.coleta.itens.slice(0, 1) },
        regras: {
          ...modelo.regras,
          paginas: [
            { ...modelo.regras.paginas[0], itens: modelo.regras.paginas[0].itens.slice(0, 1) },
          ],
          termos: [],
        },
      },
    };
    const api = {
      listar: () =>
        of(
          okResult([
            {
              prazoDeRecursoId: 'prazo',
              podeApresentar: true,
              podeAlterar: false,
              recurso: null,
              impedimento: null,
              decisoesContestaveis: [],
              resultado: { tipoNome: 'Resultado' },
              prazo: { encerraEm: '2027-01-01T12:00:00Z' },
            },
          ]),
        ),
      obterFormulario: () =>
        of(
          okResult({
            formulario,
            documentosAceitos: [
              {
                exigenciaId: 'e1',
                nome: 'Comprovante',
                obrigatorio: false,
                formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
                tamanhoMaximoBytes: 1000,
              },
            ],
            documentos: [],
            documentosNaoAceitos: [],
          }),
        ),
      iniciarEnvioDeDocumento: vi.fn(() => of(okResult(DESTINO))),
      confirmarEnvioDeDocumento: vi.fn(() => of(okResult(CONFIRMADO))),
      removerArquivo,
      apresentar,
      alterar,
    };
    await TestBed.configureTestingModule({
      imports: [RecursoPage],
      providers: [
        provideRouter([]),
        { provide: RecursosDaInscricaoApi, useValue: api },
        { provide: SignedUploadClient, useValue: { enviar: () => respostaDoArmazenamento() } },
        { provide: BUSCA_DE_CEP, useValue: vi.fn() },
        { provide: BUSCA_DE_MUNICIPIOS, useValue: vi.fn() },
        { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useValue: vi.fn() },
      ],
    }).compileComponents();
    const tela = TestBed.createComponent(RecursoPage);
    tela.componentRef.setInput('processoId', 'processo');
    tela.componentRef.setInput('prazoId', 'prazo');
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    if (!campo) throw new Error('O campo de arquivo não apareceu.');
    Object.defineProperty(campo, 'files', {
      value: [new File(['arquivo'], 'arquivo.pdf', { type: 'application/pdf' })],
    });
    campo.dispatchEvent(new Event('change'));
    await tela.whenStable();
    tela.detectChanges();
    expect(api.confirmarEnvioDeDocumento).toHaveBeenCalledOnce();
    expect(apresentar).not.toHaveBeenCalled();
    expect(alterar).not.toHaveBeenCalled();
    elemento.querySelector<HTMLButtonElement>('[data-remover]')?.click();
    await tela.whenStable();
    tela.detectChanges();
    expect(removerArquivo).toHaveBeenCalledOnce();
    expect(apresentar).not.toHaveBeenCalled();
    expect(alterar).not.toHaveBeenCalled();
    const texto = elemento.querySelector<HTMLInputElement>('input:not([type="file"])');
    if (!texto) throw new Error('O campo de texto não apareceu.');
    texto.value = 'Texto do recurso';
    texto.dispatchEvent(new Event('input'));
    tela.detectChanges();
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Enviar recurso'))
      ?.click();
    await tela.whenStable();
    expect(apresentar).toHaveBeenCalledOnce();
    expect(alterar).not.toHaveBeenCalled();
  });
});
