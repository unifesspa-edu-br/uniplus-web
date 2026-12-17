import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogosDeDistribuicao } from '../../vagas/catalogos-de-distribuicao.service';
import { distribuicao } from '../../vagas/distribuicao-de-vagas.testing';
import { OfertasForaDoPadraoNaRevisaoComponent } from './ofertas-fora-do-padrao.component';

describe('referências demográficas na revisão', () => {
  it('distingue referências do mesmo censo e identificadores fora do catálogo', async () => {
    const referencias = [
      {
        id: 'ref-1',
        censoReferencia: 2022,
        ppiPercentual: 10,
        quilombolaPercentual: 2,
        pcdPercentual: 3,
      },
      {
        id: 'ref-2',
        censoReferencia: 2022,
        ppiPercentual: 20,
        quilombolaPercentual: 2,
        pcdPercentual: 3,
      },
    ];
    const ofertas = [
      distribuicao({ ofertaCursoId: 'a', referenciaReservaDemograficaId: 'ref-1' }),
      distribuicao({ ofertaCursoId: 'b', propria: true, referenciaReservaDemograficaId: 'ref-2' }),
      distribuicao({ ofertaCursoId: 'c', propria: true, referenciaReservaDemograficaId: 'fora-1' }),
      distribuicao({ ofertaCursoId: 'd', propria: true, referenciaReservaDemograficaId: 'fora-2' }),
    ];
    await TestBed.configureTestingModule({
      imports: [OfertasForaDoPadraoNaRevisaoComponent],
      providers: [
        { provide: ProcessoSeletivoStore, useValue: { draft: signal({ vagas: { ofertas } }) } },
      ],
    })
      .overrideComponent(OfertasForaDoPadraoNaRevisaoComponent, {
        set: {
          providers: [
            {
              provide: CatalogosDeDistribuicao,
              useValue: {
                carregar: vi.fn(),
                referencias: signal(referencias),
                rotuloDaOfertaOuSemNome: (id: string) => id,
              },
            },
          ],
        },
      })
      .compileComponents();
    const fixture = TestBed.createComponent(OfertasForaDoPadraoNaRevisaoComponent);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('PPI 20%');
    expect(texto).toContain('PPI 10%');
    expect(texto).toContain('Referência gravada: fora-1');
    expect(texto).toContain('Referência gravada: fora-2');
  });
});
