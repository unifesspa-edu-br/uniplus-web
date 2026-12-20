import axe from 'axe-core';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { ProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';
import { CATALOGO } from './pagamento.testing';

describe('Pagamento: acessibilidade', () => {
  beforeEach(async () => {
    await configurarPagina();
    TestBed.overrideProvider(ProcessosSeletivosApi, {
      useValue: { listarFundamentosIsencao: () => of(apiOk(CATALOGO, 200, new HttpHeaders())) },
    });
  });

  it.each([
    ['livre', false],
    ['com ação em andamento', true],
  ])('não apresenta violações no estado %s', async (_estado, salvando) => {
    const { fixture, store } = montarPagina();
    store.patchObjectSection('pagamento', { cobra: true, valor: '10', fundamentos: [] });
    store.goTo(2);
    store.salvando.set(salvando);
    fixture.detectChanges();
    const passo = (fixture.nativeElement as HTMLElement).querySelector(
      'sel-step-pagamento',
    ) as HTMLElement;
    expect(passo.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(0);
    document.body.append(fixture.nativeElement);
    const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
    fixture.nativeElement.remove();
    expect(resultado.violations).toEqual([]);
  });
});
