import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { CatalogoDasEscolhasDoPrazoDeEmissao } from '../../cronograma/catalogos/catalogo-das-escolhas-do-prazo-de-emissao.service';
import { CatalogoDasUnidadesDoPrazoDeEmissao } from '../../cronograma/catalogos/catalogo-das-unidades-do-prazo-de-emissao.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from '../../cronograma/catalogos/catalogo-dos-efeitos-na-analise-do-documento.service';
import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { PrazoDeEmissaoComponent } from './prazo-de-emissao.component';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';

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
      RecusasDasExigencias,
      {
        provide: ExigenciasDaFaseStore,
        useValue: {
          exigenciaDoDocumento: () => ({
            prazoDeEmissao: {
              escolha: 'COM_PRAZO',
              valor: 30,
              unidade: 'DIAS',
              referencia: null,
              efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
            },
          }),
          escreverExigencia: vi.fn(),
        },
      },
      {
        provide: CatalogoDasEscolhasDoPrazoDeEmissao,
        useValue: catalogo('escolhasDoPrazoDeEmissao'),
      },
      {
        provide: CatalogoDasUnidadesDoPrazoDeEmissao,
        useValue: catalogo('unidadesDoPrazoDeEmissao'),
      },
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
  const tela = TestBed.createComponent(PrazoDeEmissaoComponent);
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('idBase', 'campo');
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('PrazoDeEmissaoComponent: ids que descrevem os campos', () => {
  it('descreve o grupo da escolha pela ajuda e pelo bloco das recusas, nessa ordem', () => {
    const elemento = montar();
    expect(elemento.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(
      'campo-ajuda campo-escolha-recusas',
    );
  });

  it('descreve o valor pelo bloco das recusas e depois pela ajuda', () => {
    const elemento = montar();
    expect(elemento.querySelector('#campo-valor')?.getAttribute('aria-describedby')).toBe(
      'campo-valor-recusas campo-valor-ajuda',
    );
  });
});
