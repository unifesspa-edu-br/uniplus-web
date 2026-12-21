import {
  motivoDaRecusa,
  paginaDoErro,
  separarCausas,
  type CausaDeCampo,
  type ProblemDetails,
} from '@uniplus/shared-core/http';

import { linhasSemRepeticao, textoDaRecusaNoResumo } from './recusas/texto-da-recusa-no-resumo';

type Explicar = (erro: CausaDeCampo) => string | null;

export function resumoDaRecusa(
  problema: ProblemDetails,
  explicar: Explicar,
  tituloDaRaiz: () => string,
): string[] {
  if (!problema.errors?.length)
    return [explicar(raizDoProblema(problema)) ?? motivoDaRecusa(problema)];
  return linhasSemRepeticao(
    problema.errors.map((causa) => textoDaCausa(causa, problema, explicar, tituloDaRaiz)),
  );
}

function textoDaCausa(
  causa: NonNullable<ProblemDetails['errors']>[number],
  problema: ProblemDetails,
  explicar: Explicar,
  titulo: () => string,
): string {
  const mensagem = causa.message?.trim() ? causa.message : null;
  const texto = explicar({ ...causa, field: causa.field ?? '' });
  return textoDaRecusaNoResumo({
    mensagem: (causa.field !== undefined ? texto || mensagem : mensagem || texto) || titulo(),
    codigo: causa.code,
    pagina: paginaDoErro(problema, causa.code),
  });
}

function raizDoProblema(problema: ProblemDetails): CausaDeCampo {
  return { field: '', code: problema.code, message: problema.title };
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
  const explicadas = [...textosValidos(textos), ...textosValidos(mensagens)];
  const semExplicacao = mensagens.length < gerais.length || textos.includes(null);
  return semExplicacao ? [...explicadas, tituloDaRaiz()] : explicadas;
}

function textosValidos(textos: readonly (string | null | undefined)[]): string[] {
  return linhasSemRepeticao(textos.filter((texto): texto is string => texto != null));
}
