import type { DocumentoDaConfiguracaoExigencia } from '@uniplus/shared-data/selecao';

type Exigencia = DocumentoDaConfiguracaoExigencia;
type Nomear = (exigencia: Exigencia) => string;

/** As exigências que usam o arquivo enviado nesta. */
export function usamOArquivo(chave: string, todas: readonly Exigencia[]): readonly Exigencia[] {
  return todas.filter((outra) => outra.exigenciaDeEnvioChave === chave);
}

function enumerados(nomes: readonly string[]): string {
  return new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(nomes);
}

/** O que a exigência compartilha, em uma frase; vazio quando o envio é só dela. */
export function resumoDoEnvio(
  exigencia: Exigencia,
  todas: readonly Exigencia[],
  nomear: Nomear,
): string {
  const chave = exigencia.exigenciaDeEnvioChave;
  if (chave) {
    const indicada = todas.find((outra) => outra.chave === chave);
    return `Usa o arquivo enviado em ${indicada ? nomear(indicada) : 'outra exigência'}`;
  }
  const dependentes = usamOArquivo(exigencia.chave, todas);
  if (dependentes.length === 0) return '';
  return `O arquivo enviado nesta vale também para ${enumerados(dependentes.map(nomear))}`;
}

/**
 * O que dizer antes de retirar a exigência que recebe o arquivo. Publicada não muda, e o servidor
 * recusa a retificação que deixar o vínculo sem a indicada.
 */
export function avisoDaRetirada(nomeDaRetirada: string, dependentes: readonly string[]): string {
  const usam = dependentes.length > 1 ? 'usam' : 'usa';
  return (
    `${enumerados(dependentes)} ${usam} o arquivo enviado em ${nomeDaRetirada}. ` +
    'O servidor só aceita esta retirada se a exigência que usa o arquivo também for retirada ' +
    'ou, quando incluída nesta retificação, passar a pedir o próprio arquivo.'
  );
}
