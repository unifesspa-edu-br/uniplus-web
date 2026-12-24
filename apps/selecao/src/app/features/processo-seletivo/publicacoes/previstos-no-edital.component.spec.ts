import { TestBed } from '@angular/core/testing';
import type {
  ProdutoPrevistoDto,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { PrevistosNoEditalComponent } from './previstos-no-edital.component';
import { item, previstos } from './publicacoes-do-processo.page.testing';

type CodigoDoPapel = NonNullable<ProdutoPrevistoDto['papel']>['codigo'];

function montar(consulta: ProdutosPrevistosDoProcessoDto) {
  const fixture = TestBed.createComponent(PrevistosNoEditalComponent);
  fixture.componentRef.setInput('previstos', {
    consulta,
    camposDeDivulgacao: [],
    nomeDaFase: (codigo: string) => codigo,
  });
  fixture.componentRef.setInput('podeAbrir', true);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PrevistosNoEditalComponent — papel do resultado', () => {
  it.each([
    ['PRELIMINAR', 'Resultado Preliminar'],
    ['DEFINITIVO', 'Resultado Definitivo'],
  ])('mostra na linha o papel %s', (codigo, texto) => {
    const papel = { codigo: codigo as CodigoDoPapel, rotulo: codigo };

    const el = montar(previstos(item('resultado', { papel })));

    expect(el.querySelector('tbody .previstos__detalhe')?.textContent?.trim()).toBe(texto);
  });
});
