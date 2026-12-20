import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AreasDoDesempate } from './areas-do-desempate.service';
import { criterio } from './desempate.areas-enem.dados.testing';
import { OrdemDasAreasComponent } from './ordem-das-areas.component';

function montar(
  dica: string | null,
  recusa: string | null,
): ComponentFixture<OrdemDasAreasComponent> {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ProcessoSeletivoStore,
        useValue: { aceitaEdicao: () => true, emConsulta: () => false },
      },
      {
        provide: AreasDoDesempate,
        useValue: {
          situacaoDoQuadro: () => ({ tipo: 'lido' }),
          areasOferecidas: signal([{ codigo: 'MATEMATICA', rotulo: 'Matemática' }]),
          dicaDaOrigem: signal(dica),
          rotuloDaArea: (codigo: string) => codigo,
          semAreaAOferecer: () => 'Sem área',
        },
      },
    ],
  });
  const tela = TestBed.createComponent(OrdemDasAreasComponent);
  tela.componentRef.setInput('indice', 0);
  tela.componentRef.setInput('criterio', criterio(['REDACAO']));
  tela.componentRef.setInput('recusa', recusa);
  tela.detectChanges();
  return tela;
}

function descritoPor(tela: ComponentFixture<OrdemDasAreasComponent>, seletor: string) {
  const elemento = (tela.nativeElement as HTMLElement).querySelector(seletor);
  expect(elemento).not.toBeNull();
  return elemento?.getAttribute('aria-describedby') ?? null;
}

describe('OrdemDasAreasComponent: ids que descrevem a lista e o seletor', () => {
  it('não descreve a lista nem o seletor sem recusa e sem dica', () => {
    const tela = montar(null, null);
    expect(descritoPor(tela, 'ol')).toBeNull();
    expect(descritoPor(tela, '#desemp-area-nova-0')).toBeNull();
  });

  it('descreve a lista e o seletor só pela dica da origem', () => {
    const tela = montar('De onde vêm as áreas.', null);
    expect(descritoPor(tela, 'ol')).toBe('desemp-areas-dica-0');
    expect(descritoPor(tela, '#desemp-area-nova-0')).toBe('desemp-areas-dica-0');
  });

  it('descreve a lista e o seletor só pela recusa', () => {
    const tela = montar(null, 'Área recusada.');
    expect(descritoPor(tela, 'ol')).toBe('desemp-areas-erro-0');
    expect(descritoPor(tela, '#desemp-area-nova-0')).toBe('desemp-areas-erro-0');
  });

  it('descreve a lista e o seletor primeiro pela recusa e depois pela dica', () => {
    const tela = montar('De onde vêm as áreas.', 'Área recusada.');
    expect(descritoPor(tela, 'ol')).toBe('desemp-areas-erro-0 desemp-areas-dica-0');
    expect(descritoPor(tela, '#desemp-area-nova-0')).toBe(
      'desemp-areas-erro-0 desemp-areas-dica-0',
    );
  });
});
