import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  comEscopoPeloCodigo,
  dadoComOperadores,
  OrigemDadoCodigo,
  TipoDoDadoCodigo,
  FonteValoresDadoCodigo,
} from '@uniplus/shared-data/configuracao';
import { dado } from './dado-do-catalogo.testing';
import { ModeloFormularioDocumentosComponent } from './modelo-formulario-documentos.component';

const conteudo = {
  titulo: 'Inscrição',
  paginas: [],
  itens: [],
  termos: [],
  pressupostos: [],
  grupos: [],
  documentosExigidos: [],
};

describe('ModeloFormularioDocumentosComponent', () => {
  let fixture: ComponentFixture<ModeloFormularioDocumentosComponent>;
  let componente: ModeloFormularioDocumentosComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ModeloFormularioDocumentosComponent] });
    fixture = TestBed.createComponent(ModeloFormularioDocumentosComponent);
    componente = fixture.componentInstance;
    const entradas: Record<string, unknown> = {
      conteudo,
      dados: [],
      modalidades: { codigos: [], rotulos: new Map() },
      fases: [],
      tiposDeDocumento: [],
      consequencias: [],
      recusas: { porDocumento: new Map(), gerais: [] },
      somenteLeitura: false,
      comMunicipios: false,
    };
    for (const [nome, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nome, valor);
    }
    fixture.detectChanges();
  });

  it('sem termos no conteúdo, não há documentos exigidos nem dados citáveis', () => {
    expect(componente.documentosExigidos()).toEqual([]);
    expect(componente.dadosCitaveis().size).toBe(0);
  });

  it('um conteúdo sem a lista de documentos conta como sem documentos exigidos', () => {
    fixture.componentRef.setInput('conteudo', { ...conteudo, documentosExigidos: undefined });

    expect(componente.documentosExigidos()).toEqual([]);
  });
  it('oferece a modalidade e seus rótulos nas condições dos documentos', () => {
    const catalogo = dado('MODALIDADE');
    fixture.componentRef.setInput(
      'dados',
      comEscopoPeloCodigo([
        dadoComOperadores({
          ...catalogo,
          dado: {
            ...catalogo.dado,
            binding: 'REGRA_DE_CALCULO:MODALIDADE',
            origem: { codigo: OrigemDadoCodigo.CALCULADO, rotulo: 'Calculado' },
            dominio: { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' },
            fonteValores: { codigo: FonteValoresDadoCodigo.MODALIDADE, rotulo: 'Modalidade' },
          },
        }),
      ]),
    );
    fixture.componentRef.setInput('modalidades', {
      codigos: ['AC'],
      rotulos: new Map([['AC', 'AC — Ampla concorrência']]),
    });
    expect(
      componente
        .dadosDosDocumentos()
        .find((dado) => dado.codigo === 'MODALIDADE')
        ?.rotulos?.get('AC'),
    ).toBe('AC — Ampla concorrência');
  });
});
