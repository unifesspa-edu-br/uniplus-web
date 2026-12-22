import type { TipoDeEscopoCodigo } from '@uniplus/shared-data/autorizacao';

import {
  PERFIL_DO_REPRESENTANTE,
  REPRESENTANTE_DO_CONTROLADOR,
  SEGUNDO_GESTOR_DE_ACESSOS,
  SOLICITANTE_DE_PEDIDOS,
  SUBSTITUTO_DO_REPRESENTANTE,
  acharNaListagem,
  chamarApi,
  chaveDaBase,
  identidadeDoToken,
  tokenDaPersona,
} from './backend-real';
import { pedirEAprovarConcessao, type PedidoDeConcessao } from './pedidos-de-concessao-reais';
import { comTrava } from './trava-entre-processos';
import type { ValorDoContrato } from './valor-do-contrato';

interface ConcessaoExistente {
  readonly beneficiario: { readonly contaId: string };
  readonly escopo: { readonly unidadeId: string | null };
  readonly ativa: boolean;
}

/**
 * Concede o perfil à persona pelo fluxo real de pedido: um terceiro solicita, a persona aceita,
 * o gestor de acessos aprova a adequação funcional e, quando o perfil traz dado pessoal ou
 * sensível, um Representante do controlador aprova a segunda etapa. Idempotente: concessão ativa
 * igual não é pedida de novo, e pedido em andamento é retomado. Antes, garante o titular e o
 * substituto do Representante, porque são eles que aprovam a segunda etapa.
 */
export async function garantirConcessao(
  beneficiario: string,
  perfilId: string,
  unidadeDaConcessao: string,
): Promise<void> {
  if (perfilId !== PERFIL_DO_REPRESENTANTE) {
    await garantirRepresentantes();
  }
  const pedido = await pedidoDaConcessao(beneficiario, perfilId, unidadeDaConcessao);
  // A consulta fica dentro da trava: quem esperou acha a concessão do outro e não pede de novo.
  const chave = chaveDaBase('concessao', pedido.contaId, perfilId);
  await comTrava(chave, () => concederSeFaltar(pedido));
}

async function concederSeFaltar(pedido: PedidoDeConcessao): Promise<void> {
  if (!(await concessaoAtiva(pedido))) await pedirEAprovarConcessao(pedido);
}

/** O pedido que concede o perfil à persona: a unidade só vale no perfil de escopo de unidade. */
async function pedidoDaConcessao(
  beneficiario: string,
  perfilId: string,
  unidadeDaConcessao: string,
): Promise<PedidoDeConcessao> {
  const unidadeId = (await temEscopoDeUnidade(perfilId)) ? unidadeDaConcessao : null;
  const { sub: contaId, email } = identidadeDoToken(await tokenDaPersona(beneficiario));
  return { beneficiario, email, contaId, perfilId, unidadeId };
}

async function temEscopoDeUnidade(perfilId: string): Promise<boolean> {
  const perfil = await acharNaListagem<{
    id: string;
    escopo: ValorDoContrato<`${TipoDeEscopoCodigo}`>;
  }>(
    SOLICITANTE_DE_PEDIDOS,
    '/api/autorizacao/perfis-para-pedido?limit=100',
    (p) => p.id === perfilId,
  );
  return perfil?.escopo.codigo === 'UNIDADE';
}

let representantesGuardados: Promise<void> | undefined;

/**
 * Garante o titular e o substituto do Representante do controlador, que decidem a etapa da
 * proteção de dados (ADR-0162). Chamar antes de qualquer decisão nessa etapa. Idempotente: com os
 * dois designados, nada muda; numa base nova, designa os dois pelo mesmo fluxo de pedido. O
 * titular entra pela dispensa de designação, que só vale enquanto não há Representante vigente,
 * então só o gestor aprova; o substituto passa pela segunda etapa, decidida pelo titular. Os
 * decisores das duas etapas nunca coincidem: o gestor é `GESTOR_DE_ACESSOS` ou o segundo, e o
 * Representante é o titular ou o substituto.
 */
export function garantirRepresentantes(): Promise<void> {
  representantesGuardados ??= designarRepresentantes().catch((erro: unknown) => {
    // Falha não fica guardada: a spec seguinte tenta a designação de novo.
    representantesGuardados = undefined;
    throw erro;
  });
  return representantesGuardados;
}

async function designarRepresentantes(): Promise<void> {
  await conferirBaseDosRepresentantes();
  await garantirConcessao(REPRESENTANTE_DO_CONTROLADOR, PERFIL_DO_REPRESENTANTE, '');
  await garantirConcessao(SUBSTITUTO_DO_REPRESENTANTE, PERFIL_DO_REPRESENTANTE, '');
}

/**
 * A preparação só sabe decidir a segunda etapa como o titular ou o substituto. Se a base tem
 * outro Representante vigente e nenhum dos dois, a dispensa de designação não se aplica e ninguém
 * que a simulação conhece decide o pedido do titular: falha antes, dizendo qual base se espera.
 */
async function conferirBaseDosRepresentantes(): Promise<void> {
  const vigentes = await contasDosRepresentantesVigentes();
  const conhecidos = await Promise.all(
    [REPRESENTANTE_DO_CONTROLADOR, SUBSTITUTO_DO_REPRESENTANTE].map(
      async (persona) => identidadeDoToken(await tokenDaPersona(persona)).sub,
    ),
  );
  if (vigentes.length === 0 || vigentes.some((contaId) => conhecidos.includes(contaId))) return;
  throw new Error(
    `A base tem Representante do controlador vigente que não é ${REPRESENTANTE_DO_CONTROLADOR} nem ${SUBSTITUTO_DO_REPRESENTANTE}. ` +
      'A preparação espera uma base sem Representante vigente ou com um desses dois designado; recrie a base ou designe um deles.',
  );
}

async function contasDosRepresentantesVigentes(): Promise<string[]> {
  const ativas = await chamarApi<ConcessaoExistente[]>(
    SEGUNDO_GESTOR_DE_ACESSOS,
    'GET',
    `/api/autorizacao/concessoes?perfil=${PERFIL_DO_REPRESENTANTE}&situacao=ATIVA&limit=100`,
  );
  return ativas.corpo.filter((concessao) => concessao.ativa).map((c) => c.beneficiario.contaId);
}

async function concessaoAtiva(pedido: PedidoDeConcessao): Promise<boolean> {
  const ativas = await chamarApi<ConcessaoExistente[]>(
    SEGUNDO_GESTOR_DE_ACESSOS,
    'GET',
    `/api/autorizacao/concessoes?perfil=${pedido.perfilId}&situacao=ATIVA&limit=100`,
  );
  return ativas.corpo.some((concessao) => concedeOPedido(concessao, pedido));
}

/** A concessão ativa da mesma pessoa, no mesmo escopo, já atende o pedido. */
function concedeOPedido(concessao: ConcessaoExistente, pedido: PedidoDeConcessao): boolean {
  return (
    concessao.ativa &&
    concessao.beneficiario.contaId === pedido.contaId &&
    (concessao.escopo.unidadeId ?? null) === pedido.unidadeId
  );
}
