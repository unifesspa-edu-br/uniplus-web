import { expect } from '@playwright/test';
import type { SituacaoDoPedidoCodigo } from '@uniplus/shared-data/autorizacao';

import {
  GESTOR_DE_ACESSOS,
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
  type RespostaDaApi,
} from './backend-real';
import { PDF_MINIMO, enviarPelaUrlAssinada } from './envio-de-arquivo';
import { ESPERA_DA_VERIFICACAO_MS, INTERVALO_DA_SONDAGEM_MS } from './prazos-da-api-real';
import { comTrava } from './trava-entre-processos';
import type { ValorDoContrato } from './valor-do-contrato';

interface PedidoCriado {
  readonly id: string;
  readonly situacao: ValorDoContrato<SituacaoDoPedidoCodigo>;
}

export interface PedidoDeConcessao {
  readonly beneficiario: string;
  readonly email: string;
  readonly contaId: string;
  readonly perfilId: string;
  readonly unidadeId: string | null;
}

interface PedidoListado {
  readonly id: string;
  readonly situacao: ValorDoContrato<SituacaoDoPedidoCodigo>;
  readonly beneficiario: { readonly email: string };
  readonly perfil: { readonly id: string };
  readonly escopo: { readonly unidadeId: string | null };
}

interface EtapaDoPedido {
  readonly nome: string;
  readonly executar: (pedido: PedidoDeConcessao, base: string) => Promise<RespostaDaApi>;
}

interface PedidoLido {
  readonly situacao: ValorDoContrato<SituacaoDoPedidoCodigo>;
  readonly solicitante: { readonly contaId: string };
  readonly termo: { readonly versaoId: string } | null;
}

interface AnexoParaEnvio {
  readonly id: string;
  readonly urlDeEnvio: string;
  readonly tipoDeMidia: string;
}

const POR_QUEM_APROVA_COMO_GESTOR = (p: PedidoDeConcessao): string =>
  p.beneficiario === GESTOR_DE_ACESSOS ? SEGUNDO_GESTOR_DE_ACESSOS : GESTOR_DE_ACESSOS;
const POR_QUEM_APROVA_COMO_PROTECAO = (p: PedidoDeConcessao): string =>
  p.beneficiario === REPRESENTANTE_DO_CONTROLADOR
    ? SUBSTITUTO_DO_REPRESENTANTE
    : REPRESENTANTE_DO_CONTROLADOR;

const postar = (quem: string, caminho: string, corpo?: unknown): Promise<RespostaDaApi> =>
  chamarApi(quem, 'POST', caminho, { corpo });

/**
 * Cada situação em andamento tem a etapa que a resolve; qualquer outra encerra o pedido. O
 * documento de designação (perfil de governança) é anexado por quem solicitou, em PDF, pela URL
 * assinada; o pedido só segue depois que a API verifica o arquivo.
 */
const ETAPAS_POR_SITUACAO: Readonly<Partial<Record<SituacaoDoPedidoCodigo, EtapaDoPedido>>> = {
  AGUARDANDO_DOCUMENTO: { nome: 'anexo do documento de designação', executar: anexarDocumento },
  AGUARDANDO_BENEFICIARIO: {
    nome: 'aceite da pessoa beneficiária',
    executar: aceitarComOTermo,
  },
  AGUARDANDO_GESTOR: {
    nome: 'aprovação funcional',
    executar: (p, base) => postar(POR_QUEM_APROVA_COMO_GESTOR(p), `${base}/aprovacoes`, {}),
  },
  AGUARDANDO_PROTECAO_DE_DADOS: {
    nome: 'aprovação da proteção de dados',
    executar: (p, base) => postar(POR_QUEM_APROVA_COMO_PROTECAO(p), `${base}/aprovacoes`, {}),
  },
};

const ROTA_DOS_PEDIDOS = '/api/autorizacao/pedidos-de-concessao';
const JUSTIFICATIVA = 'Acesso para a simulação ponta a ponta da projeção por proteção.';

export async function pedirEAprovarConcessao(pedido: PedidoDeConcessao): Promise<void> {
  const emAndamento = await pedidoEmAndamento(pedido);
  const alvo = emAndamento ?? (await solicitarConcessao(pedido));
  await conduzirPedido(pedido, alvo.id, alvo.situacao.codigo);
}

/** O pedido ativo igual (mesma pessoa, perfil e escopo) que uma execução interrompida deixou. */
async function pedidoEmAndamento(pedido: PedidoDeConcessao): Promise<PedidoListado | undefined> {
  return acharNaListagem<PedidoListado>(
    POR_QUEM_APROVA_COMO_GESTOR(pedido),
    `${ROTA_DOS_PEDIDOS}?fila=todos&limit=100`,
    (p) =>
      p.situacao.codigo in ETAPAS_POR_SITUACAO &&
      p.beneficiario.email.toLowerCase() === pedido.email.toLowerCase() &&
      p.perfil.id === pedido.perfilId &&
      (p.escopo.unidadeId ?? null) === pedido.unidadeId,
  );
}

/** Executa só as etapas que faltam, a partir da situação em que o pedido está. */
async function conduzirPedido(
  pedido: PedidoDeConcessao,
  pedidoId: string,
  situacaoInicial: SituacaoDoPedidoCodigo,
): Promise<void> {
  const base = `${ROTA_DOS_PEDIDOS}/${pedidoId}`;
  let situacao = situacaoInicial;
  let etapa = ETAPAS_POR_SITUACAO[situacao];
  while (etapa !== undefined) {
    situacao = await avancar(etapa, situacao, pedido, base);
    etapa = ETAPAS_POR_SITUACAO[situacao];
  }
}

/** Executa a etapa e espera o pedido sair da situação que ela resolve; devolve a seguinte. */
async function avancar(
  etapa: EtapaDoPedido,
  situacao: SituacaoDoPedidoCodigo,
  pedido: PedidoDeConcessao,
  base: string,
): Promise<SituacaoDoPedidoCodigo> {
  const resposta = await etapa.executar(pedido, base);
  const contexto = `${etapa.nome} do pedido ${base} de ${pedido.beneficiario}`;
  expect(resposta.status, `${contexto}: ${JSON.stringify(resposta.corpo)}`).toBe(200);
  const seguinte = await aguardarSairDe(situacao, pedido, base);
  if (seguinte === null) throw new Error(`O pedido seguiu em "${situacao}" após ${contexto}.`);
  return seguinte;
}

async function lerPedido(pedido: PedidoDeConcessao, base: string): Promise<PedidoLido> {
  const lido = await chamarApi<PedidoLido>(POR_QUEM_APROVA_COMO_GESTOR(pedido), 'GET', base);
  expect(
    lido.status,
    `ler o pedido ${base} de ${pedido.beneficiario}: ${JSON.stringify(lido.corpo)}`,
  ).toBe(200);
  return lido.corpo;
}

/**
 * A situação seguinte ao passo, ou `null` se o pedido não sair dela no prazo; espera a verificação
 * do anexo, que é assíncrona.
 */
async function aguardarSairDe(
  situacao: SituacaoDoPedidoCodigo,
  pedido: PedidoDeConcessao,
  base: string,
): Promise<SituacaoDoPedidoCodigo | null> {
  const limite = Date.now() + ESPERA_DA_VERIFICACAO_MS;
  for (;;) {
    const atual = (await lerPedido(pedido, base)).situacao.codigo;
    if (atual !== situacao) return atual;
    if (Date.now() > limite) return null;
    await new Promise((resolver) => setTimeout(resolver, INTERVALO_DA_SONDAGEM_MS));
  }
}

/** Quem solicitou o pedido é quem anexa: a tela só oferece o anexo ao solicitante. */
async function solicitanteDoPedido(pedido: PedidoDeConcessao, base: string): Promise<string> {
  const { solicitante } = await lerPedido(pedido, base);
  for (const candidato of [SOLICITANTE_DE_PEDIDOS, 'isabella.figueiredo']) {
    if (identidadeDoToken(await tokenDaPersona(candidato)).sub === solicitante.contaId)
      return candidato;
  }
  throw new Error(
    `O solicitante do pedido ${base} (${solicitante.contaId}) não é uma persona conhecida.`,
  );
}

/** Registra o anexo, envia o PDF pela URL assinada e confirma com o ETag; devolve a resposta da confirmação. */
async function anexarDocumento(pedido: PedidoDeConcessao, base: string): Promise<RespostaDaApi> {
  const solicitante = await solicitanteDoPedido(pedido, base);
  const registro = await postar(solicitante, `${base}/anexos`, { tamanhoDoPdf: PDF_MINIMO.length });
  expect(
    registro.status,
    `registrar o anexo do pedido ${base}: ${JSON.stringify(registro.corpo)}`,
  ).toBe(201);
  const { id, urlDeEnvio, tipoDeMidia } = registro.corpo as AnexoParaEnvio;
  const etag = await enviarPelaUrlAssinada(urlDeEnvio, tipoDeMidia, PDF_MINIMO);
  return postar(solicitante, `${base}/anexos/${id}/confirmacao`, { etag });
}

/** Quem solicita é sempre um terceiro: a persona de pedidos, ou a outra quando ela é a beneficiária. */
function solicitantePara(beneficiario: string): string {
  return (
    [SOLICITANTE_DE_PEDIDOS, 'isabella.figueiredo'].find((u) => u !== beneficiario) ??
    SOLICITANTE_DE_PEDIDOS
  );
}

const ROTA_DO_TERMO = '/api/autorizacao/termos-de-responsabilidade';

/**
 * O perfil protegido exige um termo de confidencialidade e responsabilidade publicado: sem versão vigente, o gestor de
 * acessos publica uma, com o texto da simulação.
 */
function garantirTermoVigente(): Promise<string> {
  return comTrava(chaveDaBase('termo'), lerOuPublicarTermo);
}

async function lerOuPublicarTermo(): Promise<string> {
  const vigente = await chamarApi<{ id: string }>(
    GESTOR_DE_ACESSOS,
    'GET',
    `${ROTA_DO_TERMO}/vigente`,
  );
  if (vigente.status === 200) return vigente.corpo.id;
  // Só o 404 diz que não há versão publicada: outra recusa não vira publicação.
  expect(vigente.status, `ler o termo vigente: ${JSON.stringify(vigente.corpo)}`).toBe(404);
  const publicada = await postar(GESTOR_DE_ACESSOS, `${ROTA_DO_TERMO}/versoes`, VERSAO_INICIAL);
  expect(publicada.status, `publicar o termo: ${JSON.stringify(publicada.corpo)}`).toBe(201);
  return (publicada.corpo as { id: string }).id;
}

const TEXTO_DO_TERMO =
  'Termo de confidencialidade e responsabilidade da simulação ponta a ponta. Quem recebe acesso a dado pessoal ou ' +
  'sensível usa o dado só para a finalidade do processo seletivo, não o copia nem o compartilha ' +
  'fora do sistema, e comunica à gestão de acessos qualquer uso indevido de que tenha conhecimento.';
const VERSAO_INICIAL = {
  texto: TEXTO_DO_TERMO,
  ato: 'Portaria da simulação ponta a ponta',
  versaoVigenteEsperadaId: null,
  exigeNovoAceiteDeQuemJaTemAcesso: true,
};

/** A pessoa beneficiária aceita apresentando a versão do termo fixada no pedido, quando há uma. */
async function aceitarComOTermo(pedido: PedidoDeConcessao, base: string): Promise<RespostaDaApi> {
  const { termo } = await lerPedido(pedido, base);
  const corpo = termo === null ? undefined : { termoVersaoApresentadaId: termo.versaoId };
  return postar(pedido.beneficiario, `${base}/aceite`, corpo);
}

/** O corpo do pedido: o perfil de governança declara o documento, e a versão do termo vai quando o perfil a exige. */
function corpoDoPedido(
  { email, perfilId, unidadeId }: PedidoDeConcessao,
  termoVersaoApresentadaId: string | null,
) {
  return {
    beneficiarioEmail: email,
    perfilId,
    unidadeId,
    justificativa: JUSTIFICATIVA,
    anexaraDocumento: perfilId === PERFIL_DO_REPRESENTANTE,
    termoVersaoApresentadaId,
  };
}

/** Um terceiro solicita a concessão; devolve o pedido criado. */
async function solicitarConcessao(pedido: PedidoDeConcessao): Promise<PedidoCriado> {
  const termo = await garantirTermoVigente();
  const comTermo = await criarPedido(pedido, termo);
  const criado = semTermoExigido(comTermo) ? await criarPedido(pedido, null) : comTermo;
  expect(
    criado.status,
    `solicitação do pedido de ${pedido.beneficiario}: ${JSON.stringify(criado.corpo)}`,
  ).toBe(201);
  return criado.corpo;
}

/** O perfil que não é protegido recusa a versão do termo: o pedido se refaz sem ela. */
function semTermoExigido(resposta: RespostaDaApi<PedidoCriado>): boolean {
  return (
    resposta.status === 422 &&
    JSON.stringify(resposta.corpo).includes('pedido.apresentacao_do_termo_invalida')
  );
}

function criarPedido(pedido: PedidoDeConcessao, termo: string | null) {
  return chamarApi<PedidoCriado>(solicitantePara(pedido.beneficiario), 'POST', ROTA_DOS_PEDIDOS, {
    corpo: corpoDoPedido(pedido, termo),
  });
}
