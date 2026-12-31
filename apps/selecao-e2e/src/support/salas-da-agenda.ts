import { expect, type Page } from '@playwright/test';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { ACOES, SESSAO_POR_VIDEO } from '../fixtures/sessoes-da-banca';
import {
  atenderPedido,
  problema,
  type PedidoRecebido,
  type Resposta,
} from './api-da-lista-da-banca';
import { abrirAgenda } from './api-das-sessoes-da-banca';

type Sala = NonNullable<SessaoAgendadaDto['salaDaEntrevista']>;
type Convites = NonNullable<SessaoAgendadaDto['convitesDaEntrevista']>;
const pronta = { codigo: 'PRONTA' as Sala['codigo'], rotulo: 'Pronta' };
export const SESSOES_COM_SALAS = [
  {
    ...SESSAO_POR_VIDEO,
    salaDaEntrevista: { codigo: 'POR_CRIAR' as Sala['codigo'], rotulo: 'Criando' },
    salaDaDiscussao: pronta,
    convitesDaDiscussao: { codigo: 'ENVIADOS' as Convites['codigo'], rotulo: 'Enviados' },
  },
  {
    ...SESSAO_POR_VIDEO,
    id: '00000000-0000-4000-8000-00000000e103',
    salaDaEntrevista: pronta,
    convitesDaEntrevista: {
      codigo: 'ENVIADOS_SEM_TODA_A_BANCA' as Convites['codigo'],
      rotulo: 'Falta e-mail',
    },
    salaDaDiscussao: { codigo: 'NAO_CRIADA' as Sala['codigo'], rotulo: 'Não criada' },
  },
];

export const SESSAO_COM_ACOES = {
  ...SESSAO_POR_VIDEO,
  acoes: {
    ...ACOES,
    tentarSalasDeNovo: { permitida: true },
    informarLinkDaEntrevista: { permitida: true },
    informarLinkDaDiscussao: { permitida: true },
  },
};

export const RECUSAS = [
  { field: 'linkDaEntrevista', code: 'teste.entrevista', message: 'Entrevista recusada' },
  { field: 'linkDaDiscussao', code: 'teste.discussao', message: 'Discussão recusada' },
];

export async function instalarEnvios(page: Page, resposta: Resposta): Promise<PedidoRecebido[]> {
  const pedidos: PedidoRecebido[] = [];
  await page.route(/\/sessoes\/[^/]+\/(links|salas\/tentativas)$/, (route) =>
    atenderPedido(route, pedidos, () => resposta),
  );
  return pedidos;
}

export async function abrirDialogoComRecusas(page: Page): Promise<void> {
  await abrirAgenda(page, { sessoes: [SESSAO_COM_ACOES] });
  await instalarEnvios(page, problema(422, 'teste.recusa', 'Links recusados', RECUSAS));
  await page.getByRole('button', { name: /^Informar link/ }).click();
  const dialogo = page.getByRole('dialog', { name: 'Informar link' });
  await dialogo.getByLabel('Link da entrevista').fill('inválido');
  await dialogo.getByLabel('Link da discussão').fill('inválido');
  await dialogo.getByRole('button', { name: 'Informar link' }).click();
  await expect(dialogo.getByLabel('Link da discussão')).toHaveAccessibleDescription(
    /Discussão recusada/,
  );
}
