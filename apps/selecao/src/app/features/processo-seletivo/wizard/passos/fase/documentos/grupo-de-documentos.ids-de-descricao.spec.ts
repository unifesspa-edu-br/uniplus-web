import { TestBed } from '@angular/core/testing';
import { FormaDeComprovacaoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { regraDoRascunho } from '../../../shared/exigencias/exigencias.testing';
import { GrupoDeDocumentosComponent } from './grupo-de-documentos.component';

const GRUPO = regraDoRascunho({ forma: 'QUANTIDADE_MINIMA_DE_ITENS', quantidadeMinima: 1 });

function montar() {
  const fixture = TestBed.createComponent(GrupoDeDocumentosComponent);
  fixture.componentRef.setInput('grupo', GRUPO);
  fixture.componentRef.setInput('itens', [
    { identificador: 'rg', nome: 'RG' },
    { identificador: 'cin', nome: 'CIN' },
  ]);
  fixture.componentRef.setInput('disponiveis', []);
  fixture.componentRef.setInput('formas', [
    { codigo: FormaDeComprovacaoCodigo.QUANTIDADE_MINIMA_DE_ITENS, rotulo: 'Quantidade escolhida' },
  ]);
  fixture.componentRef.setInput('situacao', 'pronto');
  fixture.detectChanges();
  return fixture;
}

function quantidade(fixture: ReturnType<typeof montar>): HTMLInputElement {
  return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    'input[type=number]',
  ) as HTMLInputElement;
}

describe('GrupoDeDocumentosComponent: ids que descrevem a quantidade mínima', () => {
  const identificador = GRUPO.identificadorNoRascunho;

  it('cita só a ajuda quando a quantidade serve e não há recusa', () => {
    const fixture = montar();
    expect(quantidade(fixture).getAttribute('aria-describedby')).toBe(`ajuda-${identificador}`);
  });

  it('cita a ajuda e depois o erro quando a quantidade passa dos itens', () => {
    const fixture = montar();
    const campo = quantidade(fixture);
    campo.value = '3';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe(
      `ajuda-${identificador} erro-${identificador}`,
    );
  });

  it('cita a ajuda e depois as recusas quando o servidor recusa a quantidade', () => {
    const fixture = montar();
    fixture.componentRef.setInput('recusasDaQuantidade', [
      { codigo: 'QUANTIDADE', mensagem: 'Corrija a quantidade.', pagina: null },
    ]);
    fixture.detectChanges();
    expect(quantidade(fixture).getAttribute('aria-describedby')).toBe(
      `ajuda-${identificador} recusas-${identificador}`,
    );
  });

  it('cita a ajuda, o erro e as recusas, nessa ordem', () => {
    const fixture = montar();
    fixture.componentRef.setInput('recusasDaQuantidade', [
      { codigo: 'QUANTIDADE', mensagem: 'Corrija a quantidade.', pagina: null },
    ]);
    const campo = quantidade(fixture);
    campo.value = '3';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(campo.getAttribute('aria-describedby')).toBe(
      `ajuda-${identificador} erro-${identificador} recusas-${identificador}`,
    );
  });
});
