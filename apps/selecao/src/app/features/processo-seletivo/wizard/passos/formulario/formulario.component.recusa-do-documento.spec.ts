import {
  TipoRestricaoValorCodigo,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
  OperadorCodigo,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { comInscricao } from './formulario-de-inscricao.testing';
import { conteudoDoFormulario } from './formulario-do-processo';
import { conteudoDaInscricao } from './formularios-do-rascunho';
import {
  campo,
  GRAVADO,
  PROCESSO,
  PROBLEM_JSON,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

const documento = campo('DOCUMENTO_IDENTIFICACAO', 1, 'DADOS_BASICOS');
const gravado = {
  ...GRAVADO,
  coleta: {
    ...GRAVADO.coleta,
    itens: [GRAVADO.coleta.itens[0], documento, GRAVADO.coleta.itens[1]],
  },
};
const processo = { ...PROCESSO, formularios: [gravado] };
const escolha = {
  tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
  entradas: [{ quando: null, valores: ['RG'] }],
};
const corpoEsperado = {
  itens: [
    {
      fatoCodigo: 'PCD',
      ordem: 1,
      paginaCodigo: 'S1',
      apresentacao: {
        ajuda: null,
        pedirConfirmacao: false,
        rotulo: 'PCD',
        tipoDeCampo: TipoDeCampoCodigo.SIM_OU_NAO,
      },
      regras: {
        exibicao: null,
        impedimento: null,
        obrigatoriedade: {
          tipo: TipoObrigatoriedadeCodigo.QUANDO,
          predicado: [[{ fato: 'NOME', operador: OperadorCodigo.IGUAL, valor: 'x' }]],
        },
        restricoes: undefined,
      },
    },
    {
      fatoCodigo: 'DOCUMENTO_IDENTIFICACAO',
      ordem: 1,
      paginaCodigo: 'DADOS_BASICOS',
      apresentacao: {
        ajuda: null,
        pedirConfirmacao: false,
        rotulo: 'DOCUMENTO_IDENTIFICACAO',
        tipoDeCampo: TipoDeCampoCodigo.SIM_OU_NAO,
      },
      regras: {
        exibicao: null,
        impedimento: null,
        obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
        restricoes: [
          {
            tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
            entradas: [{ quando: null, valores: ['RG'] }],
            minimo: undefined,
            maximo: undefined,
            dataMinima: undefined,
            dataMaxima: undefined,
          },
        ],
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
      regras: {
        exibicao: null,
        obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
      },
      subitens: [],
    },
  ],
};
const problema = {
  type: 'about:blank',
  title: 'Recusado.',
  status: 422,
  code: 'recusado',
  traceId: '',
  errors: [
    {
      field: 'itens[1].regras.restricoes[0].entradas[0].valores',
      code: 'recusado',
      message: 'Opção recusada.',
    },
  ],
};

async function avancar(): Promise<void> {
  for (let passo = 0; passo < 30; passo++) await Promise.resolve();
}

describe('Recusa das opções do documento na gravação', () => {
  let contexto: ContextoDoPasso;
  usarPasso((montado) => {
    contexto = montado;
  });

  function prepararEscolha() {
    const lido = conteudoDoFormulario(gravado);
    const itens = (lido.itens ?? []).map((item) =>
      item.fatoCodigo === documento.fatoCodigo
        ? { ...item, regras: { ...item.regras, restricoes: [escolha] } }
        : item,
    );
    const alterado = { ...lido, itens };
    const rascunho = contexto.store.draft().formulario;
    contexto.store.patchObjectSection('formulario', comInscricao(rascunho, alterado));
    contexto.fixture.detectChanges();
    return { lido, alterado };
  }

  async function recusar() {
    contexto.controller.expectOne(ROTA_PROCESSO).flush(processo);
    await avancar();
    const pedido = contexto.controller.expectOne(`${ROTA_INSCRICAO}/itens`);
    const corpo = pedido.request.body;
    pedido.flush(problema, {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: PROBLEM_JSON,
    });
    await avancar();
    contexto.controller.expectOne(ROTA_PROCESSO).flush(processo);
    return corpo;
  }

  function verificarEscolhaNaTela() {
    contexto.fixture.detectChanges();
    expect(contexto.host.querySelector('insc-opcoes-do-documento ul li')?.textContent?.trim()).toBe(
      'Opção recusada.',
    );
    const atual = conteudoDaInscricao(contexto.store.draft().formulario, new Set(['INSCRICAO']));
    expect(
      atual.itens?.find((item) => item.fatoCodigo === documento.fatoCodigo)?.regras.restricoes,
    ).toEqual([escolha]);
    expect(
      contexto.host.querySelector<HTMLInputElement>('insc-opcoes-do-documento input')?.checked,
    ).toBe(true);
  }

  it('associa a recusa ao documento enviado e conserva a escolha após reler', async () => {
    prepararEscolha();
    const gravacao = contexto.fixture.componentInstance.persistir();
    const corpo = await recusar();
    expect(corpo).toEqual(corpoEsperado);
    expect(corpo.itens.map((item: { fatoCodigo: string }) => item.fatoCodigo)).toEqual([
      'PCD',
      'DOCUMENTO_IDENTIFICACAO',
    ]);
    expect((await gravacao).valid).toBe(false);
    verificarEscolhaNaTela();
  });
});
