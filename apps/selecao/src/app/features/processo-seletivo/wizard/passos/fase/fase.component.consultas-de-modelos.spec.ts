import { TestBed } from '@angular/core/testing';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { contarConsultasDeModelos } from './documentos/modelos-documento.testing';
import { CatalogoDeDocumentos } from '../cronograma/catalogos/catalogo-de-documentos.service';
import {
  identificadorDaRegra,
  umaNorma,
  usarFase,
  type ContextoDaFase,
  ID_RG,
} from './fase-passo.testing';
import { fase, ID_CPF, ID_HOMOLOGACAO, TIPOS_DOCUMENTO } from './fase.testing';

function preparar(tela: ContextoDaFase): void {
  TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set([
    ...TIPOS_DOCUMENTO,
    { ...TIPOS_DOCUMENTO[0], id: ID_RG, codigo: 'RG', nome: 'RG' },
  ]);
  tela.comCronograma(
    fase({}),
    fase({ tipoFaseId: ID_HOMOLOGACAO, codigo: 'HOMOLOGACAO_INSCRICOES', ordem: 2 }),
  );
  tela.exigencias().alternarExigencia(ID_CPF, true);
  tela.exigencias().alternarExigencia(ID_RG, true);
  tela.detectar();
}

function alternar(tela: ContextoDaFase, tipo: string): void {
  tela.documentos().alternarEdicao(identificadorDaRegra(tela.exigencias(), tipo));
  tela.detectar();
}

function alterarCampos(tela: ContextoDaFase): void {
  const id = identificadorDaRegra(tela.exigencias(), ID_CPF);
  tela.editor().escolherObrigatoriedade(id, 'nao');
  tela.detectar();
  expect(contarConsultasDeModelos(tela.controller)).toBe(0);
  tela.editor().definirBasesLegais(id, [umaNorma({ referencia: 'Norma de teste' })]);
  tela.detectar();
  expect(contarConsultasDeModelos(tela.controller)).toBe(0);
  tela.documentos().filtroDoPublico.set('todo-candidato');
  tela.detectar();
  expect(contarConsultasDeModelos(tela.controller)).toBe(0);
}

describe('Consultas aos modelos dentro da fase', () => {
  let tela: ContextoDaFase;
  usarFase((montada) => {
    tela = montada;
  });

  it('consulta apenas quando um editor é criado', () => {
    preparar(tela);
    expect(contarConsultasDeModelos(tela.controller)).toBe(0);
    alternar(tela, ID_CPF);
    expect(contarConsultasDeModelos(tela.controller)).toBe(1);
    alterarCampos(tela);
    alternar(tela, ID_CPF);
    alternar(tela, ID_CPF);
    expect(contarConsultasDeModelos(tela.controller)).toBe(1);
    alternar(tela, ID_RG);
    expect(contarConsultasDeModelos(tela.controller)).toBe(1);
    tela.abrirFase(ID_HOMOLOGACAO);
    tela.abrirFase(fase({}).tipoFaseId);
    expect(contarConsultasDeModelos(tela.controller)).toBe(2);
  });

  it('não consulta modelos no processo publicado', async () => {
    preparar(tela);
    tela.exigencias().escreverExigencia(identificadorDaRegra(tela.exigencias(), ID_CPF), {
      tipoDocumentoNome: 'CPF',
    });
    tela.store.remoteSnapshot.set({
      id: 'processo-publicado',
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    tela.detectar();
    await Promise.resolve();
    tela.controller
      .expectOne((pedido) => pedido.url.endsWith('/api/selecao/certames/processo-publicado'))
      .flush({ documentosExigidos: [{ rotulo: 'CPF', modelo: null }] });
    await Promise.resolve();
    tela.detectar();
    const detalhe = tela.nativo.querySelector('[role="group"][aria-label="Detalhe de CPF"]');
    expect(detalhe?.textContent).toContain('Sem modelo');
    expect(tela.nativo.querySelectorAll('sel-modelo-ativo')).toHaveLength(0);
    expect(contarConsultasDeModelos(tela.controller)).toBe(0);
  });
});
