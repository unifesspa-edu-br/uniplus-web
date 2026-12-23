import type { Page } from '@playwright/test';
import type {
  ConvocacaoDaInscricaoDto,
  FormularioDaConvocacaoDto,
  FormularioDaConvocacaoResumoDto,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import {
  COM_PRAZO_ABERTO,
  COM_PRAZO_ENCERRADO,
  comEnvio,
  CURSO_DE_NOME_LONGO,
  OUTRA_CONVOCACAO,
  type RespostaDaApi,
} from './convocacao-simulada';
import { abrirFormularioQueEnvia, FormularioQueRecebeEnvios } from './envio-da-convocacao-simulado';
import { keycloakLogin } from './keycloak-login';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';
import { simularPedidos } from './pedidos-de-reenvio-simulados';

export const RECUSA_PELA_ANALISE = 'O seu cadastro está em análise';

const RECUSA_DO_ENVIO: RespostaDaApi = {
  status: 422,
  contentType: 'application/problem+json',
  corpo: {
    type: 'https://exemplo.unifesspa.edu.br/erros/cadastro-em-analise',
    title: RECUSA_PELA_ANALISE,
    status: 422,
    code: 'uniplus.selecao.preenchimento_da_convocacao.cadastro_em_analise',
    traceId: '0',
  },
};

function comPedidos(
  resumo: FormularioDaConvocacaoResumoDto,
  itensComPedidoDeReenvio: number,
  itensAReenviar: number,
): FormularioDaConvocacaoResumoDto {
  return { ...resumo, itensComPedidoDeReenvio, itensAReenviar };
}

/** O formulário que a API não aceita inteiro durante a análise. */
export class FormularioEmAnalise extends FormularioQueRecebeEnvios {
  /** Os itens que a análise pediu de volta; ela pode pedir com a página já aberta. */
  itensPedidos = 0;

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const resumo = comPedidos(conteudo.resumo, this.itensPedidos, this.itensPedidos);
    return { ...conteudo, resumo };
  }

  override receberEnvio(): RespostaDaApi {
    return RECUSA_DO_ENVIO;
  }
}

/** Abre o formulário em análise, com a página do reenvio também no ar. */
export async function abrirFormularioEmAnalise(
  page: Page,
  itensPedidos: number,
): Promise<FormularioEmAnalise> {
  const guardado = new FormularioEmAnalise();
  guardado.itensPedidos = itensPedidos;
  await simularPedidos(page);
  await abrirFormularioQueEnvia(page, guardado);
  return guardado;
}

const COM_ITENS_A_REENVIAR: ConvocacaoDaInscricaoDto = {
  ...CONVOCACAO_SIMULADA,
  nomeDoCurso: CURSO_DE_NOME_LONGO,
  formularios: [comPedidos(comEnvio(COM_PRAZO_ABERTO), 3, 2)],
};
const SO_COM_PEDIDOS_ATENDIDOS: ConvocacaoDaInscricaoDto = {
  ...OUTRA_CONVOCACAO,
  formularios: [comPedidos(comEnvio(COM_PRAZO_ENCERRADO), 1, 0)],
};

/** Abre a lista com uma convocação que tem itens a reenviar e outra só com pedidos já atendidos. */
export async function abrirListaComPedidos(page: Page): Promise<void> {
  const convocacoes = [COM_ITENS_A_REENVIAR, SO_COM_PEDIDOS_ATENDIDOS];
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], convocacoes);
  await simularPedidos(page);
  await page.goto('/inscricao');
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /\/inscricao$/,
  });
}
