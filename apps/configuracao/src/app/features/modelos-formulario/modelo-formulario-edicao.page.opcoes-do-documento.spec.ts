import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import {
  TipoDeCampoCodigo,
  TipoPaginaFormularioCodigo,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';
import { DADO_OPCAO } from './vocabulario-do-modelo.testing';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import {
  fato,
  modelo,
  montarTelaDeEdicao,
  propagarAlteracoes,
  PROBLEMA,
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
  ...fato('DOCUMENTO_IDENTIFICACAO'),
  fato: {
    ...fato('DOCUMENTO_IDENTIFICACAO').fato,
    dominio: DADO_OPCAO,
    valoresDominio: valores.map(({ codigo }) => codigo),
    valoresDominioDeclarados: valores.map((valor, ordem) => ({ ...valor, ordem, ativo: true })),
  },
};
const pagina = modelo.conteudo.paginas[0];
const documento = {
  fatoCodigo: 'DOCUMENTO_IDENTIFICACAO',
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
const paginaEnviada = { ...pagina, tipo: TipoPaginaFormularioCodigo.SECAO };
const documentoEnviado = {
  ...documento,
  apresentacao: { ...documento.apresentacao, tipoDeCampo: TipoDeCampoCodigo.TEXTO },
  regras: {
    ...SEM_REGRAS_DO_CAMPO,
    obrigatoriedade: { tipo: SEM_REGRAS_DO_CAMPO.obrigatoriedade.tipo.codigo, predicado: null },
    restricoes: [
      {
        tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
        entradas: [{ quando: null, valores: ['RG', 'CIN', 'CNH'] }],
      },
    ],
  },
};
const corpoAlterado = {
  ...corpoSemAlteracao,
  conteudo: { ...corpoSemAlteracao.conteudo, paginas: [paginaEnviada], itens: [documentoEnviado] },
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
        fatos: null,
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
function corpoComOpcoes(opcoes: string[]) {
  const restricoes = [
    {
      tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
      entradas: [{ quando: null, valores: opcoes }],
    },
  ];
  const item = { ...documentoEnviado, regras: { ...documentoEnviado.regras, restricoes } };
  return { ...corpoAlterado, conteudo: { ...corpoAlterado.conteudo, itens: [item] } };
}
const recusa = JSON.stringify({
  status: 422,
  title: 'Requisição inválida',
  code: 'uniplus.validacao',
  errors: [
    {
      field: 'conteudo.itens[0].regras.restricoes[0].entradas[0].valores',
      code: 'x',
      message: 'As opções escolhidas foram recusadas.',
    },
  ],
});

function opcoesMarcadas(tela: HTMLElement): boolean[] {
  return Array.from(tela.querySelectorAll<HTMLInputElement>('insc-opcoes-do-documento input')).map(
    (opcao) => opcao.checked,
  );
}

describe('Opções do documento na edição do modelo', () => {
  let fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  let controller: HttpTestingController;
  beforeEach(() => {
    ({ fixture, controller } = montarTelaDeEdicao());
  });
  afterEach(() => controller.verify());

  async function carregar(): Promise<HTMLElement> {
    responderCarga(controller, { modelo: modeloComDocumento, fatosExtras: [catalogo] });
    return propagarAlteracoes(fixture);
  }

  async function escolherTres(tela: HTMLElement): Promise<void> {
    const opcoes = tela.querySelectorAll<HTMLInputElement>('insc-opcoes-do-documento input');
    for (const opcao of Array.from(opcoes).slice(3)) {
      opcao.click();
      await propagarAlteracoes(fixture);
    }
  }

  async function salvarComOpcaoForaDaLista(indice: number) {
    responderCarga(controller, { modelo: modeloComOpcaoForaDaLista, fatosExtras: [catalogo] });
    const tela = await propagarAlteracoes(fixture);
    tela.querySelectorAll<HTMLInputElement>('insc-opcoes-do-documento input')[indice].click();
    await propagarAlteracoes(fixture);
    salvar(tela);
    const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
    return pedido;
  }

  it('envia a opção fora da lista ao desmarcar RG', async () => {
    const pedido = await salvarComOpcaoForaDaLista(0);
    expect(pedido.request.body).toEqual(corpoComOpcoes(['DESCONHECIDO']));
    pedido.flush(recusa, PROBLEMA);
  });

  it('retira do envio a opção fora da lista quando ela é desmarcada', async () => {
    const pedido = await salvarComOpcaoForaDaLista(8);
    expect(pedido.request.body).toEqual(corpoComOpcoes(['RG']));
    pedido.flush(recusa, PROBLEMA);
  });

  it('omite a seção básica quando as opções não mudaram', async () => {
    const tela = await carregar();
    salvar(tela);
    const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
    expect(pedido.request.body).toEqual(corpoSemAlteracao);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await propagarAlteracoes(fixture);
    controller
      .expectOne((requisicao) => requisicao.method === 'GET' && requisicao.url.endsWith(modelo.id))
      .flush(modeloComDocumento);
  });

  it('envia a página lida e somente o documento com as opções escolhidas', async () => {
    const tela = await carregar();
    await escolherTres(tela);
    salvar(tela);
    const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
    expect(pedido.request.body).toEqual(corpoAlterado);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await propagarAlteracoes(fixture);
    controller
      .expectOne((requisicao) => requisicao.method === 'GET' && requisicao.url.endsWith(modelo.id))
      .flush(modeloComDocumento);
  });

  it('mostra a recusa da opção junto do grupo e preserva a escolha', async () => {
    const tela = await carregar();
    await escolherTres(tela);
    salvar(tela);
    const pedido = controller.expectOne((requisicao) => requisicao.method === 'PUT');
    expect(pedido.request.body).toEqual(corpoAlterado);
    pedido.flush(recusa, PROBLEMA);
    await propagarAlteracoes(fixture);
    expect(tela.querySelector('insc-opcoes-do-documento ul li')?.textContent?.trim()).toBe(
      'As opções escolhidas foram recusadas.',
    );
    expect(opcoesMarcadas(tela)).toEqual([true, true, true, false, false, false, false, false]);
  });
});
