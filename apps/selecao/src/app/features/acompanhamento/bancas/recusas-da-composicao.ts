import {
  MENSAGEM_SEM_RESPOSTA,
  ehFalhaDoCliente,
  paginaDoErro,
  type ProblemDetails,
} from '@uniplus/shared-core/http';

import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import type { RecusaDoComando } from './envio-do-comando';
import { LIMITE_DA_PORTARIA, LIMITE_DO_MOTIVO } from './situacao-da-composicao';

const PREFIXO = 'uniplus.selecao.banca.';

/** Dito pela API e também ao conferir o campo antes de enviar. */
export const TEXTO_DO_INICIO_DA_VIGENCIA =
  'Informe a data e a hora em que a designação começa a valer.';

/**
 * O que cada recusa da composição de uma banca quer dizer e o que fazer. Os códigos são os que a
 * API declara para as rotas de composição, designação, confirmação, revogação e substituição.
 */
export const TEXTOS_DAS_RECUSAS_DA_COMPOSICAO: Readonly<Record<string, string>> = {
  motivo_invalido: `O motivo da substituição não é válido. Informe um motivo com até ${LIMITE_DO_MOTIVO} caracteres.`,
  funcao_incompativel:
    'A presidência e a vice-presidência só podem ser de pessoas titulares. Troque a função ou a titularidade da pessoa.',
  identificacao_da_pessoa_invalida:
    'A identificação da pessoa não é válida. Consulte a conta pelo CPF de novo e inclua a pessoa.',
  conta_nao_encontrada:
    'Não há conta no Uni+ para este CPF. Peça à pessoa que acesse o Uni+ uma vez e consulte de novo.',
  limite_de_consultas_excedido:
    'Você atingiu o limite de consultas de conta por hora. Aguarde antes de consultar de novo.',
  consulta_de_conta_indisponivel:
    'A consulta de conta está indisponível no momento. Tente de novo daqui a pouco.',
  inicio_da_vigencia_obrigatorio: TEXTO_DO_INICIO_DA_VIGENCIA,
  nao_encontrada:
    'A banca não consta na configuração publicada do processo, ou você não tem acesso à unidade que responde por ela. Atualize a página e confira a banca.',
  titularidade_desconhecida: 'A titularidade informada não existe. Escolha titular ou suplente.',
  funcao_desconhecida:
    'A função informada não existe. Escolha presidência, vice-presidência ou integrante.',
  vigencia_invalida:
    'O fim da vigência precisa ser posterior ao início. Corrija a data de fim ou deixe o fim em aberto.',
  pessoa_repetida_na_composicao:
    'A pessoa já consta na composição desta banca em um período que se sobrepõe ao informado. Ajuste o período ou escolha outra pessoa.',
  impedida_por_inscricao_no_processo:
    'A pessoa tem inscrição enviada neste processo seletivo e não pode compor a banca. Escolha outra pessoa.',
  designacao_ja_registrada:
    'Esta designação já foi confirmada e não pode ser retirada. Para encerrá-la, use a revogação.',
  periodo_sobreposto:
    'O período se sobrepõe ao de outra substituição já registrada. Escolha um período que não coincida com o dela.',
  periodo_fora_da_vigencia:
    'O período da substituição está fora da vigência da designação. Ajuste as datas de início e de fim.',
  periodo_da_substituicao_invalido:
    'O fim da substituição precisa ser posterior ao início. Corrija as datas.',
  substituida_nao_e_titular:
    'Só se substitui a presidência de quem é titular, com designação confirmada e vigente. Escolha outra designação.',
  forma_da_substituta_invalida:
    'Indique quem substitui de uma só forma: uma designação que já existe, ou os dados de um suplente novo da portaria.',
  substituta_nao_e_vice:
    'Quem substitui precisa ser a vice-presidência vigente da banca. Escolha a designação da vice-presidência.',
  substituta_nao_e_suplente:
    'Quem substitui precisa ser suplente da banca, com designação confirmada e vigente. Escolha outro suplente.',
  atua_em_banca_paralela_no_periodo:
    'A pessoa que substitui atua em outra banca paralela nesse período. Escolha outra pessoa ou outro período.',
  designacao_em_montagem:
    'Esta pessoa ainda está em montagem e não foi confirmada, então não há o que revogar. Use «Retirar» para tirá-la da composição.',
  designacao_ja_revogada:
    'Esta designação já foi revogada. Atualize a composição para ver a situação atual.',
  substituicao_sem_efeito:
    'Esta substituição não tem mais período a encurtar. Atualize a composição e confira o período.',
  designacao_nao_encontrada:
    'A designação não foi encontrada. Atualize a composição e tente de novo.',
  substituicao_nao_encontrada:
    'A substituição não foi encontrada, ou você não tem acesso à banca. Atualize a composição e tente de novo.',
  conflito_de_concorrencia:
    'A banca foi alterada por outra pessoa enquanto você trabalhava. Atualize a composição e repita a operação se ela ainda for necessária.',
  configuracao_nao_publicada:
    'A banca não consta na configuração publicada do processo. Publique o processo com a banca declarada, ou aguarde a retificação que a inclui, e tente de novo.',
  portaria_invalida: `Informe o número completo da portaria, com 1 a ${LIMITE_DA_PORTARIA} caracteres.`,
  sem_designacao_em_montagem:
    'Não há ninguém em montagem para confirmar. Inclua as pessoas que faltam e confirme de novo.',
  titulares_fora_do_declarado:
    'A quantidade de titulares não é a que a banca declara. Inclua ou retire titulares até chegar à quantidade declarada e confirme de novo.',
  suplentes_acima_do_declarado:
    'Há mais suplentes do que o máximo que a banca declara. Retire os que passam do máximo e confirme de novo.',
  presidencia_fora_do_declarado:
    'A composição precisa de uma presidência titular, e de uma só. Ajuste as funções e confirme de novo.',
  vice_fora_do_declarado:
    'A banca só pode ter vice-presidência titular quando a declara, e uma só. Ajuste as funções e confirme de novo.',
  titular_em_banca_paralela:
    'Uma das pessoas já é titular de outra banca paralela do mesmo tipo e da mesma competência. Escolha outra pessoa como titular, ou retire a designação dela na outra banca, antes de confirmar.',
};

function sufixoDoCodigo(codigo: string): string {
  return codigo.startsWith(PREFIXO) ? codigo.slice(PREFIXO.length) : codigo;
}

function textoDoCodigo(codigo: string, mensagemDaApi: string): string {
  const proprio = codigo.startsWith(PREFIXO)
    ? TEXTOS_DAS_RECUSAS_DA_COMPOSICAO[sufixoDoCodigo(codigo)]
    : undefined;
  return proprio ?? mensagemDaApi;
}

/** O que dizer quando o servidor pode ter executado o comando sem confirmar. */
export const TEXTO_DA_RESPOSTA_INCERTA =
  'Não recebemos a resposta do servidor e não sabemos se a operação foi feita. Pode tentar de novo: o sistema não repete o que já tiver sido feito. Para conferir, atualize a composição da banca.';

function causaDaRecusa(
  problema: ProblemDetails,
  codigo: string,
  mensagemDaApi: string,
): RecusaDoCampo {
  return {
    codigo,
    mensagem: textoDoCodigo(codigo, mensagemDaApi),
    pagina: paginaDoErro(problema, codigo),
  };
}

function causasDaRecusa(problema: ProblemDetails): readonly RecusaDoCampo[] {
  if (ehFalhaDoCliente(problema)) {
    return [{ codigo: problema.code, mensagem: MENSAGEM_SEM_RESPOSTA, pagina: null }];
  }
  const causas = problema.errors ?? [];
  if (causas.length === 0) {
    return [causaDaRecusa(problema, problema.code, problema.detail ?? problema.title)];
  }
  return causas.map((causa) => causaDaRecusa(problema, causa.code, causa.message));
}

/**
 * Os textos da recusa da API, um para cada causa, sem repetição e na ordem em que a API as deu.
 * Código da composição vira a orientação própria; qualquer outro (permissão, chave de idempotência,
 * limite de tamanho) mostra a mensagem que a API enviou, que já está em português.
 */
export function mensagensDaRecusaDaComposicao(problema: ProblemDetails): readonly string[] {
  return [...new Set(causasDaRecusa(problema).map((causa) => causa.mensagem))];
}

function mesmaCausa(a: RecusaDoCampo, b: RecusaDoCampo): boolean {
  return a.codigo === b.codigo && a.mensagem === b.mensagem;
}

/** A recusa pronta para a tela: o texto de cada campo, as causas do aviso do diálogo e se o resultado é incerto. */
export interface RecusaVista {
  readonly campos: Readonly<Record<string, string>>;
  readonly gerais: readonly RecusaDoCampo[];
  readonly incerta: boolean;
}

/**
 * Distribui as causas da recusa: a que cabe a um campo, pelo mapa de código para campo de quem
 * pergunta, marca o campo com o texto da primeira causa dele. Todas as causas, com código e página
 * que as explica, aparecem também no aviso do diálogo, já que o campo só leva o texto.
 */
export function recusaVista(
  recusa: RecusaDoComando | null,
  campoDoCodigo: Readonly<Record<string, string>>,
): RecusaVista {
  const campos: Record<string, string> = {};
  const gerais: RecusaDoCampo[] = [];
  for (const causa of recusa?.problema ? causasDaRecusa(recusa.problema) : []) {
    const campo = campoDoCodigo[sufixoDoCodigo(causa.codigo)];
    if (campo !== undefined) campos[campo] ??= causa.mensagem;
    if (!gerais.some((g) => mesmaCausa(g, causa))) gerais.push(causa);
  }
  return { campos, gerais, incerta: recusa?.incerta ?? false };
}

/** O texto do campo: a recusa da API vence a de preenchimento, que só vale se a pessoa já tentou enviar. */
export function erroDoCampo(
  recusa: RecusaVista,
  campo: string,
  erroDePreenchimento: string,
): string {
  return recusa.campos[campo] ?? erroDePreenchimento;
}
