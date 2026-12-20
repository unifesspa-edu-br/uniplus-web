import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogoDasEscolhasDoPrazoDeEmissao } from '../../cronograma/catalogos/catalogo-das-escolhas-do-prazo-de-emissao.service';
import { CatalogoDasUnidadesDoPrazoDeEmissao } from '../../cronograma/catalogos/catalogo-das-unidades-do-prazo-de-emissao.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from '../../cronograma/catalogos/catalogo-dos-efeitos-na-analise-do-documento.service';
import { CatalogoDosTiposDaDataDeReferencia } from '../../cronograma/catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { PrazoDeEmissaoComponent } from './prazo-de-emissao.component';

function catalogo(propriedade: string, falhou = true) {
  return {
    carregar: vi.fn(),
    repetir: vi.fn(),
    erro: signal(falhou ? 'Falha na leitura.' : null),
    situacao: signal(falhou ? 'falhou' : 'pronto'),
    [propriedade]: signal([{ codigo: 'COM_PRAZO', rotulo: 'Com prazo' }]),
  };
}

const exigencia = {
  prazoDeEmissao: {
    escolha: 'COM_PRAZO',
    valor: 30,
    unidade: 'DIAS',
    referencia: null,
    efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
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
  const escolhas = catalogo('escolhasDoPrazoDeEmissao');
  const unidades = catalogo('unidadesDoPrazoDeEmissao');
  const efeitos = catalogo('efeitosNaAnaliseDoDocumento');
  TestBed.configureTestingModule({
    providers: [
      ...provedoresComuns,
      { provide: CatalogoDasEscolhasDoPrazoDeEmissao, useValue: escolhas },
      { provide: CatalogoDasUnidadesDoPrazoDeEmissao, useValue: unidades },
      { provide: CatalogoDosEfeitosNaAnaliseDoDocumento, useValue: efeitos },
    ],
  });
  return [escolhas, unidades, efeitos];
}

function montar(desabilitado: boolean) {
  const catalogos = configurarCatalogos();
  const tela = TestBed.createComponent(PrazoDeEmissaoComponent);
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
      'input[type=radio][name="campo-escolha"], #campo-valor, #campo-unidade, #campo-efeito',
    ),
  ];
}

describe('motivo no prazo de emissão', () => {
  it('mantém as três tentativas acessíveis e protegidas com edição parada', () => {
    const { elemento, catalogos } = montar(true);
    const tentativas = elemento.querySelectorAll<HTMLButtonElement>(
      'ui-falha-de-leitura-do-campo button',
    );
    expect(tentativas).toHaveLength(3);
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
    expect(campos).toHaveLength(4);
    expect(campos.every((campo) => campo.disabled)).toBe(true);
  });

  it('libera os controles e as três tentativas com edição liberada', () => {
    const { elemento, catalogos } = montar(false);
    const campos = controles(elemento);
    expect(campos).toHaveLength(4);
    expect(campos.every((campo) => !campo.disabled)).toBe(true);
    const tentativas = elemento.querySelectorAll<HTMLButtonElement>(
      'ui-falha-de-leitura-do-campo button',
    );
    expect(tentativas).toHaveLength(3);
    tentativas.forEach((tentativa, indice) => {
      expect(tentativa.getAttribute('aria-disabled')).toBeNull();
      expect(tentativa.getAttribute('aria-describedby')).toBeNull();
      tentativa.click();
      expect(catalogos[indice].repetir).toHaveBeenCalledOnce();
    });
  });
});
