import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { ModalidadesDaConvocacaoComponent } from './modalidades-da-convocacao.component';

function montar(valor: readonly string[] | undefined, descricaoDasRecusas?: string): HTMLElement {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ModalidadesApi,
        useValue: {
          listar: () =>
            of({
              ok: true,
              data: [{ codigo: 'A', nome: 'Primeira' }],
              status: 200,
              headers: new HttpHeaders(),
            }),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ModalidadesDaConvocacaoComponent);
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('valor', valor);
  if (descricaoDasRecusas !== undefined)
    tela.componentRef.setInput('descricaoDasRecusas', descricaoDasRecusas);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

function descritoPor(raiz: HTMLElement, seletor: string): string | null {
  const elemento = raiz.querySelector(seletor);
  expect(elemento).not.toBeNull();
  return elemento?.getAttribute('aria-describedby') ?? null;
}

describe('ModalidadesDaConvocacaoComponent: ids que descrevem os grupos', () => {
  it('descreve o grupo só pela ajuda quando não há recusas a citar', () => {
    const raiz = montar(undefined);
    expect(descritoPor(raiz, 'fieldset')).toBe('banca-ajuda-modalidades');
  });

  it('descreve o grupo pela ajuda e depois pelas recusas recebidas', () => {
    const raiz = montar(undefined, 'banca-recusas-modalidades');
    expect(descritoPor(raiz, 'fieldset')).toBe('banca-ajuda-modalidades banca-recusas-modalidades');
  });

  it('descreve as modalidades marcadas pela ajuda e pelo erro, sem recusas a citar', () => {
    const raiz = montar(['A']);
    expect(descritoPor(raiz, 'fieldset fieldset')).toBe(
      'banca-ajuda-modalidades banca-erro-modalidades',
    );
  });

  it('descreve as modalidades marcadas pela ajuda, pelo erro e pelas recusas, nessa ordem', () => {
    const raiz = montar(['A'], 'banca-recusas-modalidades');
    expect(descritoPor(raiz, 'fieldset fieldset')).toBe(
      'banca-ajuda-modalidades banca-erro-modalidades banca-recusas-modalidades',
    );
  });
});
