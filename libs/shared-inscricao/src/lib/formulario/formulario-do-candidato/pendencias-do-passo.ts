import { type EstadoDaConfirmacao, rotuloDaConfirmacao } from './confirmacao-do-campo';
import type { DocumentoQueFalta } from './documentos-que-faltam';
import { partesQueFaltamNoEndereco } from './endereco-do-campo';
import { estaVazia, INDETERMINADO, RESOLVIDO, VERDADEIRO } from './interpretador/logica';
import {
  BLOCO_COMPROVACAO_DOCUMENTAL,
  type GrupoApresentado,
} from './formulario-do-candidato.model';
import { problemasDasEscolhas } from './validacao-das-escolhas';
import { indiceDaOcorrenciaDoCandidato } from './interpretador/ocorrencia-do-candidato';
import { type OcorrenciaNaTela, ocorrenciasNaTela } from './ocorrencias-na-tela';
import type {
  CampoAvaliado,
  GrupoAvaliado,
  OcorrenciaSimulada,
  ValorJson,
} from './interpretador/regras-do-formulario';
import {
  entradasDoPasso,
  type CampoNoPasso,
  type EntradaDoPasso,
  type GrupoNoPasso,
  type PassoDoFormulario,
  type TermoNoPasso,
} from './passos-do-formulario';

/** O termo obrigatório ainda sem aceite. */
export function termoSemAceite(termo: TermoNoPasso, aceitos: ReadonlySet<string>): boolean {
  return termo.avaliado.obrigatorio === VERDADEIRO && !aceitos.has(termo.termo.codigo);
}

/**
 * O que a confirmação digitada de um campo que pede confirmação tem de errado: a que não confere com a
 * resposta ou a que falta, para toda resposta dada — gravada ou digitada nesta sessão.
 */
export type ProblemaDaConfirmacao = 'diverge' | 'em-branco';

/** Uma pendência do passo: o código com que a tela marca o que falta e, se for o caso, que é a confirmação. */
export interface PendenciaDoPasso {
  readonly campo: string;
  /** O texto da pergunta, do aceite ou da confirmação; nunca a resposta dada. */
  readonly rotulo: string;
  /** O que falta é a confirmação do campo, não a resposta dele. */
  readonly naConfirmacao: boolean;
  /** Não há resposta: diferente da resposta dada que a regra recusa ou da confirmação que não confere. */
  readonly semResposta: boolean;
}

function pendenciaDe(campo: string, rotulo: string, semResposta: boolean): PendenciaDoPasso {
  return { campo, rotulo, naConfirmacao: false, semResposta };
}

/** O que a conferência sabe do preenchimento: as respostas dadas, os aceites e as confirmações. */
export interface PreenchimentoDoPasso {
  readonly aceitos: ReadonlySet<string>;
  readonly confirmacoes: ReadonlyMap<string, EstadoDaConfirmacao>;
  /** Os dados de resposta fixa sem valor, que não se cobram do candidato. */
  readonly semCobranca: ReadonlySet<string>;
  /** As respostas do formulário, por dado. */
  readonly respostas: Readonly<Record<string, ValorJson>>;
  /** As ocorrências de cada grupo, com as respostas de cada uma. */
  readonly grupos: Readonly<Record<string, readonly OcorrenciaSimulada[]>>;
  /** Os documentos obrigatórios sem arquivo, que contam na seção dos documentos. */
  readonly documentosQueFaltam: readonly DocumentoQueFalta[];
}

/**
 * O que impede de dar o passo como pronto, na ordem da tela, pelo código com que a tela marca o campo,
 * o grupo, o subitem de uma ocorrência (`grupo.ocorrência.dado`) ou o termo. Lê a avaliação do
 * interpretador com o passo já concluído: o campo com regra violada ou que impede a inscrição, o
 * obrigatório que não resolveu, o grupo fora da contagem, sem resposta ou com subitem nessa situação —
 * cada subitem pendente conta, inclusive quando o grupo também está fora da contagem — e o termo
 * obrigatório sem aceite. A confirmação que falta ou não confere, dada pelo mesmo código, vem logo
 * depois da resposta do campo. `semResposta` olha a presença da resposta, não o estado da avaliação.
 * Na seção dos documentos, o obrigatório sem arquivo vem primeiro, pelo campo do cartão que o recebe.
 */
export function pendenciasDo(
  passo: PassoDoFormulario,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  return [
    ...pendenciasDosDocumentos(passo, preenchimento),
    ...entradasDoPasso(passo).flatMap((entrada) => pendenciasDaEntrada(entrada, preenchimento)),
    ...passo.termos
      .filter((t) => termoSemAceite(t, preenchimento.aceitos))
      .map((t) => pendenciaDe(t.termo.codigoNasRegras, t.termo.conteudo.nome, true)),
  ];
}

function pendenciasDaEntrada(
  entrada: EntradaDoPasso,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  return entrada.tipo === 'campo'
    ? pendenciasDoCampo(entrada.campo, preenchimento)
    : pendenciasDoGrupo(entrada.grupo, preenchimento);
}

function pendenciasDosDocumentos(
  passo: PassoDoFormulario,
  { documentosQueFaltam }: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  if (passo.bloco !== BLOCO_COMPROVACAO_DOCUMENTAL) return [];
  return documentosQueFaltam.map((d) => pendenciaDe(d.campo, d.rotulo, true));
}

function pendenciasDoCampo(
  { campo, avaliado }: Pick<CampoNoPasso, 'campo' | 'avaliado'>,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  const codigo = campo.dadoCodigo;
  const { rotulo } = campo.apresentacao;
  return [
    ...pendenciaDaResposta({ campo, avaliado }, preenchimento),
    ...partesPendentes(campo, codigo, rotulo, preenchimento.respostas[codigo]),
    ...daConfirmacao(codigo, rotulo, preenchimento.confirmacoes),
  ];
}

function pendenciaDaResposta(
  { campo, avaliado }: Pick<CampoNoPasso, 'campo' | 'avaliado'>,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  const codigo = campo.dadoCodigo;
  const resposta = preenchimento.respostas[codigo];
  if (preenchimento.semCobranca.has(codigo)) return [];
  if (!campoPendente(avaliado) && !escolhasPendentes({ campo, avaliado }, resposta)) return [];
  return [pendenciaDe(codigo, campo.apresentacao.rotulo, faltaResposta(avaliado, resposta))];
}

function partesPendentes(
  campo: CampoNoPasso['campo'],
  caminho: string,
  rotulo: string,
  resposta: ValorJson | undefined,
): PendenciaDoPasso[] {
  if (campo.apresentacao.tipoDeCampo.codigo !== 'ENDERECO') return [];
  return partesQueFaltamNoEndereco(resposta).map((parte) =>
    pendenciaDe(`${caminho}.${parte}`, `${rotulo} (${parte})`, true),
  );
}

function daConfirmacao(
  campo: string,
  rotulo: string,
  confirmacoes: ReadonlyMap<string, EstadoDaConfirmacao>,
): PendenciaDoPasso[] {
  const problema = confirmacoes.get(campo)?.problema;
  if (!problema) return [];
  const semResposta = problema === 'em-branco';
  return [{ campo, rotulo: rotuloDaConfirmacao(rotulo), naConfirmacao: true, semResposta }];
}

function escolhasPendentes(
  { campo, avaliado }: Pick<CampoNoPasso, 'campo' | 'avaliado'>,
  resposta: ValorJson | undefined,
): boolean {
  const exigirMinimo = avaliado.regras.obrigatorio === VERDADEIRO || !estaVazia(resposta);
  return problemasDasEscolhas(campo, avaliado, resposta, exigirMinimo).length > 0;
}

/**
 * As ocorrências que a avaliação não resolveu sem que uma pergunta visível explique o motivo: sem
 * mensagem própria, o grupo fica pendente e a pessoa não sabe o que corrigir.
 */
export function ocorrenciasSemMotivoVisivel(avaliado: GrupoAvaliado): readonly number[] {
  return avaliado.ocorrencias.lista.flatMap((ocorrencia, i) =>
    ocorrencia.estado === INDETERMINADO &&
    ocorrencia.campos.every((c) => c.regras.visivel !== VERDADEIRO || !campoPendente(c))
      ? [i]
      : [],
  );
}

function campoPendente(avaliado: CampoAvaliado): boolean {
  return (
    avaliado.regras.restricoesVioladas.length > 0 ||
    avaliado.regras.impedido === VERDADEIRO ||
    (avaliado.regras.obrigatorio === VERDADEIRO && avaliado.estado !== RESOLVIDO)
  );
}

/** O obrigatório que não resolveu e não tem resposta: o que falta é responder, não corrigir. */
function faltaResposta(avaliado: CampoAvaliado, resposta: ValorJson | undefined): boolean {
  return (
    avaliado.regras.obrigatorio === VERDADEIRO &&
    avaliado.estado !== RESOLVIDO &&
    estaVazia(resposta)
  );
}

/**
 * As pendências do grupo: o próprio grupo na contagem ou na ocorrência do candidato inválida, seguido de
 * todo subitem pendente, na resposta ou na confirmação; sem nenhum dos dois, o próprio grupo no
 * obrigatório não resolvido, que só é "sem resposta" se nenhuma ocorrência tem resposta.
 */
function pendenciasDoGrupo(
  noPasso: GrupoNoPasso,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  const { grupo, avaliado } = noPasso;
  const dosSubitens = pendenciasDosSubitens(noPasso, preenchimento);
  const { contagemValida, ocorrenciaDoCandidatoValida } = avaliado.ocorrencias;
  if (!contagemValida || !ocorrenciaDoCandidatoValida)
    return [pendenciaDe(grupo.codigo, grupo.rotulo, false), ...dosSubitens];
  if (dosSubitens.length > 0) return dosSubitens;
  if (avaliado.regras.obrigatorio !== VERDADEIRO || avaliado.estado === RESOLVIDO) return [];
  const vazio = (preenchimento.grupos[grupo.codigo] ?? []).every(semRespostas);
  return [pendenciaDe(grupo.codigo, grupo.rotulo, vazio)];
}

function semRespostas(ocorrencia: OcorrenciaSimulada): boolean {
  return Object.values(ocorrencia.respostas ?? {}).every(estaVazia);
}

/** Os subitens como a tela os mostra: por ocorrência, na ordem dos subitens, só os que aparecem. */
function pendenciasDosSubitens(
  noPasso: GrupoNoPasso,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  const lista = preenchimento.grupos[noPasso.grupo.codigo] ?? [];
  const doCandidato = indiceDaOcorrenciaDoCandidato(
    noPasso.grupo.ocorrencias.incluiCandidato,
    lista.map((o) => o.respostas),
  );
  return ocorrenciasNaTela(noPasso, lista, doCandidato).flatMap((ocorrencia) =>
    ocorrencia.campos.flatMap((campo) =>
      pendenciasDoSubitem(noPasso.grupo.codigo, ocorrencia, campo, preenchimento),
    ),
  );
}

/** O texto do subitem na tela; sem texto próprio, o do grupo. */
export function rotuloDoSubitem(grupo: GrupoApresentado, subitem: CampoAvaliado): string {
  return (
    grupo.subitens.find((s) => s.dadoCodigo === subitem.dadoCodigo)?.apresentacao.rotulo ??
    grupo.rotulo
  );
}

/** A pergunta do subitem com a ocorrência a que pertence, como a tela a titula. */
function pendenciasDoSubitem(
  codigoDoGrupo: string,
  ocorrencia: OcorrenciaNaTela,
  { campo, avaliado }: CampoNoPasso,
  preenchimento: PreenchimentoDoPasso,
): PendenciaDoPasso[] {
  const caminho = `${codigoDoGrupo}.${ocorrencia.id}.${campo.dadoCodigo}`;
  const rotulo = `${campo.apresentacao.rotulo} (${ocorrencia.titulo})`;
  const resposta = ocorrencia.respostas[campo.dadoCodigo];
  return [
    ...respostaDoSubitem({ campo, avaliado }, caminho, rotulo, resposta),
    ...partesPendentes(campo, caminho, rotulo, resposta),
    ...daConfirmacao(caminho, rotulo, preenchimento.confirmacoes),
  ];
}

function respostaDoSubitem(
  { campo, avaliado }: Pick<CampoNoPasso, 'campo' | 'avaliado'>,
  caminho: string,
  rotulo: string,
  resposta: ValorJson | undefined,
): PendenciaDoPasso[] {
  return campoPendente(avaliado) || escolhasPendentes({ campo, avaliado }, resposta)
    ? [pendenciaDe(caminho, rotulo, faltaResposta(avaliado, resposta))]
    : [];
}
