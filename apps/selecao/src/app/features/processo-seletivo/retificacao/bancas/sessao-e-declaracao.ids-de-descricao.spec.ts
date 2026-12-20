import { TestBed } from '@angular/core/testing';
import {
  FormaDaSessaoDaBanca,
  type DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { SessaoEDeclaracaoComponent } from './sessao-e-declaracao.component';

function montar(banca: DocumentoDaConfiguracaoBanca): HTMLElement {
  TestBed.configureTestingModule({ imports: [SessaoEDeclaracaoComponent] });
  const tela = TestBed.createComponent(SessaoEDeclaracaoComponent);
  tela.componentRef.setInput('identificadorBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

function descritoPor(raiz: HTMLElement, seletor: string): string | null {
  const elemento = raiz.querySelector(seletor);
  expect(elemento).not.toBeNull();
  return elemento?.getAttribute('aria-describedby') ?? null;
}

const COM_VIDEOCONFERENCIA: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  formaDaSessao: {
    forma: FormaDaSessaoDaBanca.VIDEOCONFERENCIA,
    enderecoInstitucional: 'https://exemplo.test/sala',
  },
};

describe('SessaoEDeclaracaoComponent: ids que descrevem os campos', () => {
  it('descreve o endereço pela ajuda do endereço e pelas recusas da forma', () => {
    const raiz = montar(COM_VIDEOCONFERENCIA);
    expect(descritoPor(raiz, '#banca-endereco')).toBe('banca-ajuda-endereco banca-recusas-forma');
  });

  it('descreve a data de liberação pela ajuda, pelo erro e pelas recusas dela, nessa ordem', () => {
    const raiz = montar(COM_VIDEOCONFERENCIA);
    expect(descritoPor(raiz, '#banca-liberacao')).toBe(
      'banca-ajuda-liberacao banca-erro-liberacao banca-recusas-liberacao',
    );
  });
});
