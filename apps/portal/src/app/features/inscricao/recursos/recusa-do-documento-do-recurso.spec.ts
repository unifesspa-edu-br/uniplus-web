import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { DocumentosDoRecursoComponent } from './documentos-do-recurso.component';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';
import { DOCUMENTO_NAO_ACEITO } from './recurso.testing';

function configurarEnvio() {
  TestBed.configureTestingModule({
    providers: [
      EnvioDeDocumentosDoRecurso,
      { provide: RecursosDaInscricaoApi, useValue: {} },
      { provide: SignedUploadClient, useValue: {} },
    ],
  });
  return TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
    processoSeletivoId: 'processo',
    prazoDeRecursoId: 'prazo',
  });
}

function abrirDocumentos() {
  const envio = configurarEnvio();
  const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
  tela.componentRef.setInput('documentosAceitos', []);
  tela.componentRef.setInput('documentos', []);
  tela.componentRef.setInput('documentosNaoAceitos', [
    DOCUMENTO_NAO_ACEITO,
    { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
  ]);
  tela.componentRef.setInput('envio', envio);
  return tela;
}

describe('recusa do documento do recurso', () => {
  it('associa a mensagem ao anexo da pessoa indicada pelo campo', () => {
    const tela = abrirDocumentos();
    const recusa = { campo: 'documentos.exigencia.pessoa-1', mensagem: 'Integrante 1' };
    tela.componentRef.setInput('errosDoServidor', [recusa]);
    tela.detectChanges();
    const cartoes = (tela.nativeElement as HTMLElement).querySelectorAll('section section');
    const campo = cartoes[0].querySelector<HTMLInputElement>('input[type="file"]');
    const mensagem = cartoes[0].querySelector<HTMLElement>('[role="alert"]');
    expect(cartoes[0].textContent).toContain('Pessoa um');
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
    expect(campo?.getAttribute('aria-describedby')?.split(' ')).toContain(mensagem?.id);
    expect(mensagem?.textContent).toContain('Integrante 1');
    expect(cartoes[1].querySelector('input')?.getAttribute('aria-invalid')).toBeNull();
  });
});
