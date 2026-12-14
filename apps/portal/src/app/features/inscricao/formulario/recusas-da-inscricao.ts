import {
  type CausaDeCampo,
  type ProblemValidationError,
  distribuirCausas,
} from '@uniplus/shared-core/http';
import type { ErroDoServidor } from '@uniplus/shared-inscricao/formulario';
import { SituacaoInscricaoCodigo, type InscricaoDto } from '@uniplus/shared-data/selecao';

/**
 * As recusas de quem gravou sobre uma revisão defasada: outra janela gravou, ou a retificação trocou a
 * versão do formulário. A inscrição enviada noutra janela também é mudança que esta tela não viu:
 * relê-la troca o rascunho pela correção por novo envio.
 */
export const CONFLITOS: ReadonlySet<string> = new Set([
  'uniplus.selecao.inscricao.precondicao_falhou',
  'uniplus.selecao.inscricao.conflito_de_concorrencia',
  'uniplus.selecao.inscricao.rascunho_so_antes_do_envio',
]);

export const TEXTOS_DO_CONFLITO = {
  envio:
    'A inscrição já foi enviada e o rascunho não foi salvo. Confira suas alterações e envie novamente a inscrição para que tenham validade.',
  versao:
    'Recarregamos a inscrição porque o formulário mudou. Confira suas respostas e tente novamente.',
  outra:
    'Recarregamos a inscrição. Outra janela alterou suas respostas. Confira e tente novamente.',
} as const;

export function causaDoConflito(
  inscricao: InscricaoDto,
  versao: string | undefined,
  causa: keyof typeof TEXTOS_DO_CONFLITO,
  jaEnviada: boolean,
): keyof typeof TEXTOS_DO_CONFLITO {
  if (!jaEnviada && inscricao.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA) return 'envio';
  return inscricao.formulario.versaoFormularioId !== versao ? 'versao' : causa;
}

/** O campo em que o servidor devolve a recusa da oferta de curso. */
const CAMPO_DA_OFERTA = 'ofertaCursoId';
/** O campo em que o servidor devolve a recusa da 2ª opção de curso. */
const CAMPO_DA_SEGUNDA_OPCAO = 'ofertaCursoSegundaOpcaoId';
/** Recusas da 2ª opção que nascem da 1ª: trocar a 1ª as desfaz; as demais ficam até a 2ª mudar. */
export const RECUSAS_DA_SEGUNDA_QUE_VEM_DA_PRIMEIRA: ReadonlySet<string> = new Set([
  'uniplus.selecao.inscricao.segunda_opcao_igual_a_primeira',
  'uniplus.selecao.inscricao.segunda_opcao_sem_primeira',
]);

/** As recusas do servidor separadas pelo lugar onde a tela as mostra. */
export interface RecusasSeparadas {
  /** As que apontam um campo do formulário. */
  readonly porCampo: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[];
  /** As mensagens das recusas da 1ª opção de curso, juntas, se houve. */
  readonly daOferta: string | null;
  /** As recusas da 2ª opção de curso, se houve. */
  readonly daSegunda: RecusaDaSegundaOpcao | null;
  /** As que não apontam campo algum: vão à mensagem geral. */
  readonly gerais: readonly string[];
}

/** As mensagens das recusas da 2ª opção de curso e o código que decide quando elas se desfazem. */
export interface RecusaDaSegundaOpcao {
  readonly mensagem: string;
  readonly codigo: string;
}

/** Junta os textos presentes numa mensagem só; nulo quando não há nenhum. */
export function juntarTextos(textos: readonly (string | null)[]): string | null {
  const presentes = textos.filter((texto) => texto !== null);
  return presentes.length === 0 ? null : presentes.join(' ');
}

/**
 * Separa as recusas do servidor entre as de campo, as das opções de curso e as gerais, sem perder
 * nenhuma; o texto é o da API. Várias causas da mesma opção de curso saem juntas.
 */
export function separarRecusas(
  erros: readonly ProblemValidationError[] | undefined,
): RecusasSeparadas {
  const { porCampo, gerais } = distribuirCausas(erros, (campo) => campo);
  const daOferta = porCampo.get(CAMPO_DA_OFERTA) ?? [];
  const daSegunda = porCampo.get(CAMPO_DA_SEGUNDA_OPCAO) ?? [];
  return {
    porCampo: recusasDosCampos(porCampo),
    daOferta: mensagensJuntas(daOferta),
    daSegunda: recusaDaSegunda(daSegunda),
    gerais: gerais.map((c) => c.message),
  };
}

function recusasDosCampos(porCampo: ReadonlyMap<string, readonly CausaDeCampo[]>) {
  return [...porCampo]
    .filter(([campo]) => campo !== CAMPO_DA_OFERTA && campo !== CAMPO_DA_SEGUNDA_OPCAO)
    .flatMap(([campo, causas]) =>
      causas.map((c) => ({ campo: campoDaRecusa(campo, c.code), mensagem: c.message })),
    );
}

function campoDaRecusa(campo: string, codigo: string): string {
  if (campo.split('.').length < 3) return campo;
  const partes: Readonly<Record<string, string>> = {
    'uniplus.selecao.inscricao.endereco_bairro_obrigatorio': 'bairro',
    'uniplus.selecao.inscricao.endereco_logradouro_obrigatorio': 'logradouro',
  };
  const parte = partes[codigo];
  return parte && !campo.endsWith(`.${parte}`) ? `${campo}.${parte}` : campo;
}

function mensagensJuntas(causas: readonly CausaDeCampo[]): string | null {
  return juntarTextos(causas.map((c) => c.message));
}

/**
 * Basta uma causa que não nasce da 1ª opção para a recusa da 2ª ficar até a 2ª mudar: o código
 * dela é o que decide; sem nenhuma assim, vale o da primeira causa.
 */
function recusaDaSegunda(causas: readonly CausaDeCampo[]): RecusaDaSegundaOpcao | null {
  const mensagem = mensagensJuntas(causas);
  if (mensagem === null) return null;
  const queFica = causas.find((c) => !RECUSAS_DA_SEGUNDA_QUE_VEM_DA_PRIMEIRA.has(c.code));
  return { mensagem, codigo: (queFica ?? causas[0]).code };
}
