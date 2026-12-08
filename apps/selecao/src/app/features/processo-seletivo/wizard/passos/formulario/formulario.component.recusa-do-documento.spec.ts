import { type ProcessoSeletivoDto, TipoRestricaoValorCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { comInscricao } from './formulario-de-inscricao.testing';
import { exigenciasDe } from '../../shared/exigencias/leitura-das-exigencias';
import { exigenciaDaApi } from '../../shared/exigencias/exigencias.testing';
import { LeituraDoProcessoNoFormulario } from './servicos/leitura-do-processo-no-formulario.service';
import { conteudoDoFormulario } from './formulario-do-processo';
import {
  campo,
  GRAVADO,
  PROCESSO,
  PROCESSO_ID,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

const documento = campo('DOCUMENTO_IDENTIFICACAO', 1, 'DADOS_BASICOS');
const gravado = {
  ...GRAVADO,
  coleta: { ...GRAVADO.coleta, itens: [GRAVADO.coleta.itens[0], documento] },
};

const documentoAntigo = {
  ...documento,
  regras: {
    ...documento.regras,
    restricoes: [
      {
        tipo: { codigo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS, rotulo: 'Opções permitidas' },
        minimo: null,
        maximo: null,
        dados: null,
        dataMinima: null,
        dataMaxima: null,
        entradas: [{ quando: null, valores: ['RG', 'CNH'] }],
      },
    ],
  },
};
const formularioAntigo = {
  ...GRAVADO,
  coleta: { ...GRAVADO.coleta, itens: [...GRAVADO.coleta.itens, documentoAntigo] },
};
const exigencias = [exigenciaDaApi({ faseId: 'F-INSCRICAO' })];
const processoAntigo = {
  ...PROCESSO,
  id: PROCESSO_ID,
  formularios: [formularioAntigo],
  regrasDeComprovacao: exigencias,
  etapas: [],
  cronogramaFases: [{ ...PROCESSO.cronogramaFases[0], tipoFase: { coletaInscricao: true } }],
};

const exigenciasParaEnvio = [
  {
    forma: 'DOCUMENTO',
    cardinalidade: null,
    indeferimento: null,
    itens: null,
    grupoDoFormularioParaRepeticao: null,
    documento: {
      chave: 'exigencia_rg',
      tipoDocumento: { id: '01960000-0000-7000-0000-0000000000d1' },
      dadosComprovados: [],
      momento: { faseId: 'F-INSCRICAO', etapaId: null, formularioCodigo: 'INSCRICAO' },
      aplicabilidade: { tipo: 'GERAL', condicoes: [] },
      indeferimento: { obrigatorio: true, consequenciaDoDescumprimento: null, basesLegais: [] },
      requisitos: {
        formatosPermitidos: 'QUALQUER',
        formatosHerdados: false,
        tamanhoHerdado: false,
        tamanhoMaximoBytes: null,
        prazoDeEmissao: null,
        validade: null,
      },
    },
  },
];

function alterarRotuloDaCondicao(contexto: ContextoDoPasso): void {
  const conteudo = conteudoDoFormulario(formularioAntigo);
  const itens = conteudo.itens?.map((item) =>
    item.dadoCodigo === 'PCD'
      ? { ...item, apresentacao: { ...item.apresentacao, rotulo: 'Condição informada' } }
      : item,
  );
  contexto.store.patchObjectSection(
    'formulario',
    comInscricao(contexto.store.draft().formulario, { ...conteudo, itens: itens ?? [] }),
  );
}

function abrirFormularioAntigo(contexto: ContextoDoPasso): void {
  contexto.comProcessoLido([formularioAntigo]);
  alterarRotuloDaCondicao(contexto);
  contexto.store.patchSection(
    'documentos',
    exigenciasDe(processoAntigo as unknown as ProcessoSeletivoDto),
  );
  contexto.store.documentosExigidosAguardandoFormulario.set(true);
  contexto.fixture.detectChanges();
}

async function concluirGravacao(
  contexto: ContextoDoPasso,
  processo: typeof processoAntigo,
): Promise<void> {
  await proximoPasso();
  contexto.controller
    .expectOne(`${ROTA_PROCESSO}/referencia-temporal-dados`)
    .flush(null, { status: 204, statusText: 'No Content' });
  await proximoPasso();
  contexto.controller.expectOne(ROTA_PROCESSO).flush(processo);
  await gravarExigenciasAguardadas(contexto, processo);
}

async function gravarExigenciasAguardadas(
  contexto: ContextoDoPasso,
  processo: typeof processoAntigo,
): Promise<void> {
  await proximoPasso();
  contexto.controller.expectOne(ROTA_PROCESSO).flush(processo);
  await proximoPasso();
  const pedido = contexto.controller.expectOne((requisicao) =>
    requisicao.url.includes('documentos-exigidos'),
  );
  expect(pedido.request.body).toEqual(exigenciasParaEnvio);
  pedido.flush(null, { status: 204, statusText: 'No Content' });
}

async function iniciarGravacaoDoFormularioAntigo(contexto: ContextoDoPasso) {
  abrirFormularioAntigo(contexto);
  const gravacao = contexto.fixture.componentInstance.persistir();
  contexto.controller.expectOne(ROTA_PROCESSO).flush(processoAntigo);
  await proximoPasso();
  const pedido = contexto.controller.expectOne(`${ROTA_INSCRICAO}/itens`);
  return { gravacao, pedido };
}

function mostrarDocumento(contexto: ContextoDoPasso): Element {
  const rascunho = contexto.store.draft().formulario;
  contexto.store.patchObjectSection(
    'formulario',
    comInscricao(rascunho, conteudoDoFormulario(gravado)),
  );
  contexto.fixture.detectChanges();
  const lista = contexto.host.querySelector('insc-opcoes-do-documento');
  if (lista === null) throw new Error('Documento ausente.');
  return lista;
}

const corpoDosItens = {
  itens: [
    {
      dadoCodigo: 'PCD',
      ordem: 1,
      paginaCodigo: 'S1',
      apresentacao: {
        rotulo: 'Condição informada',
        tipoDeCampo: 'SIM_OU_NAO',
        ajuda: null,
        pedirConfirmacao: false,
      },
      regras: {
        exibicao: null,
        impedimento: null,
        obrigatoriedade: {
          tipo: 'QUANDO',
          predicado: [[{ dado: 'NOME', operador: 'IGUAL', valor: 'x' }]],
        },
        restricoes: undefined,
      },
    },
  ],
  grupos: [
    {
      codigo: 'FAMILIA',
      ordem: 3,
      paginaCodigo: 'S1',
      rotulo: 'FAMILIA',
      ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
      regras: { exibicao: null, obrigatoriedade: { tipo: 'SEMPRE', predicado: null } },
      subitens: [],
    },
  ],
};

async function reler(
  contexto: ContextoDoPasso,
  processoGravado: typeof processoAntigo,
): Promise<LeituraDoProcessoNoFormulario> {
  const leitura = contexto.fixture.debugElement.injector.get(LeituraDoProcessoNoFormulario);
  const releitura = leitura.ler(PROCESSO_ID);
  contexto.controller.expectOne(ROTA_PROCESSO).flush(processoGravado);
  await releitura;
  return leitura;
}

function processoComItensGravados(itens: typeof corpoDosItens.itens): typeof processoAntigo {
  const itensLidos = itens.map((item) => {
    const original = formularioAntigo.coleta.itens.find(
      (dado) => dado.dadoCodigo === item.dadoCodigo,
    );
    if (original === undefined) throw new Error('Dado não encontrado.');
    return {
      ...original,
      dadoCodigo: item.dadoCodigo,
      ordem: item.ordem,
      paginaCodigo: item.paginaCodigo,
      apresentacao: {
        ...original.apresentacao,
        ...item.apresentacao,
        tipoDeCampo: original.apresentacao.tipoDeCampo,
      },
    };
  });
  return {
    ...processoAntigo,
    formularios: [
      { ...formularioAntigo, coleta: { ...formularioAntigo.coleta, itens: itensLidos } },
    ],
  };
}

describe('Documento de identificação no formulário do processo', () => {
  let contexto: ContextoDoPasso;
  usarPasso((montado) => {
    contexto = montado;
  });

  it('mostra RG e CIN em uma lista sem controles', () => {
    const lista = mostrarDocumento(contexto);
    expect([...lista.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual([
      'RG',
      'CIN',
    ]);
    expect(lista?.querySelector('input, button, select, textarea')).toBeNull();
  });
  it('grava formulário antigo sem enviar o documento e preserva as exigências', async () => {
    const { gravacao, pedido } = await iniciarGravacaoDoFormularioAntigo(contexto);
    expect(pedido.request.body).toEqual(corpoDosItens);
    const coletaGravada = pedido.request.body as typeof corpoDosItens;
    const processoGravado = processoComItensGravados(coletaGravada.itens);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await concluirGravacao(contexto, processoGravado);
    expect(await gravacao).toEqual({ valid: true });
    const leitura = await reler(contexto, processoGravado);
    expect(leitura.processoLido()?.formularios[0].coleta.itens).toMatchObject([
      { dadoCodigo: 'PCD', apresentacao: { rotulo: 'Condição informada' } },
    ]);
    expect(leitura.processoLido()?.regrasDeComprovacao).toEqual(exigencias);
  });
});
