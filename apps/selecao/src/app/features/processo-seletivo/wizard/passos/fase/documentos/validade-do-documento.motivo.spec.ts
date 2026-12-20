import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogoDasEscolhasDaValidade } from '../../cronograma/catalogos/catalogo-das-escolhas-da-validade.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from '../../cronograma/catalogos/catalogo-dos-efeitos-na-analise-do-documento.service';
import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { ValidadeDoDocumentoComponent } from './validade-do-documento.component';

function catalogo(propriedade: string, falhou = true) {
  return {
    carregar: vi.fn(),
    repetir: vi.fn(),
    erro: signal(falhou ? 'Falha na leitura.' : null),
    situacao: signal(falhou ? 'falhou' : 'pronto'),
    [propriedade]: signal([{ codigo: 'EXIGE_DOCUMENTO_VALIDO', rotulo: 'Exige validade' }]),
  };
}

const exigencia = {
  validade: {
    escolha: 'EXIGE_DOCUMENTO_VALIDO',
    referencia: null,
    efeitoDoVencimento: null,
  },
};

const provedoresComuns = [
  RecusasDasExigencias,
  {
    provide: ExigenciasDaFaseStore,
    useValue: { exigenciaDoDocumento: () => exigencia, escreverExigencia: vi.fn() },
  },
  {
    provide: CatalogoDosTiposDaDataDeReferencia,
    useValue: catalogo('tiposDaDataDeReferencia', false),
  },
  { provide: FormularioDoCronograma, useValue: { linhaDoTempo: signal([]) } },
];

function configurarCatalogos() {
  const escolhas = catalogo('escolhasDaValidade');
  const efeitos = catalogo('efeitosNaAnaliseDoDocumento');
  TestBed.configureTestingModule({
    providers: [
      ...provedoresComuns,
      { provide: CatalogoDasEscolhasDaValidade, useValue: escolhas },
      { provide: CatalogoDosEfeitosNaAnaliseDoDocumento, useValue: efeitos },
    ],
  });
  return [escolhas, efeitos];
}

function montar(desabilitado: boolean) {
  const catalogos = configurarCatalogos();
  const tela = TestBed.createComponent(ValidadeDoDocumentoComponent);
  tela.componentRef.setInput('documentoId', 'documento');
  tela.componentRef.setInput('idBase', 'campo');
  tela.componentRef.setInput('desabilitado', desabilitado);
  tela.componentRef.setInput('idDoMotivo', 'motivo');
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  return { elemento, catalogos };
}

function controles(elemento: HTMLElement) {
  return [
    ...elemento.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      'input[type=radio][name="campo-escolha"], #campo-efeito',
    ),
  ];
}

describe('motivo na validade do documento', () => {
  it('mantém as duas tentativas acessíveis e protegidas com edição parada', () => {
    const { elemento, catalogos } = montar(true);
    const tentativas = elemento.querySelectorAll<HTMLButtonElement>(
      'ui-falha-de-leitura-do-campo button',
    );
    expect(tentativas).toHaveLength(2);
    tentativas.forEach((tentativa, indice) => {
      expect(tentativa.getAttribute('aria-disabled')).toBe('true');
      expect(tentativa.disabled).toBe(false);
      expect(tentativa.closest('fieldset:disabled')).toBeNull();
      expect(tentativa.getAttribute('aria-describedby')).toBe('motivo');
      tentativa.click();
      expect(catalogos[indice].repetir).not.toHaveBeenCalled();
    });
  });

  it('mantém os controles parados com edição parada', () => {
    const campos = controles(montar(true).elemento);
    expect(campos).toHaveLength(2);
    expect(campos.every((campo) => campo.disabled)).toBe(true);
  });

  it('libera os controles e as duas tentativas com edição liberada', () => {
    const { elemento, catalogos } = montar(false);
    const campos = controles(elemento);
    expect(campos).toHaveLength(2);
    expect(campos.every((campo) => !campo.disabled)).toBe(true);
    const tentativas = elemento.querySelectorAll<HTMLButtonElement>(
      'ui-falha-de-leitura-do-campo button',
    );
    expect(tentativas).toHaveLength(2);
    tentativas.forEach((tentativa, indice) => {
      expect(tentativa.getAttribute('aria-disabled')).toBeNull();
      expect(tentativa.getAttribute('aria-describedby')).toBeNull();
      tentativa.click();
      expect(catalogos[indice].repetir).toHaveBeenCalledOnce();
    });
  });
});
