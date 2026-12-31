import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { TituloDoAvisoPipe } from './titulo-do-aviso.pipe';

const DA_TELA = 'Não foi possível salvar';

@Component({
  imports: [TituloDoAvisoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() | tituloDoAviso: 'Não foi possível salvar' }}`,
})
class AnfitriaoComponent {
  readonly texto = input<string | readonly string[] | null>(null);
}

describe('tituloDoAviso', () => {
  it.each([
    ['falta de resposta', MENSAGEM_SEM_RESPOSTA, 'Sem resposta do servidor'],
    ['recusa da API', 'O código já existe.', DA_TELA],
    ['nenhum texto', null, DA_TELA],
    ['texto vazio', '', DA_TELA],
    ['lista vazia', [], DA_TELA],
    ['lista só com a falta de resposta', [MENSAGEM_SEM_RESPOSTA], 'Sem resposta do servidor'],
    ['lista com recusa e falta de resposta', ['Item recusado.', MENSAGEM_SEM_RESPOSTA], DA_TELA],
  ])('%s', (_caso, texto, esperado) => {
    const fixture = TestBed.createComponent(AnfitriaoComponent);
    fixture.componentRef.setInput('texto', texto);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe(esperado);
  });
});
