import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { isValidCpf } from '@uniplus/shared-data/utils';
import type { RespostaFixa, ValorJson } from '@uniplus/shared-inscricao/formulario';
import { cpfRevelavel, mascararCpf } from '@uniplus/shared-utils';

/** O que a conta do candidato traz e a inscrição usa; o CPF vem só com dígitos ou formatado. */
export interface ContaDoCandidato {
  readonly cpf: string;
  readonly nomeCivil?: string;
  readonly nomeSocial?: string;
}

/** Se o formulário coleta o dado. */
function coletaO(formulario: FormularioApresentadoDoProcessoDto, dado: string): boolean {
  return formulario.formulario.coleta.itens.some((c) => c.dadoCodigo === dado);
}

function nomeSocialDaConta(conta: ContaDoCandidato | null): string {
  return conta?.nomeSocial?.trim() ?? '';
}

/**
 * A regra do nome social que a API confere (UNI-REQ-0153). O nome é normalizado — acento preservado pelo
 * NFC, separado por qualquer espaço e remontado com um só espaço —; dois nomes que só diferem de caixa
 * são o mesmo nome, e o acento, que o NFC preserva, continua diferenciando. Os textos abaixo são os que
 * a API devolve na recusa e o campo mostra.
 */
const MOTIVO_UMA_SO_PALAVRA =
  'O nome social tem de ter pelo menos duas palavras separadas por espaço. Corrija o nome social em Meu perfil ou responda «Não» à pergunta sobre usar nome social.';
const MOTIVO_IGUAL_AO_CIVIL =
  'O nome social não pode ser igual ao nome civil. Corrija o nome social em Meu perfil ou responda «Não» à pergunta sobre usar nome social.';

/** O nome no formato que a API confere: um espaço entre palavras, sem espaço repetido. */
function nomeNormalizado(nome: string): string {
  return nome
    .normalize('NFC')
    .split(/\s+/)
    .filter((palavra) => palavra !== '')
    .join(' ');
}

/** Dois nomes que só diferem de caixa são iguais; o acento preservado pelo NFC continua diferenciando. */
function nomesIguaisSemDiferenciarCaixa(primeiro: string, segundo: string): boolean {
  return nomeNormalizado(primeiro).toLowerCase() === nomeNormalizado(segundo).toLowerCase();
}

function nomeCivilFixo(conta: ContaDoCandidato | null): RespostaFixa | null {
  const nome = conta?.nomeCivil?.trim() ?? '';
  return nome === '' ? null : { valor: nome, exibicao: nome };
}

function nomeSocialFixo(conta: ContaDoCandidato | null): RespostaFixa {
  const social = nomeSocialDaConta(conta);
  return social === '' ? { valor: null, exibicao: '' } : { valor: social, exibicao: social };
}

function cpfFixo(conta: ContaDoCandidato | null): RespostaFixa | null {
  const cpf = conta?.cpf.replace(/\D/g, '') ?? '';
  return isValidCpf(cpf)
    ? { valor: cpf, exibicao: mascararCpf(cpf), revelavel: cpfRevelavel(cpf) }
    : null;
}

/**
 * O nome civil, o nome social e o CPF vêm da conta e não se alteram aqui. Quem muda o nome social é
 * o titular, em Meu perfil; sem nome social na conta o campo fica vazio e travado, e a resposta vai
 * como nula para não manter um nome gravado que a conta não tem. Só o CPF aparece mascarado, e o
 * titular o revela a partir do próprio login.
 */
function respostasDaConta(conta: ContaDoCandidato | null): Record<string, RespostaFixa | null> {
  return {
    NOME: nomeCivilFixo(conta),
    NOME_SOCIAL: nomeSocialFixo(conta),
    CPF: cpfFixo(conta),
    CIN_NUMERO: cpfFixo(conta) ?? { valor: null, exibicao: '' },
  };
}

/** As respostas da conta entram no formulário que coleta o dado. */
export function respostasFixasDaConta(
  conta: ContaDoCandidato | null,
  formulario: FormularioApresentadoDoProcessoDto | null,
): Readonly<Record<string, RespostaFixa>> {
  if (formulario === null) return {};
  return Object.fromEntries(
    Object.entries(respostasDaConta(conta)).flatMap<[string, RespostaFixa]>(([dado, resposta]) =>
      resposta !== null && coletaO(formulario, dado) ? [[dado, resposta]] : [],
    ),
  );
}

/**
 * A conta com nome social já abre o "deseja usar nome social?" como sim, mas a escolha continua do
 * candidato: o que já está gravado prevalece, inclusive a desistência de usá-lo.
 */
export function respostasIniciaisDoNomeSocial(
  conta: ContaDoCandidato | null,
  gravadas: Readonly<Record<string, ValorJson>>,
  formulario: FormularioApresentadoDoProcessoDto,
): Record<string, ValorJson> {
  const jaEscolhido = 'DESEJA_NOME_SOCIAL' in gravadas;
  if (
    nomeSocialDaConta(conta) === '' ||
    !coletaO(formulario, 'DESEJA_NOME_SOCIAL') ||
    jaEscolhido
  ) {
    return {};
  }
  return { DESEJA_NOME_SOCIAL: true };
}

/**
 * Os motivos que a conta dá ao nome social que o candidato escolheu usar. Quem hospeda decide; o
 * formulário só mostra o que recebe e não conhece a regra do nome social. Sem a escolha «Sim» ou sem
 * nome social na conta, não há motivo a mostrar.
 */
export function avisosDoNomeSocialDaConta(
  conta: ContaDoCandidato | null,
  respostaDesejaNomeSocial: ValorJson | undefined,
): readonly string[] {
  if (respostaDesejaNomeSocial !== true) return [];
  const social = nomeSocialDaConta(conta);
  if (social === '') return [];
  const motivos: string[] = [];
  if (!nomeNormalizado(social).includes(' ')) motivos.push(MOTIVO_UMA_SO_PALAVRA);
  const civil = conta?.nomeCivil?.trim() ?? '';
  if (civil !== '' && nomesIguaisSemDiferenciarCaixa(social, civil))
    motivos.push(MOTIVO_IGUAL_AO_CIVIL);
  return motivos;
}
