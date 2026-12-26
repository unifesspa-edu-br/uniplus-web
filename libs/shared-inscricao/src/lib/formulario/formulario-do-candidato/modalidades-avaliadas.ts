import { codigoComNome } from '@uniplus/shared-utils';

import type { DocumentosAvaliados } from './documentos-avaliados';
import type { AlteracoesDosArquivos } from './envio-de-documentos';
import { type DependenciasDaAvaliacao } from './formulario-do-candidato.model';
import { type PassoDoFormulario } from './passos-do-formulario';

/** As respostas dão o conjunto de modalidades: ele está em `itens`. */
export const CONCORRE = 'CONCORRE';
/** As respostas estão completas e não levam a nenhuma modalidade ofertada. */
export const NAO_CONCORRE = 'NAO_CONCORRE';
/** Falta responder o que `pendencias` lista para saber as modalidades. */
export const FALTA_RESPONDER = 'FALTA_RESPONDER';

export interface ModalidadeAvaliada {
  readonly codigo: string;
  /** O nome congelado na publicação do processo. */
  readonly nome: string;
  readonly ordem: number;
}

/** Uma pergunta visível sem resposta de que a avaliação depende. */
export interface PendenciaDaAvaliacao {
  readonly dadoCodigo: string;
  readonly rotulo: string;
  readonly secaoCodigo?: string | null;
}

/**
 * As modalidades que as respostas dão, como a API as calcula (ADR-0143). Sem derivação, o processo não
 * define pela inscrição as modalidades de concorrência e a situação é nula.
 */
export interface ModalidadesAvaliadas {
  readonly derivada: boolean;
  readonly situacao: string | null;
  readonly itens: readonly ModalidadeAvaliada[];
  readonly pendencias: readonly PendenciaDaAvaliacao[];
}

/** Os nomes dos cursos das opções declaradas; nulo na opção ainda não escolhida. */
export interface OpcoesDeCursoNaTela {
  readonly primeira: string | null;
  readonly segunda: string | null;
}

/**
 * O que a tela sabe da avaliação agora. Calculando, a última avaliação continua à vista até a nova
 * chegar; com erro, também — o envio não depende dela.
 */
export interface AvaliacaoNaTela {
  readonly modalidades: ModalidadesAvaliadas | null;
  /**
   * As modalidades da 2ª opção de curso, que tem a própria distribuição de vagas; nulas quando a
   * inscrição não declara 2ª opção. Ausente, a avaliação não conhece 2ª opção.
   */
  readonly modalidadesSegundaOpcao?: ModalidadesAvaliadas | null;
  /** Os nomes dos cursos escolhidos, para titular as modalidades de cada opção. */
  readonly opcoesDeCurso?: OpcoesDeCursoNaTela | null;
  readonly documentos: DocumentosAvaliados | null;
  /**
   * As alterações dos arquivos feitas antes de a avaliação dos documentos ser pedida: são as que ela já
   * considera. Ausente, nenhuma.
   */
  readonly alteracoesConsideradas?: AlteracoesDosArquivos;
  readonly calculando: boolean;
  readonly erro: string | null;
}

/** Uma modalidade como a tela a mostra: o código decide a identidade, o rótulo é "código — nome". */
export interface ModalidadeRotulada {
  readonly codigo: string;
  readonly rotulo: string;
}

/** As modalidades rotuladas na ordem da oferta. */
export function rotuladasNaOrdem(
  modalidades: ModalidadesAvaliadas | null,
): readonly ModalidadeRotulada[] {
  if (modalidades?.situacao !== CONCORRE) return [];
  return rotuladasPelaOrdem(modalidades.itens);
}

/** Um conjunto de modalidades rotuladas, na ordem da oferta. */
export function rotuladasPelaOrdem(
  itens: readonly ModalidadeAvaliada[],
): readonly ModalidadeRotulada[] {
  return [...itens]
    .sort((a, b) => a.ordem - b.ordem)
    .map((m) => ({ codigo: m.codigo, rotulo: codigoComNome(m.codigo, m.nome) }));
}

/**
 * O que dizer quando o conjunto muda: "Você passou a concorrer em: …; deixou de concorrer em: …". Só
 * anuncia a troca entre dois conjuntos conhecidos — calcular, errar ou faltar resposta não é troca.
 */
export function anunciarMudancaDasModalidades(
  anteriores: ModalidadesAvaliadas | null,
  atuais: ModalidadesAvaliadas | null,
): string {
  if (!conhecidas(anteriores) || !conhecidas(atuais)) return '';
  return fraseDaMudanca(mudancaDasModalidades(anteriores, atuais));
}

function mudancaDasModalidades(anteriores: ModalidadesAvaliadas, atuais: ModalidadesAvaliadas) {
  const antes = rotuladasNaOrdem(anteriores);
  const depois = rotuladasNaOrdem(atuais);
  return {
    entraram: ausentesEm(depois, antes),
    sairam: ausentesEm(antes, depois),
  };
}

/** Os rótulos das modalidades de `conjunto` cujo código não está em `referencia`. */
function ausentesEm(
  conjunto: readonly ModalidadeRotulada[],
  referencia: readonly ModalidadeRotulada[],
): string[] {
  const codigos = new Set(referencia.map((m) => m.codigo));
  return conjunto.filter((m) => !codigos.has(m.codigo)).map((m) => m.rotulo);
}

function fraseDaMudanca({ entraram, sairam }: ReturnType<typeof mudancaDasModalidades>): string {
  const passou = `passou a concorrer em: ${entraram.join(', ')}`;
  const deixou = `deixou de concorrer em: ${sairam.join(', ')}`;
  if (entraram.length > 0 && sairam.length > 0) return `Você ${passou}; ${deixou}.`;
  if (entraram.length > 0) return `Você ${passou}.`;
  if (sairam.length > 0) return `Você ${deixou}.`;
  return '';
}

/** O conjunto está decidido: o candidato concorre a estas, ou a nenhuma. */
export function conhecidas(
  modalidades: ModalidadesAvaliadas | null,
): modalidades is ModalidadesAvaliadas {
  return modalidades?.situacao === CONCORRE || modalidades?.situacao === NAO_CONCORRE;
}

/** Uma seção do formulário com respostas de que as modalidades dependem. */
export interface SecaoQueDefineAsModalidades {
  readonly chave: string;
  readonly titulo: string;
}

/**
 * As seções, na ordem do formulário, em que o candidato responde o que decide as modalidades: as que
 * têm um campo das dependências, ou um grupo delas — pelo grupo ou por um subitem `GRUPO.DADO`.
 */
export function secoesQueDefinemAsModalidades(
  passos: readonly PassoDoFormulario[],
  dependencias: DependenciasDaAvaliacao | null | undefined,
): SecaoQueDefineAsModalidades[] {
  if (!dependencias) return [];
  const consultados = consultadosPelaAvaliacao(dependencias);
  return passos
    .filter((passo) => secaoDefineAsModalidades(passo, consultados))
    .map((passo) => ({ chave: passo.chave, titulo: passo.titulo }));
}

function consultadosPelaAvaliacao(dependencias: DependenciasDaAvaliacao) {
  return {
    dados: new Set(dependencias.dados),
    grupos: new Set([
      ...dependencias.grupos,
      ...dependencias.dados.filter((f) => f.includes('.')).map((f) => f.split('.')[0]),
    ]),
  };
}

function secaoDefineAsModalidades(
  passo: PassoDoFormulario,
  consultados: ReturnType<typeof consultadosPelaAvaliacao>,
): boolean {
  return (
    passo.bloco === null &&
    (passo.campos.some((c) => consultados.dados.has(c.campo.dadoCodigo)) ||
      passo.grupos.some((g) => consultados.grupos.has(g.grupo.codigo)))
  );
}
