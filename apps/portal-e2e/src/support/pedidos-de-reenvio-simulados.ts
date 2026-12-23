import type { Page, Route } from '@playwright/test';
import type {
  FormularioDaConvocacaoDto,
  ItemDoPedidoDeReenvioDto,
  PedidoDeReenvioDto,
  ReciboDoReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import {
  type RespostaDaApi,
  responder,
  simularFormularioGuardado,
  VERSAO_ANTIGA,
} from './convocacao-simulada';
import {
  FormularioComDocumentos,
  LAUDO,
  simularEnvioDeDocumentos,
  VERIFICADO,
} from './documentos-da-convocacao-simulados';
import { keycloakLogin } from './keycloak-login';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  PROCESSO_SIMULADO_ID,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

type Documento = FormularioDaConvocacaoDto['documentos']['fases'][number]['documentos'][number];

const CAMINHO_DA_PAGINA = `/inscricao/${PROCESSO_SIMULADO_ID}/convocacoes/${CONVOCACAO_SIMULADA.id}/pedidos-de-reenvio`;
const CAMINHO_DOS_PEDIDOS =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/convocacoes\/[^/]+\/pedidos-de-reenvio$/;
const CAMINHO_DO_REENVIO = /\/convocacoes\/[^/]+\/pedidos-de-reenvio\/[^/]+\/envio$/;

/** Um texto sem onde quebrar, para provar que a página o quebra em tela estreita. */
export const EXPLICACAO =
  'A imagem está cortada. Envie a página inteira do arquivo comprovante_de_residencia_frente_e_verso_digitalizado_em_alta_resolucao.pdf';
/** 23h59 de 5 de fevereiro em Belém. */
const FIM_PRORROGADO = '2027-02-06T02:59:00Z';
const NOME_DO_ITEM = 'Comprovante de residência';
const PESSOA = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };
/** O nome com que a página pede o arquivo do item. */
export const DOCUMENTO_DO_ITEM = `${NOME_DO_ITEM}, ${PESSOA.rotulo}`;
export const COMPROVANTE_DO_REENVIO = 2;

const ITEM: ItemDoPedidoDeReenvioDto = {
  itemDoPedidoId: '0199e000-0000-7000-8000-0000000000a2',
  nome: NOME_DO_ITEM,
  explicacao: EXPLICACAO,
  documento: { exigenciaId: `exigencia-${LAUDO}` },
  pessoa: PESSOA,
  situacao: { codigo: 'ABERTO' as SituacaoDoItemDoPedidoCodigo, rotulo: 'Aberto' },
};
const REENVIADO: ItemDoPedidoDeReenvioDto = {
  ...ITEM,
  situacao: { codigo: 'REENVIADO' as SituacaoDoItemDoPedidoCodigo, rotulo: 'Reenviado' },
  recebidoEm: '2027-02-03T15:05:00Z',
  numeroDoComprovante: COMPROVANTE_DO_REENVIO,
};
export const PEDIDO: PedidoDeReenvioDto = {
  pedidoId: '0199e000-0000-7000-8000-0000000000a1',
  formularioCodigo: 'HABILITACAO',
  formularioTitulo: 'Habilitação',
  pedidoEm: '2027-02-03T12:00:00Z',
  fimDoPrazo: '2027-02-04T21:00:00Z',
  itens: [ITEM],
};
export const RECIBO: ReciboDoReenvioDto = {
  pedidoId: PEDIDO.pedidoId,
  formularioCodigo: PEDIDO.formularioCodigo,
  numeroInscricao: '2027000123',
  recebidoEm: '2027-02-03T15:05:00Z',
  numeroDoComprovante: COMPROVANTE_DO_REENVIO,
  itens: [{ itemDoPedidoId: ITEM.itemDoPedidoId, situacao: REENVIADO.situacao }],
};

/** O formulário e o pedido que a API guarda: o arquivo, já verificado ao ser lido, só vale depois do reenvio. */
export class FormularioComPedido extends FormularioComDocumentos {
  private pedido = PEDIDO;
  private reenviado = false;

  prorrogar(): void {
    this.pedido = { ...this.pedido, fimDoPrazo: FIM_PRORROGADO };
  }

  responderAosPedidos(): RespostaDaApi {
    const contentType = 'application/vnd.uniplus.pedidos-de-reenvio.v1+json';
    return { status: 200, contentType, corpo: [this.pedido] };
  }

  reenviar(rota: Route): RespostaDaApi {
    if (rota.request().headers()['if-match'] !== this.eTag) return VERSAO_ANTIGA;
    this.reenviado = true;
    this.pedido = { ...this.pedido, itens: [REENVIADO] };
    this.criarRevisao();
    const contentType = 'application/vnd.uniplus.recibo-do-reenvio.v1+json';
    return { status: 200, contentType, corpo: RECIBO, eTag: this.eTag };
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const fases = conteudo.documentos.fases.map((fase) => ({
      ...fase,
      documentos: fase.documentos.map((documento) => doItem(documento, !this.reenviado)),
    }));
    return { ...conteudo, documentos: { fases } };
  }
}

/** O documento como o do item pedido: o da pessoa da família, com o arquivo já reenviado ou não. */
function doItem(documento: Documento, daCorrecaoPendente: boolean): Documento {
  return {
    ...documento,
    nome: NOME_DO_ITEM,
    grupoCodigo: 'COMPOSICAO_FAMILIAR',
    ocorrenciaId: PESSOA.ocorrenciaId,
    arquivos: documento.arquivos.map((arquivo) => ({
      ...arquivo,
      situacao: VERIFICADO,
      daCorrecaoPendente,
    })),
  };
}

/** Responde à página do reenvio, para quem chega a ela por dentro do portal. */
export async function simularPedidos(
  page: Page,
  guardado = new FormularioComPedido(),
): Promise<void> {
  await simularFormularioGuardado(page, guardado);
  await simularEnvioDeDocumentos(page, guardado);
  await simularRespostasAosPedidos(page, guardado);
}

/** O que a API simulada diz dos pedidos e faz com o reenvio deles. */
interface PedidosGuardados {
  responderAosPedidos(): RespostaDaApi;
  reenviar(rota: Route): RespostaDaApi;
}

export async function simularRespostasAosPedidos(
  page: Page,
  guardado: PedidosGuardados,
): Promise<void> {
  await page.route(CAMINHO_DOS_PEDIDOS, (rota) => responder(rota, guardado.responderAosPedidos()));
  await page.route(CAMINHO_DO_REENVIO, (rota) => responder(rota, guardado.reenviar(rota)));
}

/** Abre a página pelo endereço dela, com login real e a API simulada com um pedido em aberto. */
export async function abrirPedidosDeReenvio(page: Page): Promise<FormularioComPedido> {
  const guardado = new FormularioComPedido();
  await abrirPaginaDosPedidos(page, () => simularPedidos(page, guardado));
  return guardado;
}

/** @param simular o que a API responde do formulário e dos pedidos, antes de a página pedir. */
export async function abrirPaginaDosPedidos(
  page: Page,
  simular: () => Promise<void>,
): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [CONVOCACAO_SIMULADA]);
  await simular();
  await page.goto(CAMINHO_DA_PAGINA);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(CAMINHO_DA_PAGINA),
  });
}
