import { DistribuicaoDeVagas } from '../../processo-seletivo.models';
import { PadraoDoEdital, padraoDaOferta, seguemOMesmoPadrao } from './padrao-do-edital';

export interface OfertaForaDoPadrao {
  readonly ofertaCursoId: string;
  /** Uma frase por campo que difere: o que a oferta tem e o que o padrão diria. */
  readonly diferencas: readonly string[];
}

type RotuloDaReferencia = (referenciaId: string | null) => string;

/** Algum processo tem oferta que foge do padrão: decide se a revisão precisa listá-las. */
export function haOfertaForaDoPadrao(ofertas: readonly DistribuicaoDeVagas[]): boolean {
  const seguidora = ofertas.find((oferta) => oferta.propria !== true);
  if (seguidora === undefined) return ofertas.length > 0;
  const padrao = padraoDaOferta(seguidora);
  return ofertas.some((oferta) => oferta.propria === true && !seguemOMesmoPadrao(oferta, padrao));
}

/** As ofertas que divergem do padrão, cada uma com o que muda nela. */
export function ofertasForaDoPadrao(
  ofertas: readonly DistribuicaoDeVagas[],
  rotuloDaReferencia: RotuloDaReferencia,
): OfertaForaDoPadrao[] {
  const seguidora = ofertas.find((oferta) => oferta.propria !== true);
  if (seguidora === undefined) return ofertasSemSeguidora(ofertas, rotuloDaReferencia);
  const padrao = padraoDaOferta(seguidora);
  return ofertas
    .filter((oferta) => oferta.propria === true && !seguemOMesmoPadrao(oferta, padrao))
    .map((oferta) => descreverOfertaForaDoPadrao(oferta, padrao, rotuloDaReferencia));
}

function ofertasSemSeguidora(
  ofertas: readonly DistribuicaoDeVagas[],
  rotuloDaReferencia: RotuloDaReferencia,
): OfertaForaDoPadrao[] {
  return ofertas.map((oferta) => ({
    ofertaCursoId: oferta.ofertaCursoId,
    diferencas: [
      `Regra de distribuição: ${regraEmTexto(oferta)}`,
      `Percentual de reserva: ${oferta.pr || NAO_SE_APLICA}`,
      `Regra de ajuste: ${ajusteEmTexto(oferta)}`,
      `Referência de reserva demográfica: ${rotuloDaReferencia(oferta.referenciaReservaDemograficaId)}`,
      `Modalidades: ${codigos(oferta.modalidades) || NAO_SE_APLICA}`,
    ],
  }));
}

function descreverOfertaForaDoPadrao(
  oferta: DistribuicaoDeVagas,
  padrao: PadraoDoEdital,
  rotuloDaReferencia: RotuloDaReferencia,
): OfertaForaDoPadrao {
  return {
    ofertaCursoId: oferta.ofertaCursoId,
    diferencas: diferencasDoPadrao(oferta, padrao, rotuloDaReferencia),
  };
}

export function diferencasDoPadrao(
  oferta: DistribuicaoDeVagas,
  padrao: PadraoDoEdital,
  rotuloDaReferencia: RotuloDaReferencia,
): string[] {
  return [
    ...diferenca('Regra de distribuição', regraEmTexto(oferta), regraEmTexto(padrao)),
    ...diferenca('Percentual de reserva', oferta.pr || NAO_SE_APLICA, padrao.pr || NAO_SE_APLICA),
    ...diferenca('Regra de ajuste', ajusteEmTexto(oferta), ajusteEmTexto(padrao)),
    ...diferencaDeReferencia(oferta, padrao, rotuloDaReferencia),
    ...diferencasDeModalidades(oferta, padrao),
  ];
}

function diferencaDeReferencia(
  oferta: DistribuicaoDeVagas,
  padrao: PadraoDoEdital,
  rotulo: RotuloDaReferencia,
): string[] {
  return diferenca(
    'Referência de reserva demográfica',
    rotulo(oferta.referenciaReservaDemograficaId),
    rotulo(padrao.referenciaReservaDemograficaId),
  );
}

const NAO_SE_APLICA = 'não se aplica';

function diferenca(campo: string, daOferta: string, doPadrao: string): string[] {
  return daOferta === doPadrao ? [] : [`${campo}: ${daOferta} (padrão: ${doPadrao})`];
}

function regraEmTexto(item: PadraoDoEdital): string {
  return `${item.regraDistribuicaoCodigo} · versão ${item.regraDistribuicaoVersao}`;
}

function ajusteEmTexto(item: PadraoDoEdital): string {
  return item.regraAjusteCodigo === null
    ? NAO_SE_APLICA
    : `${item.regraAjusteCodigo} · versão ${item.regraAjusteVersao ?? ''}`;
}

function diferencasDeModalidades(oferta: DistribuicaoDeVagas, padrao: PadraoDoEdital): string[] {
  const doPadrao = new Set(padrao.modalidades.map((modalidade) => modalidade.id));
  const daOferta = new Set(oferta.modalidades.map((modalidade) => modalidade.id));
  const aMais = oferta.modalidades.filter((modalidade) => !doPadrao.has(modalidade.id));
  const aMenos = padrao.modalidades.filter((modalidade) => !daOferta.has(modalidade.id));

  return [
    ...(aMais.length > 0 ? [`Modalidades a mais: ${codigos(aMais)}`] : []),
    ...(aMenos.length > 0 ? [`Modalidades a menos: ${codigos(aMenos)}`] : []),
  ];
}

function codigos(modalidades: PadraoDoEdital['modalidades']): string {
  return modalidades.map((modalidade) => modalidade.codigo).join(', ');
}
