import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RecusaDoDocumentoEnviadoComponent } from './recusa-do-documento-enviado.component';

describe('Recusa do documento enviado', () => {
  it('explica a unidade fora da permissão somente para o código correspondente', () => {
    const tela = TestBed.createComponent(RecusaDoDocumentoEnviadoComponent);
    const problema = {
      status: 403,
      code: 'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao',
      title: 'Recusa',
      type: 'about:blank',
    };
    tela.componentRef.setInput('problema', problema);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain(
      'Você não configura processos na unidade informada no documento',
    );
    expect(tela.nativeElement.querySelector('sel-falha-da-api')).not.toBeNull();
    tela.componentRef.setInput('problema', { ...problema, code: 'outro' });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).not.toContain('Você não configura processos');
  });
  it('oculta a orientação quando a resposta é inconclusiva', () => {
    const tela = TestBed.createComponent(RecusaDoDocumentoEnviadoComponent);
    tela.componentRef.setInput('problema', {
      status: 403,
      code: 'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao',
      title: 'Recusa',
      type: 'about:blank',
    });
    tela.componentRef.setInput('exibirOrientacao', false);
    tela.detectChanges();
    expect(tela.nativeElement.textContent).not.toContain('Você não configura processos');
  });
});
