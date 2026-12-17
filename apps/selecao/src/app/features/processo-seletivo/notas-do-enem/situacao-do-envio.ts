import type { GeracaoDeEnvioDto, ParteDoEnvioDto } from '@uniplus/shared-data/selecao';

function instante(texto: string): number {
  return Date.parse(texto);
}

/** O envio gerado por último; nulo sem nenhum envio. Não depende da ordem em que a API devolve a lista. */
export function ultimoEnvio(envios: readonly GeracaoDeEnvioDto[]): GeracaoDeEnvioDto | null {
  let maisRecente: GeracaoDeEnvioDto | null = null;
  for (const envio of envios) {
    if (maisRecente === null || instante(envio.geradoEm) > instante(maisRecente.geradoEm))
      maisRecente = envio;
  }
  return maisRecente;
}

/** As partes do envio cujo retorno ainda não chegou, na ordem do número. */
export function partesPendentes(envio: GeracaoDeEnvioDto): readonly ParteDoEnvioDto[] {
  return envio.partes
    .filter((parte) => retornoDaParte(parte) === null)
    .sort((a, b) => a.numero - b.numero);
}

/** Quando o retorno da parte foi recebido pela última vez; nulo se ele ainda não chegou. */
export function retornoDaParte(parte: ParteDoEnvioDto): string | null {
  let maisRecente: string | null = null;
  for (const { recebidoEm } of parte.recebimentos) {
    if (maisRecente === null || instante(recebidoEm) > instante(maisRecente))
      maisRecente = recebidoEm;
  }
  return maisRecente;
}

/** A edição só está completa quando o retorno de todas as partes do último envio chegou. */
export function edicaoCompleta(envio: GeracaoDeEnvioDto): boolean {
  return envio.partesRecebidas === envio.totalDePartes;
}

/** "falta a parte 2", "faltam as partes 2 e 3"; nulo quando nenhuma parte está pendente. */
export function fraseDasPartesPendentes(envio: GeracaoDeEnvioDto): string | null {
  const numeros = partesPendentes(envio).map((parte) => parte.numero);
  if (numeros.length === 0) return null;
  if (numeros.length === 1) return `falta a parte ${numeros[0]}`;
  return `faltam as partes ${listaComE(numeros)}`;
}

function listaComE(numeros: readonly number[]): string {
  const ultimo = numeros[numeros.length - 1];
  return `${numeros.slice(0, -1).join(', ')} e ${ultimo}`;
}
