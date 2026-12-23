import type { Page } from '@playwright/test';
import type {
  FormularioDaConvocacaoDto,
  FormularioDaConvocacaoResumoDto,
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { formulario } from './inscricao-para-refluxo';
import { keycloakLogin } from './keycloak-login';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  PROCESSO_SIMULADO_ID,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

/** Um nome tão longo quanto os dos cursos de fora da sede, para provar que a página o quebra. */
export const CURSO_DE_NOME_LONGO =
  'Licenciatura em Educação do Campo com Habilitação em Ciências Agrárias e da Natureza — Unidade Exemplo — São Félix do Xingu — Integral (Vespertino e Noturno)';

const CONVOCACAO = { ...CONVOCACAO_SIMULADA, nomeDoCurso: CURSO_DE_NOME_LONGO };
const CAMINHO_DA_PAGINA = `/inscricao/${PROCESSO_SIMULADO_ID}/convocacoes/${CONVOCACAO.id}/formularios/HABILITACAO`;
const CAMINHO_DO_FORMULARIO =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/convocacoes\/[^/]+\/formularios\/[^/]+$/;

/** O envio vai de 09h de 3 de fevereiro a 18h de 4 de fevereiro, em Belém. */
export const COM_PRAZO_ABERTO: FormularioDaConvocacaoResumoDto = CONVOCACAO.formularios[0];
export const COM_PRAZO_NAO_ABERTO: FormularioDaConvocacaoResumoDto = {
  ...COM_PRAZO_ABERTO,
  situacaoDoPrazo: {
    codigo: 'NAO_ABERTO' as SituacaoDoPrazoDeEnvioCodigo,
    rotulo: 'Não aberto',
  },
  aceitaRascunho: false,
};
export const COM_PRAZO_ENCERRADO: FormularioDaConvocacaoResumoDto = {
  ...COM_PRAZO_ABERTO,
  situacaoDoPrazo: { codigo: 'ENCERRADO' as SituacaoDoPrazoDeEnvioCodigo, rotulo: 'Encerrado' },
  aceitaRascunho: false,
};

export function comEnvio(resumo: FormularioDaConvocacaoResumoDto): FormularioDaConvocacaoResumoDto {
  return {
    ...resumo,
    situacao: { codigo: 'ENVIADO' as SituacaoDoPreenchimentoCodigo, rotulo: 'Enviado' },
    enviadoEm: '2027-02-03T13:22:10Z',
    jaEnviado: true,
    aceitaRascunho: false,
  };
}

function formularioDaConvocacao(
  resumo: FormularioDaConvocacaoResumoDto,
): FormularioDaConvocacaoDto {
  return {
    formulario: { ...formulario, codigo: resumo.codigo },
    resumo,
    respostas: {},
    grupos: {},
    aceites: [],
    dadosConhecidos: { MODALIDADE_CONVOCACAO: CONVOCACAO.modalidadeCodigo },
    documentos: { fases: [] },
    eTag: '"inscricao:1:convocacao:HABILITACAO"',
  };
}

interface RespostaDaApi {
  readonly status: number;
  readonly contentType: string;
  readonly corpo: unknown;
}

async function responderLeituraDoFormulario(page: Page, resposta: RespostaDaApi): Promise<void> {
  const headers = CABECALHOS_DA_API;
  const { status, contentType } = resposta;
  await page.route(CAMINHO_DO_FORMULARIO, (rota) =>
    rota.request().method() === 'OPTIONS'
      ? rota.fulfill({ status: 204, headers })
      : rota.fulfill({ status, contentType, headers, body: JSON.stringify(resposta.corpo) }),
  );
}

/** Responde à leitura do formulário da convocação, para quem chega a ele por dentro do portal. */
export function simularFormularioDaConvocacao(
  page: Page,
  resumo: FormularioDaConvocacaoResumoDto,
): Promise<void> {
  return responderLeituraDoFormulario(page, {
    status: 200,
    contentType: 'application/vnd.uniplus.formulario-da-convocacao.v1+json',
    corpo: formularioDaConvocacao(resumo),
  });
}

async function abrirPeloEndereco(page: Page): Promise<void> {
  await page.goto(CAMINHO_DA_PAGINA);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(CAMINHO_DA_PAGINA),
  });
}

/** Abre a página do formulário da convocação pelo endereço dela, com login real e API simulada. */
export async function abrirFormularioDaConvocacao(
  page: Page,
  resumo: FormularioDaConvocacaoResumoDto,
): Promise<void> {
  const convocacao = { ...CONVOCACAO, formularios: [resumo] };
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [convocacao]);
  await simularFormularioDaConvocacao(page, resumo);
  await abrirPeloEndereco(page);
}

/** Abre o endereço de uma convocação que a API diz não existir para a pessoa. */
export async function abrirConvocacaoInexistente(page: Page, titulo: string): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
  await responderLeituraDoFormulario(page, {
    status: 404,
    contentType: 'application/problem+json',
    corpo: {
      type: 'https://exemplo.unifesspa.edu.br/erros/convocacao-de-teste',
      title: titulo,
      status: 404,
      code: 'uniplus.selecao.convocacao_de_teste',
      traceId: '0',
    },
  });
  await abrirPeloEndereco(page);
}
