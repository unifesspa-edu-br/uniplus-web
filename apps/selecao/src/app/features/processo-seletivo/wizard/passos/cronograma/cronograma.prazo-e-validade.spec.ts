import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { exigencia, regraDoRascunho } from '../../shared/exigencias/exigencias.testing';
import { TIPOS_DOCUMENTO } from '../fase/fase.testing';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { CatalogoDasEscolhasDoPrazoDeEmissao } from './catalogos/catalogo-das-escolhas-do-prazo-de-emissao.service';
import { CatalogoDasEscolhasDaValidade } from './catalogos/catalogo-das-escolhas-da-validade.service';
import { CatalogoDasUnidadesDoPrazoDeEmissao } from './catalogos/catalogo-das-unidades-do-prazo-de-emissao.service';
import { CatalogoDosTiposDaDataDeReferencia } from './catalogos/catalogo-dos-tipos-da-data-de-referencia.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from './catalogos/catalogo-dos-efeitos-na-analise-do-documento.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  ID_AVALIACAO,
  PROCESSO_ID,
  ROTA_FASES,
  FORMULARIO_NA_AVALIACAO,
  ROTA_PROCESSO,
  ROTA_DOCUMENTOS,
  PROCESSO_COM_ETAPA_GRAVADA,
  PROBLEM_JSON,
} from './cronograma.testing';

const opcao = (codigo: string) => ({ codigo, rotulo: codigo });

function preencherCatalogos(): void {
  TestBed.inject(CatalogoDasEscolhasDoPrazoDeEmissao).escolhasDoPrazoDeEmissao.set([
    opcao('COM_PRAZO'),
  ]);
  TestBed.inject(CatalogoDasEscolhasDaValidade).escolhasDaValidade.set([
    opcao('EXIGE_DOCUMENTO_VALIDO'),
  ]);
  TestBed.inject(CatalogoDasUnidadesDoPrazoDeEmissao).unidadesDoPrazoDeEmissao.set([opcao('DIAS')]);
  TestBed.inject(CatalogoDosTiposDaDataDeReferencia).tiposDaDataDeReferencia.set([
    opcao('DATA_DA_APRESENTACAO'),
  ]);
  TestBed.inject(CatalogoDosEfeitosNaAnaliseDoDocumento).efeitosNaAnaliseDoDocumento.set([
    opcao('RECUSAR_DOCUMENTO'),
  ]);
}

function mudar(elemento: HTMLElement, sufixo: string, valor?: string): void {
  const campo = elemento.querySelector<HTMLInputElement | HTMLSelectElement>(`[id$="${sufixo}"]`);
  if (!campo) throw new Error(`Campo não encontrado: ${sufixo}`);
  if (valor !== undefined) campo.value = valor;
  campo.dispatchEvent(
    new Event(campo instanceof HTMLInputElement && campo.type === 'number' ? 'input' : 'change'),
  );
}

function declararDocumento(tela: ContextoDoCronograma): string {
  const faseCodigo = tela.store.draft().cronograma.fases[0].codigo;
  const documento = exigencia({ faseCodigo, tipoDocumentoId: TIPOS_DOCUMENTO[0].id });
  const regra = regraDoRascunho({ forma: 'DOCUMENTO', documento });
  tela.store.patchSection('documentos', { emTodasAsFases: [], regrasDeComprovacao: [regra] });
  return regra.identificadorNoRascunho;
}

function abrirDocumento(tela: ContextoDoCronograma): string {
  tela.comFases(ID_AVALIACAO);
  TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set(TIPOS_DOCUMENTO);
  const identificador = declararDocumento(tela);
  tela.store.processoSeletivoId.set(PROCESSO_ID);
  tela.expansao.abrirFases([0]);
  tela.detectar();
  tela.nativo.querySelector<HTMLButtonElement>('.doc-conferencia__alternar')?.click();
  tela.detectar();
  preencherCatalogos();
  tela.detectar();
  return identificador;
}

function configurarPrazo(tela: ContextoDoCronograma, id: string): void {
  mudar(tela.nativo, `prazo-${id}-COM_PRAZO`);
  tela.detectar();
  TestBed.inject(CatalogoDosTiposDaDataDeReferencia).tiposDaDataDeReferencia.set([
    opcao('DATA_DA_APRESENTACAO'),
  ]);
  tela.detectar();
  mudar(tela.nativo, `-prazo-${id}-valor`, '30');
  mudar(tela.nativo, `-prazo-${id}-unidade`, 'DIAS');
  mudar(tela.nativo, `-prazo-${id}-referencia-tipo`, 'DATA_DA_APRESENTACAO');
  mudar(tela.nativo, `-prazo-${id}-efeito`, 'RECUSAR_DOCUMENTO');
}

function configurarValidade(tela: ContextoDoCronograma, id: string): void {
  mudar(tela.nativo, `validade-${id}-EXIGE_DOCUMENTO_VALIDO`);
  tela.detectar();
  mudar(tela.nativo, `-validade-${id}-referencia-tipo`, 'DATA_DA_APRESENTACAO');
  mudar(tela.nativo, `-validade-${id}-efeito`, 'RECUSAR_DOCUMENTO');
}

async function avancarGravacao(tela: ContextoDoCronograma): Promise<void> {
  tela.controller.expectOne(ROTA_FASES).flush(null, { status: 204, statusText: 'No Content' });
  await tela.proximoPasso();
  await tela.gravouEtapas();
  tela.controller.expectOne(ROTA_PROCESSO).flush({
    ...PROCESSO_COM_ETAPA_GRAVADA,
    cronogramaFases: [{ id: ID_AVALIACAO, codigo: 'AVALIACAO', tipoFase: {} }],
    formularios: [FORMULARIO_NA_AVALIACAO],
  });
  await tela.proximoPasso();
}

function conferirRecusa(tela: ContextoDoCronograma, seletor: HTMLSelectElement | null): void {
  expect(seletor?.parentElement?.textContent).toContain('Informe a data de referência.');
  expect(seletor?.getAttribute('aria-invalid')).toBe('true');
  expect(tela.expansao.faseExpandida(0)).toBe(true);
  expect(
    tela.nativo.querySelector('.doc-conferencia__alternar')?.getAttribute('aria-expanded'),
  ).toBe('true');
  const descricao = seletor?.getAttribute('aria-describedby');
  expect(descricao).toBeTruthy();
  const textoDaDescricao = descricao
    ?.split(' ')
    .map(
      (identificadorDaDescricao) => document.getElementById(identificadorDaDescricao)?.textContent,
    )
    .join(' ');
  expect(textoDaDescricao).toContain('Informe a data de referência.');
  expect(textoDaDescricao).toContain('data_de_referencia_do_documento.ausente');
  expect(document.activeElement).not.toBe(seletor);
}

const REQUISITOS_CONFIGURADOS = {
  prazoDeEmissao: {
    escolha: 'COM_PRAZO',
    valor: 30,
    unidade: 'DIAS',
    referencia: { tipo: 'DATA_DA_APRESENTACAO' },
    efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
  },
  validade: {
    escolha: 'EXIGE_DOCUMENTO_VALIDO',
    referencia: { tipo: 'DATA_DA_APRESENTACAO' },
    efeitoDoVencimento: 'RECUSAR_DOCUMENTO',
  },
};

describe('edição do prazo e da validade no cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it('grava o prazo e a validade configurados na exigência', async () => {
    const id = abrirDocumento(tela);
    configurarPrazo(tela, id);
    configurarValidade(tela, id);
    vi.spyOn(tela.conferencia, 'validar').mockReturnValue({ valid: true });
    const gravacao = tela.componente.persistir();
    await avancarGravacao(tela);
    const requisicao = tela.controller.expectOne(ROTA_DOCUMENTOS);
    expect(requisicao.request.body[0].documento.requisitos).toMatchObject(REQUISITOS_CONFIGURADOS);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await gravacao;
  });

  it('envia os códigos do contrato na requisição de documentos', async () => {
    const id = abrirDocumento(tela);
    configurarPrazo(tela, id);
    configurarValidade(tela, id);
    vi.spyOn(tela.conferencia, 'validar').mockReturnValue({ valid: true });
    const gravacao = tela.componente.persistir();
    await avancarGravacao(tela);
    const requisicao = tela.controller.expectOne(ROTA_DOCUMENTOS);
    expect(requisicao.request.body[0].documento.requisitos).toMatchObject({
      prazoDeEmissao: {
        escolha: 'COM_PRAZO',
        unidade: 'DIAS',
        efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
        referencia: { tipo: 'DATA_DA_APRESENTACAO' },
      },
      validade: {
        escolha: 'EXIGE_DOCUMENTO_VALIDO',
        efeitoDoVencimento: 'RECUSAR_DOCUMENTO',
        referencia: { tipo: 'DATA_DA_APRESENTACAO' },
      },
    });
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await gravacao;
  });

  it.each([
    ['prazoDeEmissao', 'prazo'],
    ['validade', 'validade'],
  ])('mostra a recusa da referência de %s e limpa ao editar', async (requisito, identificador) => {
    const id = abrirDocumento(tela);
    configurarPrazo(tela, id);
    configurarValidade(tela, id);
    vi.spyOn(tela.conferencia, 'validar').mockReturnValue({ valid: true });
    document.body.append(tela.nativo);
    const gravacao = tela.componente.persistir();
    await avancarGravacao(tela);
    tela.controller.expectOne(ROTA_DOCUMENTOS).flush(
      {
        title: 'Recusa geral',
        status: 422,
        code: 'uniplus.validacao',
        errors: [
          {
            field: `regrasDeComprovacao[0].documento.requisitos.${requisito}.referencia`,
            code: 'data_de_referencia_do_documento.ausente',
            message: 'Informe a data de referência.',
          },
        ],
      },
      { status: 422, statusText: 'Unprocessable Content', headers: PROBLEM_JSON },
    );
    await gravacao;
    tela.detectar();
    const seletor = tela.nativo.querySelector<HTMLSelectElement>(
      `[id$="-${identificador}-${id}-referencia-tipo"]`,
    );
    conferirRecusa(tela, seletor);
    seletor?.dispatchEvent(new Event('change'));
    tela.detectar();
    expect(seletor?.parentElement?.textContent).not.toContain('Informe a data de referência.');
    expect(seletor?.getAttribute('aria-invalid')).toBeNull();
    tela.nativo.remove();
  });
});
