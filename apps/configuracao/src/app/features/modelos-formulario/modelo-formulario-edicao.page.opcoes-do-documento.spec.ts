import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { TipoDeCampoCodigo, TipoRestricaoValorCodigo } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';
import { DADO_OPCAO } from './vocabulario-do-modelo.testing';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import {
  dado,
  modelo,
  montarTelaDeEdicao,
  propagarAlteracoes,
  responderCarga,
  salvar,
  SEM_REGRAS_DO_CAMPO,
} from './modelo-formulario-edicao.page.testing';

const valores = [
  { codigo: 'RG', descricao: 'Registro geral' },
  { codigo: 'CIN', descricao: 'Carteira de identidade nacional' },
  { codigo: 'CNH', descricao: 'Carteira de habilitação' },
  { codigo: 'CARTEIRA_DE_TRABALHO', descricao: 'Carteira de trabalho' },
  { codigo: 'CARTEIRA_DE_CONSELHO_PROFISSIONAL', descricao: 'Carteira de conselho profissional' },
  { codigo: 'PASSAPORTE', descricao: 'Passaporte' },
  { codigo: 'IDENTIDADE_FUNCIONAL', descricao: 'Identidade funcional' },
  { codigo: 'IDENTIDADE_MILITAR', descricao: 'Identidade militar' },
];
const catalogo = {
  ...dado('DOCUMENTO_IDENTIFICACAO'),
  dado: {
    ...dado('DOCUMENTO_IDENTIFICACAO').dado,
    dominio: DADO_OPCAO,
    valoresDominio: valores.map(({ codigo }) => codigo),
    valoresDominioDeclarados: valores.map((valor, ordem) => ({ ...valor, ordem, ativo: true })),
  },
};
const pagina = modelo.conteudo.paginas[0];
const documento = {
  dadoCodigo: 'DOCUMENTO_IDENTIFICACAO',
  ordem: 4,
  paginaCodigo: 'DADOS_BASICOS',
  apresentacao: {
    rotulo: 'Documento de identificação',
    tipoDeCampo: valorDeTeste(TipoDeCampoCodigo.TEXTO),
    ajuda: null,
    pedirConfirmacao: false,
  },
  regras: SEM_REGRAS_DO_CAMPO,
};
const modeloComDocumento = {
  ...modelo,
  conteudo: {
    titulo: 'Inscrição',
    paginas: [pagina],
    itens: [modelo.conteudo.itens[0], documento],
    termos: [],
    pressupostos: [],
    grupos: [],
    conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
  },
};
const corpoSemAlteracao = {
  descritivo: modelo.descritivo,
  conteudo: {
    titulo: 'Inscrição',
    paginas: [],
    itens: [],
    termos: [],
    pressupostos: [],
    grupos: [],
    conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
  },
};
const documentoLidoComOpcaoForaDaLista = {
  ...documento,
  regras: {
    ...documento.regras,
    restricoes: [
      {
        tipo: valorDeTeste(TipoRestricaoValorCodigo.OPCOES_PERMITIDAS),
        minimo: null,
        maximo: null,
        dados: null,
        dataMinima: null,
        dataMaxima: null,
        entradas: [{ quando: null, valores: ['RG', 'DESCONHECIDO'] }],
      },
    ],
  },
};
const modeloComOpcaoForaDaLista = {
  ...modeloComDocumento,
  conteudo: {
    ...modeloComDocumento.conteudo,
    itens: [modelo.conteudo.itens[0], documentoLidoComOpcaoForaDaLista],
  },
};
async function carregarModelo(
  fixture: ComponentFixture<ModeloFormularioEdicaoPage>,
  controller: HttpTestingController,
  modeloLido: typeof modeloComDocumento,
) {
  responderCarga(controller, { modelo: modeloLido, dadosExtras: [catalogo] });
  return propagarAlteracoes(fixture);
}

async function concluirGravacao(
  fixture: ComponentFixture<ModeloFormularioEdicaoPage>,
  controller: HttpTestingController,
  modeloLido: typeof modeloComDocumento,
) {
  await propagarAlteracoes(fixture);
  controller
    .expectOne((requisicao) => requisicao.method === 'GET' && requisicao.url.endsWith(modelo.id))
    .flush(modeloLido);
}

async function alterarTitulo(
  fixture: ComponentFixture<ModeloFormularioEdicaoPage>,
  tela: HTMLElement,
) {
  const titulo = tela.querySelector<HTMLInputElement>(
    'insc-editor-de-formulario input#cfg-modelo-titulo',
  );
  if (titulo === null) throw new Error('Campo de título ausente.');
  titulo.value = 'Inscrição atualizada';
  titulo.dispatchEvent(new Event('input'));
  await propagarAlteracoes(fixture);
}

function documentoNaTela(tela: HTMLElement): Element {
  const documento = tela.querySelector('insc-opcoes-do-documento');
  if (documento === null) throw new Error('Documento ausente.');
  return documento;
}

describe('Documento de identificação na edição do modelo', () => {
  let fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  let controller: HttpTestingController;
  beforeEach(() => {
    ({ fixture, controller } = montarTelaDeEdicao());
  });
  afterEach(() => controller.verify());

  it('altera o título e envia o pedido sem o documento', async () => {
    const tela = await carregarModelo(fixture, controller, modeloComDocumento);
    await alterarTitulo(fixture, tela);
    salvar(tela);
    const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
    expect(pedido.request.body).toEqual({
      ...corpoSemAlteracao,
      conteudo: { ...corpoSemAlteracao.conteudo, titulo: 'Inscrição atualizada' },
    });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await concluirGravacao(fixture, controller, modeloComDocumento);
  });

  it.each([modeloComDocumento, modeloComOpcaoForaDaLista])(
    'apresenta a lista fixa e salva o modelo sem os dados básicos',
    async (modeloLido) => {
      const tela = await carregarModelo(fixture, controller, modeloLido);
      const documento = documentoNaTela(tela);
      expect([...documento.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual(
        ['RG', 'CIN'],
      );
      expect(documento.querySelector('input')).toBeNull();
      salvar(tela);
      const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
      expect(pedido.request.body).toEqual(corpoSemAlteracao);
      pedido.flush(null, { status: 204, statusText: 'No Content' });
      await concluirGravacao(fixture, controller, modeloLido);
    },
  );
});
