import type { Page } from '@playwright/test';
import type {
  PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { COM_PRAZO_ABERTO, responder, simularFormularioDaConvocacao } from './convocacao-simulada';
import { keycloakLogin } from './keycloak-login';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  PROCESSO_SIMULADO_ID,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

const CAMINHO_DA_PAGINA = `/inscricao/${PROCESSO_SIMULADO_ID}/convocacoes/${CONVOCACAO_SIMULADA.id}/pedidos-de-reenvio`;
const CAMINHO_DOS_PEDIDOS =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/convocacoes\/[^/]+\/pedidos-de-reenvio$/;

/** Um texto sem onde quebrar, para provar que a página o quebra em tela estreita. */
export const EXPLICACAO =
  'A imagem está cortada. Envie a página inteira do arquivo comprovante_de_residencia_frente_e_verso_digitalizado_em_alta_resolucao.pdf';
/** 23h59 de 5 de fevereiro em Belém. */
export const FIM_PRORROGADO = '2027-02-06T02:59:00Z';

const PEDIDO: PedidoDeReenvioDto = {
  pedidoId: '0199e000-0000-7000-8000-0000000000a1',
  formularioCodigo: 'HABILITACAO',
  formularioTitulo: 'Habilitação',
  pedidoEm: '2027-02-03T12:00:00Z',
  fimDoPrazo: '2027-02-04T21:00:00Z',
  itens: [
    {
      itemDoPedidoId: '0199e000-0000-7000-8000-0000000000a2',
      nome: 'Comprovante de residência',
      explicacao: EXPLICACAO,
      documento: { exigenciaId: '0199e000-0000-7000-8000-0000000000a3' },
      pessoa: { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' },
      situacao: { codigo: 'ABERTO' as SituacaoDoItemDoPedidoCodigo, rotulo: 'Aberto' },
    },
  ],
};

/** O que a API simulada devolve; o teste troca os pedidos para simular uma mudança no servidor. */
export interface PedidosGuardados {
  pedidos: readonly PedidoDeReenvioDto[];
}

export function prorrogado(pedidos: readonly PedidoDeReenvioDto[]): readonly PedidoDeReenvioDto[] {
  return pedidos.map((pedido) => ({ ...pedido, fimDoPrazo: FIM_PRORROGADO }));
}

async function simularPedidos(page: Page, guardado: PedidosGuardados): Promise<void> {
  const contentType = 'application/vnd.uniplus.pedidos-de-reenvio.v1+json';
  await page.route(CAMINHO_DOS_PEDIDOS, (rota) =>
    responder(rota, { status: 200, contentType, corpo: guardado.pedidos }),
  );
}

/** Abre a página pelo endereço dela, com login real e a API simulada com um pedido em aberto. */
export async function abrirPedidosDeReenvio(page: Page): Promise<PedidosGuardados> {
  const guardado: PedidosGuardados = { pedidos: [PEDIDO] };
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [CONVOCACAO_SIMULADA]);
  await simularFormularioDaConvocacao(page, COM_PRAZO_ABERTO);
  await simularPedidos(page, guardado);
  await page.goto(CAMINHO_DA_PAGINA);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(CAMINHO_DA_PAGINA),
  });
  return guardado;
}
