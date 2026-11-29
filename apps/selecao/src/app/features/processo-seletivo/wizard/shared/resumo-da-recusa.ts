import { separarCausas, type CausaDeCampo, type ProblemDetails } from '@uniplus/shared-core/http';

type Explicar = (erro: CausaDeCampo) => string | null;
type FicaNoCampo = (erro: CausaDeCampo) => boolean;

/**
 * O resumo de uma recusa do servidor no passo: cada causa de campo que a tela não mostra junto do
 * campo, com o texto que a tela dá a ela ou, sem ele, a mensagem da API; depois, a mensagem de cada
 * causa geral, que não aponta campo. A causa sem mensagem leva o texto da tela para o código ou,
 * sem ele, o título. A repetição se descarta dentro de cada grupo: uma causa de campo e uma geral
 * com o mesmo texto são causas diferentes. Sem causa nenhuma, a raiz é explicada pelo próprio
 * `code` ou, sem explicação, pelo título.
 */
export function resumoDaRecusa(
  problema: ProblemDetails,
  explicar: Explicar,
  ficaNoCampo: FicaNoCampo,
  tituloDaRaiz: () => string,
): string[] {
  if (!problema.errors?.length) return [explicar(raizDoProblema(problema)) ?? tituloDaRaiz()];
  const { deCampo, gerais } = separarCausas(problema.errors);
  const foraDosCampos = deCampo.filter((causa) => !ficaNoCampo(causa));
  const daCausa = primeiroTextoOu(tituloDaRaiz);
  return [
    ...new Set(foraDosCampos.map((causa) => daCausa(explicar(causa), causa.message))),
    ...new Set(gerais.map((causa) => daCausa(causa.message, explicar({ ...causa, field: '' })))),
  ];
}

/** O primeiro texto que diz algo; sem nenhum, o título. */
function primeiroTextoOu(titulo: () => string) {
  return (...textos: readonly (string | null)[]) =>
    textos.find((texto) => texto?.trim()) ?? titulo();
}

function raizDoProblema(problema: ProblemDetails): CausaDeCampo {
  return { field: '', code: problema.code, message: problema.title };
}

/**
 * O resumo que a condução do assistente recebe: quando todas as causas ficaram junto dos campos, a
 * lista vazia seria tratada como resposta descartada e a recusa sumiria sem ser anunciada; o aviso
 * aponta os campos marcados.
 */
export function resumoOuAvisoDosCampos(resumo: readonly string[], aviso: string): string[] {
  return resumo.length > 0 ? [...resumo] : [aviso];
}

/**
 * O resumo da falha do servidor (status 500 ou mais), em que nenhuma causa marca campo: cada causa
 * de campo que a tela explica, com o texto dela, uma vez só; a mensagem de cada causa geral, uma vez
 * só; e o título da raiz quando há causa que a tela não explica, causa geral sem mensagem, ou
 * nenhuma causa e a raiz também sem explicação.
 */
export function resumoDaFalhaDoServidor(
  problema: ProblemDetails,
  explicar: Explicar,
  tituloDaRaiz: () => string,
): string[] {
  if (!problema.errors?.length) return [explicar(raizDoProblema(problema)) ?? tituloDaRaiz()];
  const { deCampo, gerais } = separarCausas(problema.errors);
  const textos = deCampo.map(explicar);
  const mensagens = gerais.map((causa) => causa.message).filter((texto) => texto?.trim());
  const explicadas = [...semRepeticao(textos), ...semRepeticao(mensagens)];
  const semExplicacao = mensagens.length < gerais.length || textos.includes(null);
  return semExplicacao ? [...explicadas, tituloDaRaiz()] : explicadas;
}

/** Os textos que dizem algo, uma vez só. */
function semRepeticao(textos: readonly (string | null)[]): string[] {
  return [...new Set(textos.filter((texto): texto is string => texto !== null))];
}
