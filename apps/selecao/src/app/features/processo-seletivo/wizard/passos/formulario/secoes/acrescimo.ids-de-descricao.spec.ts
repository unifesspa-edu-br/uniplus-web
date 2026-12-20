import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { AcrescimoDeFormularioComponent } from './acrescimo.component';

function montar() {
  TestBed.configureTestingModule({ providers: [ProcessoSeletivoStore] });
  TestBed.inject(ProcessoSeletivoStore).processoSeletivoId.set('processo-1');
  const tela = TestBed.createComponent(AcrescimoDeFormularioComponent);
  tela.componentRef.setInput('fases', []);
  tela.componentRef.setInput('modelos', []);
  tela.componentRef.setInput('codigosEmUso', ['INSCRICAO']);
  tela.detectChanges();
  return tela;
}

function campoDoCodigo(tela: ReturnType<typeof montar>): HTMLInputElement {
  const campo = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    '#form-novo-codigo',
  );
  expect(campo).not.toBeNull();
  return campo as HTMLInputElement;
}

describe('AcrescimoDeFormularioComponent: ids que descrevem o campo do código', () => {
  it('cita só a ajuda do código antes de digitar', () => {
    const tela = montar();
    expect(campoDoCodigo(tela).getAttribute('aria-describedby')).toBe('form-novo-codigo-ajuda');
  });

  it('cita a ajuda e depois o erro quando o código digitado é recusado', () => {
    const tela = montar();
    const campo = campoDoCodigo(tela);
    campo.value = '1x';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'form-novo-codigo-ajuda form-novo-codigo-erro',
    );
  });

  it('volta a citar só a ajuda quando o código passa a valer', () => {
    const tela = montar();
    const campo = campoDoCodigo(tela);
    campo.value = '1x';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    campo.value = 'LAUDO';
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe('form-novo-codigo-ajuda');
  });
});
