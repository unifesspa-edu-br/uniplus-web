import { TestBed } from '@angular/core/testing';
import { ReplaySubject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
} from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { DocumentosDoRecursoComponent } from './documentos-do-recurso.component';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';

describe('Foco ao retirar documento do recurso', () => {
  it('devolve o foco ao botão de anexar ao retirar o último arquivo', async () => {
    const resposta = new ReplaySubject<ReturnType<typeof okResult<undefined>>>(1);
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDoRecurso,
        { provide: RecursosDaInscricaoApi, useValue: { removerArquivo: vi.fn(() => resposta) } },
        { provide: SignedUploadClient, useValue: {} },
      ],
    });
    const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
      processoSeletivoId: 'p',
      prazoDeRecursoId: 'r',
    });
    const fixture = TestBed.createComponent(DocumentosDoRecursoComponent);
    fixture.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'e',
        nome: 'Comprovante',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    fixture.componentRef.setInput('documentos', [
      {
        arquivoId: 'a',
        exigenciaId: 'e',
        nome: 'Comprovante',
        rotulo: 'Arquivo 1',
        tipoDeMidia: 'application/pdf',
        tamanhoBytes: 10,
        confirmadoEm: '2026-12-20T12:00:00Z',
        situacao: {
          codigo: SituacaoDoArquivoDoCandidatoCodigo.EM_VERIFICACAO,
          rotulo: 'Em verificação',
        },
        mensagem: null,
        naVersaoAtual: true,
        retirado: false,
        podeAbrir: true,
        podeRetirar: true,
      },
    ]);
    fixture.componentRef.setInput('envio', envio);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    const seguinte = document.createElement('button');
    seguinte.textContent = 'Continuar';
    document.body.append(seguinte);
    const remover = tela.querySelector<HTMLButtonElement>('[data-remover]');
    if (!remover) throw new Error('Botão de remoção ausente.');
    remover.focus();
    remover.click();
    fixture.detectChanges();
    console.warn('Foco durante a retirada:', document.activeElement?.outerHTML);
    resposta.next(okResult(undefined));
    resposta.complete();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(tela.querySelector('[data-arquivo]')).toBeNull();
    });
    await fixture.whenStable();
    console.warn('Foco após retirar:', document.activeElement?.outerHTML);
    try {
      expect(document.activeElement).toBe(tela.querySelector('.uni-uploader__drop'));
    } finally {
      tela.remove();
      seguinte.remove();
    }
  });
});
