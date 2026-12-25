import { FORMATO_EMAIL, FORMATO_TELEFONE } from '../codigos-do-contrato';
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
  OcorrenciaAvaliada,
  OcorrenciaSimulada,
  ValorJson,
} from './interpretador/regras-do-formulario';

/**
 * A confirmação é a segunda digitação de um campo de texto, para o candidato conferir o que escreveu. Ela
 * não vai à API: só o portal garante a dupla digitação. Fica aqui, em funções puras, para que a tela do
 * campo e o envio — que olha também as seções que não estão na tela — decidam o mesmo.
 */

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
 * resposta ou a que falta. Vale para toda resposta dada, gravada ou digitada nesta sessão: a confirmação
 * não vai à API, então nada prova que a da resposta gravada foi feita. Sem resposta, não há o que
 * confirmar.
 */
export function problemaDaConfirmacao(
  campo: CampoApresentado,
  resposta: ValorJson | undefined,
  confirmacao: string,
): ProblemaDaConfirmacao | null {
  if (estaVazia(resposta)) return null;
  const confirmada = respostaDoTextoLivre(campo, confirmacao);
  if (confirmada === undefined) return 'em-branco';
  const igual = mesmoValor(comparavel(campo, confirmada), comparavel(campo, resposta));
  return igual ? null : 'diverge';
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
}

/**
 * O problema da confirmação de cada campo que a tem na tela, pelo código com que a tela marca o campo:
 * o dado ou, no subitem de uma ocorrência, `grupo.ocorrência.dado`. Só entram os campos que aparecem.
 */
export function avaliarConfirmacoes(
  passos: readonly PassoDoFormulario[],
  entrada: EntradaDasConfirmacoes,
): ReadonlyMap<string, ProblemaDaConfirmacao> {
  return new Map(
    passos.flatMap((passo) => [
      ...problemasDosCampos(passo, entrada),
      ...problemasDosGrupos(passo, entrada),
    ]),
  );
}

/** Um campo e a resposta que a confirmação confere, pelo código com que a tela o marca. */
interface CampoConfirmavel {
  readonly caminho: string;
  readonly campo: CampoApresentado;
  readonly fixa: boolean;
  readonly resposta: ValorJson | undefined;
}

function conferir(
  { caminho, campo, fixa, resposta }: CampoConfirmavel,
  entrada: EntradaDasConfirmacoes,
): [string, ProblemaDaConfirmacao][] {
  // O que só se lê não tem onde redigitar: cobrar a confirmação travaria o envio.
  const somenteLeitura = entrada.permissao?.motivoDaLeitura(caminho) != null;
  if (!pedeConfirmacao(campo, fixa || somenteLeitura)) return [];
  const problema = problemaDaConfirmacao(campo, resposta, entrada.confirmacoes[caminho] ?? '');
  return problema ? [[caminho, problema]] : [];
}

function problemasDosCampos(
  passo: PassoDoFormulario,
  entrada: EntradaDasConfirmacoes,
): [string, ProblemaDaConfirmacao][] {
  return passo.campos.flatMap(({ campo }) => {
    const dado = campo.dadoCodigo;
    return conferir(
      { caminho: dado, campo, fixa: !!entrada.fixas[dado], resposta: entrada.respostas[dado] },
      entrada,
    );
  });
}

function problemasDosGrupos(
  passo: PassoDoFormulario,
  entrada: EntradaDasConfirmacoes,
): [string, ProblemaDaConfirmacao][] {
  return passo.grupos.flatMap(({ grupo, avaliado }) =>
    avaliado.ocorrencias.lista.flatMap((ocorrencia) => {
      const atuais = entrada.grupos[grupo.codigo]?.find((o) => o.id === ocorrencia.id)?.respostas;
      return ocorrencia.campos.flatMap((avaliadoDoSubitem) =>
        problemaDoSubitem({ grupo, ocorrencia, avaliadoDoSubitem, atuais }, entrada),
      );
    }),
  );
}

/** O subitem de uma ocorrência e o que a confirmação dele confere. */
interface SubitemConfirmavel {
  readonly grupo: GrupoApresentado;
  readonly ocorrencia: OcorrenciaAvaliada;
  readonly avaliadoDoSubitem: CampoAvaliado;
  readonly atuais: Readonly<Record<string, ValorJson>> | null | undefined;
}

function problemaDoSubitem(
  { grupo, ocorrencia, avaliadoDoSubitem, atuais }: SubitemConfirmavel,
  entrada: EntradaDasConfirmacoes,
): [string, ProblemaDaConfirmacao][] {
  const subitem = grupo.subitens.find((s) => s.dadoCodigo === avaliadoDoSubitem.dadoCodigo);
  if (!subitem || avaliadoDoSubitem.regras.visivel !== VERDADEIRO) return [];
  const dado = subitem.dadoCodigo;
  const caminho = `${grupo.codigo}.${ocorrencia.id}.${dado}`;
  return conferir({ caminho, campo: subitem, fixa: false, resposta: atuais?.[dado] }, entrada);
}

/** O endereço de e-mail não distingue maiúsculas de minúsculas; a resposta vai à API como foi digitada. */
function comparavel(campo: CampoApresentado, valor: ValorJson | undefined): ValorJson | undefined {
  return campo.formato?.codigo === FORMATO_EMAIL && typeof valor === 'string'
    ? valor.toLocaleLowerCase('pt-BR')
    : valor;
}

function mesmoValor(a: ValorJson | undefined, b: ValorJson | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}
