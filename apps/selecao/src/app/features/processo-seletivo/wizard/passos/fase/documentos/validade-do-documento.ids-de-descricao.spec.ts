import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { CatalogoDasEscolhasDaValidade } from '../../cronograma/catalogos/catalogo-das-escolhas-da-validade.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from '../../cronograma/catalogos/catalogo-dos-efeitos-na-analise-do-documento.service';
import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { ValidadeDoDocumentoComponent } from './validade-do-documento.component';

function catalogo(propriedade: string) {
  return {
    carregar: vi.fn(),
    repetir: vi.fn(),
    erro: signal(null),
    situacao: signal('pronto'),
    [propriedade]: signal([]),
  };
}

function montar() {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ExigenciasDaFaseStore,
        useValue: {
          exigenciaDoDocumento: () => ({
            validade: {
              escolha: 'EXIGE_DOCUMENTO_VALIDO',
              referencia: null,
              efeitoDoVencimento: 'RECUSAR_DOCUMENTO',
            },
          }),
          escreverExigencia: vi.fn(),
        },
      },
      { provide: CatalogoDasEscolhasDaValidade, useValue: catalogo('escolhasDaValidade') },
      {
        provide: CatalogoDosEfeitosNaAnaliseDoDocumento,
        useValue: catalogo('efeitosNaAnaliseDoDocumento'),
      },
      {
        provide: CatalogoDosTiposDaDataDeReferencia,
        useValue: catalogo('tiposDaDataDeReferencia'),
      },
      { provide: FormularioDoCronograma, useValue: { linhaDoTempo: signal([]) } },
    ],
  });
  const tela = TestBed.createComponent(ValidadeDoDocumentoComponent);
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('idBase', 'campo');
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('ValidadeDoDocumentoComponent: ids que descrevem os campos', () => {
  it('descreve o grupo da escolha pela ajuda e pelo bloco das recusas, nessa ordem', () => {
    const elemento = montar();
    expect(elemento.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(
      'campo-ajuda campo-escolha-recusas',
    );
  });
});
