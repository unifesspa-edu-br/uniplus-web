import type { TipoRestricaoValorCodigo } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { conteudo, item } from '../editor-de-formulario.testing';
import { distribuirRecusas } from '../modelo/recusas';
import { OpcoesDoDocumentoComponent } from './opcoes-do-documento';

const valores = [
  'RG',
  'CIN',
  'CNH',
  'CARTEIRA_DE_TRABALHO',
  'CARTEIRA_DE_CONSELHO_PROFISSIONAL',
  'PASSAPORTE',
  'IDENTIDADE_FUNCIONAL',
  'IDENTIDADE_MILITAR',
];
const rotulos = new Map(valores.map((valor) => [valor, `Documento ${valor}`]));
const codigo: `${TipoRestricaoValorCodigo}` = 'OPCOES_PERMITIDAS';
const documento = item('DOCUMENTO_IDENTIFICACAO', 0);
const nomesForaDoCatalogo = [
  'Documento fora da lista atual (código DESCONHECIDO)',
  'Documento fora da lista atual (código OUTRO)',
];

const documentoComValores = (selecionados: readonly string[]) => ({
  ...documento,
  regras: {
    ...documento.regras,
    restricoes: [{ tipo: codigo, entradas: [{ quando: null, valores: selecionados }] }],
  },
});

describe('Opções do documento de identificação', () => {
  const preparar = (atualizarInput = true) => {
    const fixture = TestBed.createComponent(OpcoesDoDocumentoComponent);
    fixture.componentRef.setInput('item', documento);
    fixture.componentRef.setInput('valores', valores);
    fixture.componentRef.setInput('rotulos', rotulos);
    fixture.componentRef.setInput('idBase', 'documento');
    if (atualizarInput) {
      fixture.componentInstance.itemChange.subscribe((novo) =>
        fixture.componentRef.setInput('item', novo),
      );
    }
    fixture.detectChanges();
    return fixture;
  };
  beforeEach(() => TestBed.configureTestingModule({}));

  it('desabilita as caixas e associa a instrução quando o catálogo está indisponível', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('item', documentoComValores(['RG']));
    fixture.componentRef.setInput('valores', null);
    fixture.detectChanges();
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    expect([...grupo.querySelectorAll('input')].map((caixa) => caixa.disabled)).toEqual([true]);
    expect(grupo.getAttribute('aria-describedby')).toBe(
      'documento-instrucao documento-indisponivel',
    );
    expect(grupo.querySelector('#documento-indisponivel')?.textContent?.trim()).toBe(
      'Não foi possível carregar a lista de documentos. As opções não podem ser alteradas agora.',
    );
  });

  it('não valida seleção desconhecida sem restrição e com catálogo indisponível', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('valores', null);
    fixture.detectChanges();
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    expect([...grupo.querySelectorAll('input')]).toEqual([]);
    expect(grupo.querySelector('#documento-erro')).toBe(null);
    expect(grupo.getAttribute('aria-describedby')).toBe(
      'documento-instrucao documento-indisponivel',
    );
    expect(grupo.querySelector('#documento-indisponivel')?.textContent?.trim()).toBe(
      'Não foi possível carregar a lista de documentos. As opções não podem ser alteradas agora.',
    );
  });

  it('nomeia o grupo e associa a instrução completa', () => {
    const fixture = preparar();
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(
      'Opções do documento de identificação',
    );
    expect(grupo.getAttribute('aria-describedby')).toBe('documento-instrucao');
    expect(grupo.querySelector('#documento-instrucao')?.textContent?.trim()).toBe(
      'Marque os documentos que o candidato pode apresentar. Nesta seção, só estas opções podem ser alteradas.',
    );
  });

  function prepararRecusa() {
    const fixture = preparar();
    const enviado = { ...conteudo, itens: [documento] };
    fixture.componentRef.setInput(
      'recusas',
      distribuirRecusas([{ field: 'itens[0]', message: 'Documento recusado.' }], enviado),
    );
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
  }

  it('associa a recusa anunciada à descrição de cada caixa', () => {
    const grupo = prepararRecusa();
    const caixas = [...grupo.querySelectorAll('input')];
    expect(grupo.getAttribute('aria-describedby')).toBe('documento-instrucao documento-recusas');
    expect(caixas.map((caixa) => caixa.getAttribute('aria-invalid'))).toEqual(
      valores.map(() => 'true'),
    );
    expect(caixas.map((caixa) => caixa.getAttribute('aria-describedby'))).toEqual(
      valores.map(() => 'documento-instrucao documento-recusas'),
    );
    expect(grupo.querySelector('[role=alert] #documento-recusas')?.textContent?.trim()).toBe(
      'Documento recusado.',
    );
  });

  it('sem restrição apresenta as oito opções do catálogo marcadas', () => {
    const fixture = preparar();
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    const caixas = [...grupo.querySelectorAll('input')];
    const nomes = [...fixture.nativeElement.querySelectorAll('label')].map((rotulo) =>
      rotulo.textContent?.trim(),
    );
    expect(caixas.map((caixa) => caixa.checked)).toEqual(valores.map(() => true));
    expect(nomes).toEqual(valores.map((valor) => `Documento ${valor}`));
  });

  it('usa caixas nativas alcançáveis no grupo identificado', () => {
    const fixture = preparar();
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(
      'Opções do documento de identificação',
    );
    expect(
      [...grupo.querySelectorAll('input')].map((caixa) => [caixa.type, caixa.tabIndex]),
    ).toEqual(valores.map(() => ['checkbox', 0]));
  });

  it('desmarcar grava os demais valores na ordem do catálogo', () => {
    const fixture = preparar();
    const emitidos: (typeof documento)[] = [];
    fixture.componentInstance.itemChange.subscribe((novo) => emitidos.push(novo));
    (fixture.nativeElement.querySelector('input') as HTMLInputElement).click();
    expect(emitidos).toEqual([documentoComValores(valores.slice(1))]);
  });

  it('preserva desmarcações consecutivas antes da atualização do input', () => {
    const fixture = preparar(false);
    const emitidos: (typeof documento)[] = [];
    fixture.componentInstance.itemChange.subscribe((novo) => emitidos.push(novo));
    const caixas = [...fixture.nativeElement.querySelectorAll('input')] as HTMLInputElement[];
    for (const caixa of caixas.slice(3)) caixa.click();
    expect(emitidos.at(-1)).toEqual(documentoComValores(valores.slice(0, 3)));
  });

  function prepararOpcoesForaDoCatalogo() {
    const fixture = preparar();
    fixture.componentRef.setInput('item', documentoComValores(['RG', 'DESCONHECIDO', 'OUTRO']));
    fixture.detectChanges();
    return fixture;
  }

  it('distingue opções fora do catálogo e retira somente a segunda', () => {
    const fixture = prepararOpcoesForaDoCatalogo();
    const emitidos: (typeof documento)[] = [];
    fixture.componentInstance.itemChange.subscribe((novo) => emitidos.push(novo));
    const grupo = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    const rotulos = [...grupo.querySelectorAll('label')];
    expect(rotulos.slice(8).map((rotulo) => rotulo.textContent?.trim())).toEqual(
      nomesForaDoCatalogo,
    );
    grupo.querySelectorAll('input')[9].click();
    fixture.detectChanges();
    expect(grupo.querySelectorAll('label')[8].textContent?.trim()).toBe(nomesForaDoCatalogo[0]);
    expect(emitidos).toEqual([documentoComValores(['RG', 'DESCONHECIDO'])]);
  });

  it('preserva e permite retirar a opção ausente do catálogo', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('item', documentoComValores(['RG', 'DESCONHECIDO']));
    fixture.detectChanges();
    const emitidos: (typeof documento)[] = [];
    fixture.componentInstance.itemChange.subscribe((novo) => emitidos.push(novo));
    const caixas = [...fixture.nativeElement.querySelectorAll('input')] as HTMLInputElement[];
    expect(caixas[8].checked).toBe(true);
    caixas[0].click();
    fixture.detectChanges();
    caixas[8].click();
    expect(emitidos).toEqual([documentoComValores(['DESCONHECIDO']), documentoComValores([])]);
  });

  it('avisa imediatamente quando nenhuma opção está marcada', () => {
    const fixture = preparar();
    for (const caixa of [
      ...fixture.nativeElement.querySelectorAll('input'),
    ] as HTMLInputElement[]) {
      caixa.click();
      fixture.detectChanges();
    }
    expect(fixture.nativeElement.querySelector('#documento-erro')?.textContent?.trim()).toBe(
      'Escolha ao menos um valor permitido.',
    );
  });
});
