import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { ReferenciaDeDataComponent } from './referencia-de-data.component';

function montar(tipo: string) {
  TestBed.configureTestingModule({
    providers: [
      RecusasDasExigencias,
      {
        provide: CatalogoDosTiposDaDataDeReferencia,
        useValue: {
          carregar: vi.fn(),
          repetir: vi.fn(),
          erro: signal(null),
          situacao: signal('pronto'),
          tiposDaDataDeReferencia: signal([
            { codigo: 'DATA_ESPECIFICA', rotulo: 'Data específica' },
          ]),
        },
      },
      { provide: FormularioDoCronograma, useValue: { linhaDoTempo: signal([]) } },
    ],
  });
  const tela = TestBed.createComponent(ReferenciaDeDataComponent);
  tela.componentRef.setInput('referencia', { tipo, data: null, faseCodigo: null });
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('caminho', 'documento.requisitos.validade.referencia');
  tela.componentRef.setInput('idBase', 'referencia');
  tela.detectChanges();
  return (tela.nativeElement as HTMLElement).querySelector('#referencia-tipo');
}

describe('ReferenciaDeDataComponent: ids que descrevem o tipo da referência', () => {
  it('cita só o bloco das recusas fora do fim das inscrições', () => {
    expect(montar('DATA_ESPECIFICA')?.getAttribute('aria-describedby')).toBe(
      'referencia-tipo-recusas',
    );
  });

  it('cita o bloco das recusas e depois a ajuda no fim das inscrições', () => {
    expect(montar('FIM_DAS_INSCRICOES')?.getAttribute('aria-describedby')).toBe(
      'referencia-tipo-recusas referencia-tipo-ajuda',
    );
  });
});
