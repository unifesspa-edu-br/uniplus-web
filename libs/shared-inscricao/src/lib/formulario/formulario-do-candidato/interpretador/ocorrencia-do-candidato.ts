/** O dado do parentesco, que identifica a ocorrência do próprio candidato no grupo que o inclui. */
export const DADO_PARENTESCO = 'PARENTESCO_MEMBRO_FAMILIA';
export const PROPRIO_CANDIDATO = 'PROPRIO_CANDIDATO';
/** O dado do nome do integrante; é por ele, e não pelo texto da pergunta, que a tela o reconhece. */
export const DADO_NOME_DO_INTEGRANTE = 'NOME_MEMBRO_FAMILIA';

/** A ocorrência é do próprio candidato quando o parentesco dela diz isso. */
export function ehParentescoDoCandidato(parentesco: unknown): boolean {
  return parentesco === PROPRIO_CANDIDATO;
}

type RespostasDaOcorrencia = Readonly<Record<string, unknown>> | null | undefined;

/**
 * A ocorrência do candidato, no grupo que o inclui: a primeira com o parentesco dele. Outra com o
 * mesmo parentesco é um integrante como os demais. Sem ela, ou no grupo que não inclui o candidato,
 * nula.
 */
export function indiceDaOcorrenciaDoCandidato(
  incluiCandidato: boolean,
  ocorrencias: readonly RespostasDaOcorrencia[],
): number | null {
  if (!incluiCandidato) return null;
  const indice = ocorrencias.findIndex((respostas) =>
    ehParentescoDoCandidato(respostas?.[DADO_PARENTESCO]),
  );
  return indice < 0 ? null : indice;
}

/** O que do grupo decide o título de cada ocorrência. */
export interface GrupoDasOcorrencias {
  readonly ocorrencias: { readonly incluiCandidato: boolean };
  readonly subitens: readonly { readonly dadoCodigo: string }[];
}

/**
 * O título de cada ocorrência de um grupo, na ordem da lista: a do candidato é "Você"; as demais, o
 * nome informado, quando o grupo o pergunta, ou "Integrante" e o número, contado a partir de 1. O nome
 * que se repete leva o número ao lado.
 */
export function titulosDasOcorrencias(
  grupo: GrupoDasOcorrencias | undefined,
  respostas: readonly RespostasDaOcorrencia[],
): string[] {
  const incluiCandidato = grupo?.ocorrencias.incluiCandidato ?? false;
  const doCandidato = indiceDaOcorrenciaDoCandidato(incluiCandidato, respostas);
  const nomes = nomesDosIntegrantes(grupo, respostas, doCandidato);
  const repetidos = nomesRepetidos(nomes);
  let integrante = 0;
  return nomes.map((nome, i) =>
    i === doCandidato ? 'Você' : tituloDoIntegrante(nome, ++integrante, repetidos),
  );
}

/** O nome de cada integrante; vazio no candidato e no grupo que não pergunta o nome. */
function nomesDosIntegrantes(
  grupo: GrupoDasOcorrencias | undefined,
  respostas: readonly RespostasDaOcorrencia[],
  doCandidato: number | null,
): string[] {
  const perguntaONome = grupo?.subitens.some((s) => s.dadoCodigo === DADO_NOME_DO_INTEGRANTE);
  return respostas.map((r, i) => (perguntaONome && i !== doCandidato ? nomeInformado(r) : ''));
}

function nomeInformado(respostas: RespostasDaOcorrencia): string {
  const nome = respostas?.[DADO_NOME_DO_INTEGRANTE];
  return typeof nome === 'string' ? nome.trim() : '';
}

function semDiferencaDeCaixa(nome: string): string {
  return nome.toLocaleLowerCase('pt-BR');
}

function nomesRepetidos(nomes: readonly string[]): ReadonlySet<string> {
  const comparaveis = nomes.map(semDiferencaDeCaixa);
  return new Set(comparaveis.filter((nome, i) => comparaveis.indexOf(nome) !== i));
}

function tituloDoIntegrante(nome: string, numero: number, repetidos: ReadonlySet<string>): string {
  const pelaOrdem = `Integrante ${numero}`;
  if (nome === '') return pelaOrdem;
  return repetidos.has(semDiferencaDeCaixa(nome)) ? `${nome} (${pelaOrdem})` : nome;
}
