import { FORMATO_CEP, FORMATO_CPF, FORMATO_EMAIL, FORMATO_TELEFONE } from '../codigos-do-contrato';
import { digitosDoTelefone } from '@uniplus/shared-utils';

import {
  type CampoApresentado,
  type GrupoApresentado,
  type RespostaFixa,
} from './formulario-do-candidato.model';
import { controleDoTipo } from './controle-do-campo';
import { type PassoDoFormulario } from './passos-do-formulario';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import { type ProblemaDaConfirmacao } from './pendencias-do-passo';
import { estaVazia, VERDADEIRO } from './interpretador/logica';
import type {
  CampoAvaliado,
  OcorrenciaSimulada,
  SimulacaoDoFormulario,
  ValorJson,
} from './interpretador/regras-do-formulario';

/**
 * A confirmação é a segunda digitação de um campo de texto, para o candidato conferir o que escreveu. Ela
 * não vai à API: só o portal garante a dupla digitação. Fica aqui, em funções puras, para que a tela do
 * campo e o envio — que olha também as seções que não estão na tela — decidam o mesmo.
 */

/** As respostas como a API as tem: as do rascunho gravado ou, depois de enviado, as do último envio. */
export interface RespostasGravadas {
  readonly respostas: Pick<SimulacaoDoFormulario, 'respostas' | 'grupos'>;
  readonly enviado: boolean;
}

/** O que um campo que pede confirmação mostra nela. */
export interface EstadoDaConfirmacao {
  /** O que o candidato digitou. */
  readonly texto: string;
  readonly problema: ProblemaDaConfirmacao | null;
  /** A resposta veio do rascunho, que não guarda a confirmação: a tela explica por que a pede. */
  readonly naoGuardadaNoRascunho: boolean;
}

/**
 * «Confirme …» com o rótulo do campo no meio da frase: a primeira letra fica minúscula, menos nas siglas,
 * como CPF.
 */
export function rotuloDaConfirmacao(rotulo: string): string {
  const noMeioDaFrase = rotulo.replace(/^\p{Lu}(?=[\p{Ll}-])/u, (letra) =>
    letra.toLocaleLowerCase('pt-BR'),
  );
  return `Confirme ${noMeioDaFrase}`;
}

/** O campo mostra a confirmação: pede, é de texto digitado e o candidato pode alterá-lo. */
export function pedeConfirmacao(campo: CampoApresentado, fixa: boolean): boolean {
  return (
    campo.apresentacao.pedirConfirmacao &&
    !fixa &&
    controleDoTipo(campo.apresentacao.tipoDeCampo.codigo) === 'texto'
  );
}

/** A resposta que o texto digitado num campo de texto dá: o telefone só com os dígitos, ou o próprio texto. */
export function respostaDoTextoLivre(
  campo: Pick<CampoApresentado, 'formato'>,
  texto: string,
): ValorJson | undefined {
  if (texto.trim() === '') return undefined;
  return campo.formato?.codigo === FORMATO_TELEFONE ? (digitosDoTelefone(texto) ?? texto) : texto;
}

/**
 * O que há de errado na confirmação, dadas a resposta e a confirmação digitada: a que não confere com a
 * resposta ou a que falta. Sem resposta, não há o que confirmar.
 */
export function problemaDaConfirmacao(
  campo: CampoApresentado,
  resposta: ValorJson | undefined,
  confirmacao: string,
): ProblemaDaConfirmacao | null {
  if (estaVazia(resposta)) return null;
  const confirmada = respostaDoTextoLivre(campo, confirmacao);
  if (confirmada === undefined) return 'em-branco';
  return mesmaResposta(campo, confirmada, resposta) ? null : 'diverge';
}

/** O que os problemas das confirmações dependem. */
export interface EntradaDasConfirmacoes {
  /** As respostas atuais, com as fixas. */
  readonly respostas: Readonly<Record<string, ValorJson>>;
  readonly grupos: Readonly<Record<string, readonly OcorrenciaSimulada[]>>;
  /** A confirmação digitada, pelo código da tela: o dado ou `grupo.ocorrência.dado`. */
  readonly confirmacoes: Readonly<Partial<Record<string, string>>>;
  readonly fixas: Readonly<Partial<Record<string, RespostaFixa>>>;
  readonly permissao: PermissaoDeEdicao | null;
  /** Nulo na tela que não grava. */
  readonly gravadas: RespostasGravadas | null;
}

/**
 * A confirmação de cada campo que a pede, pelo código com que a tela marca o campo: o dado ou, no
 * subitem de uma ocorrência, `grupo.ocorrência.dado`. Só entram os campos que aparecem. A resposta igual
 * à do último envio foi confirmada antes dele e não entra.
 */
export function avaliarConfirmacoes(
  passos: readonly PassoDoFormulario[],
  entrada: EntradaDasConfirmacoes,
): ReadonlyMap<string, EstadoDaConfirmacao> {
  return new Map(
    passos.flatMap((passo) => [
      ...confirmacoesDosCampos(passo, entrada),
      ...confirmacoesDosGrupos(passo, entrada),
    ]),
  );
}

/** Um campo e a resposta que a confirmação confere, pelo código com que a tela o marca. */
interface CampoConfirmavel {
  readonly caminho: string;
  readonly campo: CampoApresentado;
  readonly fixa: boolean;
  readonly resposta: ValorJson | undefined;
  /** A resposta que a API tem para o mesmo campo. */
  readonly gravada: ValorJson | undefined;
}

function conferir(
  { caminho, campo, fixa, resposta, gravada }: CampoConfirmavel,
  entrada: EntradaDasConfirmacoes,
): [string, EstadoDaConfirmacao][] {
  // O que só se lê não tem onde redigitar: cobrar a confirmação travaria o envio.
  const somenteLeitura = entrada.permissao?.motivoDaLeitura(caminho) != null;
  if (!pedeConfirmacao(campo, fixa || somenteLeitura)) return [];
  const comoNaApi = !estaVazia(resposta) && mesmaResposta(campo, resposta, gravada);
  if (comoNaApi && entrada.gravadas?.enviado) return [];
  const texto = entrada.confirmacoes[caminho] ?? '';
  const problema = problemaDaConfirmacao(campo, resposta, texto);
  const naoGuardadaNoRascunho = comoNaApi && problema !== null;
  return [[caminho, { texto, problema, naoGuardadaNoRascunho }]];
}

function confirmacoesDosCampos(
  passo: PassoDoFormulario,
  entrada: EntradaDasConfirmacoes,
): [string, EstadoDaConfirmacao][] {
  const gravadas = entrada.gravadas?.respostas.respostas;
  return passo.campos.flatMap(({ campo }) => {
    const dado = campo.dadoCodigo;
    const fixa = !!entrada.fixas[dado];
    const resposta = entrada.respostas[dado];
    const gravada = gravadas?.[dado];
    return conferir({ caminho: dado, campo, fixa, resposta, gravada }, entrada);
  });
}

function confirmacoesDosGrupos(
  passo: PassoDoFormulario,
  entrada: EntradaDasConfirmacoes,
): [string, EstadoDaConfirmacao][] {
  return passo.grupos.flatMap(({ grupo, avaliado }) =>
    avaliado.ocorrencias.lista.flatMap(({ id, campos }) =>
      campos.flatMap((avaliadoDoSubitem) =>
        confirmacaoDoSubitem({ grupo, ocorrencia: id, avaliadoDoSubitem }, entrada),
      ),
    ),
  );
}

/** O subitem de uma ocorrência, como a avaliação o entrega. */
interface SubitemDaOcorrencia {
  readonly grupo: GrupoApresentado;
  readonly ocorrencia: string;
  readonly avaliadoDoSubitem: CampoAvaliado;
}

function confirmacaoDoSubitem(
  { grupo, ocorrencia, avaliadoDoSubitem }: SubitemDaOcorrencia,
  entrada: EntradaDasConfirmacoes,
): [string, EstadoDaConfirmacao][] {
  const campo = grupo.subitens.find((s) => s.dadoCodigo === avaliadoDoSubitem.dadoCodigo);
  if (!campo || avaliadoDoSubitem.regras.visivel !== VERDADEIRO) return [];
  const caminho = `${grupo.codigo}.${ocorrencia}.${campo.dadoCodigo}`;
  const em = (grupos: SimulacaoDoFormulario['grupos']): ValorJson | undefined =>
    grupos?.[grupo.codigo]?.find((o) => o.id === ocorrencia)?.respostas?.[campo.dadoCodigo];
  const resposta = em(entrada.grupos);
  const gravada = em(entrada.gravadas?.respostas.grupos);
  return conferir({ caminho, campo, fixa: false, resposta, gravada }, entrada);
}

/**
 * O que se compara para dizer que duas respostas são a mesma: o e-mail não distingue maiúsculas;
 * o CPF e o CEP comparam só os dígitos, com ou sem pontuação — texto sem dígito não se compara
 * por dígitos, senão «abc» e «def» confeririam. A resposta vai à API como foi digitada; isto só
 * afeta a comparação.
 */
function comparavel(campo: CampoApresentado, valor: ValorJson | undefined): ValorJson | undefined {
  if (typeof valor !== 'string') return valor;
  const codigo = campo.formato?.codigo;
  if (codigo === FORMATO_EMAIL) return valor.toLocaleLowerCase('pt-BR');
  if ((codigo === FORMATO_CPF || codigo === FORMATO_CEP) && /\d/.test(valor)) {
    return valor.replace(/\D/g, '');
  }
  return valor;
}

function mesmaResposta(
  campo: CampoApresentado,
  a: ValorJson | undefined,
  b: ValorJson | undefined,
): boolean {
  const texto = (valor: ValorJson | undefined): string =>
    JSON.stringify(comparavel(campo, valor) ?? null);
  return texto(a) === texto(b);
}
