import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ComposicaoDaBancaComponent } from './composicao-da-banca.component';

function montar(banca: DocumentoDaConfiguracaoBanca): HTMLElement {
  TestBed.configureTestingModule({
    imports: [ComposicaoDaBancaComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: ModalidadesApi,
        useValue: {
          listar: () => of({ ok: true, data: [], status: 200, headers: new HttpHeaders() }),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ComposicaoDaBancaComponent);
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

function descritoPor(raiz: HTMLElement, seletor: string): string | null {
  const elemento = raiz.querySelector(seletor);
  expect(elemento).not.toBeNull();
  return elemento?.getAttribute('aria-describedby') ?? null;
}

const COM_NUMERO_EXATO: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  regraDeDeliberacao: { integrantes: 3 },
};

const COM_FAIXA: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  regraDeDeliberacao: { faixaDeIntegrantes: { minimo: 2, maximo: 4 } },
};

describe('ComposicaoDaBancaComponent: ids que descrevem os campos', () => {
  it('descreve o grupo da composição pela ajuda e pelas recusas da composição', () => {
    const raiz = montar(COM_NUMERO_EXATO);
    expect(descritoPor(raiz, 'fieldset')).toBe('banca-ajuda banca-recusas-composicao');
  });

  it('descreve o número exato pelo erro dele e pelas recusas da composição', () => {
    const raiz = montar(COM_NUMERO_EXATO);
    expect(descritoPor(raiz, '#banca-exato')).toBe('banca-erro-exato banca-recusas-composicao');
  });

  it('descreve o mínimo e o máximo da faixa pelo erro de cada um e pelas recusas da composição', () => {
    const raiz = montar(COM_FAIXA);
    expect(descritoPor(raiz, '#banca-minimo')).toBe('banca-erro-minimo banca-recusas-composicao');
    expect(descritoPor(raiz, '#banca-maximo')).toBe('banca-erro-maximo banca-recusas-composicao');
  });

  it('descreve o limite de cadastros pelo erro dele e pelas recusas do limite', () => {
    const raiz = montar(COM_NUMERO_EXATO);
    expect(descritoPor(raiz, '#banca-limite')).toBe('banca-erro-limite banca-recusas-limite');
  });

  it('descreve a forma de atribuição pela ajuda e pelas recusas da atribuição', () => {
    const raiz = montar(COM_NUMERO_EXATO);
    expect(descritoPor(raiz, '#banca-atribuicao')).toBe(
      'banca-ajuda-atribuicao banca-recusas-atribuicao',
    );
  });
});
