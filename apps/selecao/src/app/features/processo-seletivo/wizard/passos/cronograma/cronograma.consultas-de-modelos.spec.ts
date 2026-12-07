import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { exigencia, regraDoRascunho } from '../../shared/exigencias/exigencias.testing';
import { contarConsultasDeModelos } from '../fase/documentos/modelos-documento.testing';
import { EditorDaExigenciaComponent } from '../fase/documentos/editor-da-exigencia.component';
import { TIPOS_DOCUMENTO } from '../fase/fase.testing';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';

function regraNaFase(faseCodigo: string) {
  const documento = exigencia({ faseCodigo, tipoDocumentoId: TIPOS_DOCUMENTO[0].id });
  return regraDoRascunho({ forma: 'DOCUMENTO', documento });
}

function preparar(tela: ContextoDoCronograma): string[] {
  TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set(TIPOS_DOCUMENTO);
  tela.comFases(ID_AVALIACAO, ID_INSCRICAO);
  const regras = tela.store.draft().cronograma.fases.map((fase) => regraNaFase(fase.codigo));
  tela.store.patchSection('documentos', { emTodasAsFases: [], regrasDeComprovacao: regras });
  tela.detectar();
  return regras.map((regra) => regra.identificadorNoRascunho);
}

function alternarDocumento(tela: ContextoDoCronograma, indice: number): void {
  const botoes = tela.nativo.querySelectorAll<HTMLButtonElement>('.doc-conferencia__alternar');
  expect(botoes[indice]).toBeTruthy();
  botoes[indice].click();
  tela.detectar();
}

function consultas(tela: ContextoDoCronograma): number {
  return contarConsultasDeModelos(tela.controller);
}

function alterarCampos(tela: ContextoDoCronograma, id: string): void {
  const editor = tela.elementoDaTela.query(By.directive(EditorDaExigenciaComponent))
    .componentInstance as EditorDaExigenciaComponent;
  editor.escolherObrigatoriedade(id, 'nao');
  tela.detectar();
  expect(consultas(tela)).toBe(0);
  tela.cronograma.fases.at(0).controls.fim.setValue('2026-03-11T18:00');
  tela.detectar();
  expect(consultas(tela)).toBe(0);
}

function reabrirDocumentoEFase(tela: ContextoDoCronograma): void {
  alternarDocumento(tela, 0);
  expect(consultas(tela)).toBe(0);
  alternarDocumento(tela, 0);
  expect(consultas(tela)).toBe(1);
  tela.expansao.alternarFase(0);
  tela.detectar();
  expect(consultas(tela)).toBe(0);
  tela.expansao.alternarFase(0);
  tela.detectar();
  expect(consultas(tela)).toBe(0);
  // Recolher a fase destrói seus documentos; abrir o documento recria o editor.
  alternarDocumento(tela, 0);
  expect(consultas(tela)).toBe(1);
}

function abrirOutraFase(tela: ContextoDoCronograma): void {
  tela.expansao.abrirFases([1]);
  tela.detectar();
  expect(consultas(tela)).toBe(0);
  alternarDocumento(tela, 1);
  expect(consultas(tela)).toBe(1);
  expect(tela.elementoDaTela.queryAll(By.directive(EditorDaExigenciaComponent))).toHaveLength(2);
}

function publicar(tela: ContextoDoCronograma): void {
  tela.store.remoteSnapshot.set({
    id: 'processo-publicado',
    situacao: {
      codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
    },
  } as unknown as ProcessoSeletivoDto);
  tela.expansao.abrirFases([0, 1]);
  tela.detectar();
}

async function responderPublicacao(tela: ContextoDoCronograma): Promise<void> {
  await Promise.resolve();
  const pedidos = tela.controller.match((pedido) =>
    pedido.url.endsWith('/api/selecao/certames/processo-publicado'),
  );
  expect(pedidos).toHaveLength(1);
  pedidos.forEach((pedido) =>
    pedido.flush({ documentosExigidos: [{ rotulo: 'CPF', modelo: null }] }),
  );
  await Promise.resolve();
  tela.detectar();
}

describe('Consultas aos modelos dentro do cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((montada) => {
    tela = montada;
  });

  it('consulta somente ao criar editores nas fases', () => {
    const [id] = preparar(tela);
    expect(consultas(tela)).toBe(0);
    tela.expansao.abrirFases([0]);
    tela.detectar();
    expect(consultas(tela)).toBe(0);
    alternarDocumento(tela, 0);
    expect(consultas(tela)).toBe(1);
    alterarCampos(tela, id);
    reabrirDocumentoEFase(tela);
    abrirOutraFase(tela);
  });

  it('não consulta modelos no processo publicado', async () => {
    preparar(tela);
    publicar(tela);
    await responderPublicacao(tela);
    expect(tela.nativo.textContent).toContain('Não foi possível identificar o modelo guardado');
    expect(tela.nativo.querySelectorAll('sel-modelo-ativo')).toHaveLength(0);
    expect(consultas(tela)).toBe(0);
  });
});
