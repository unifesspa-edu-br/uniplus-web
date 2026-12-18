import { DistribuicaoDeVagas } from '../../processo-seletivo.models';
import { comOPadrao } from './edicao-do-quadro';
import { ModalidadeDoCatalogo } from './modalidades-da-distribuicao';
import { PadraoDoEdital, padraoDaOferta } from './padrao-do-edital';

type CatalogoDeModalidades = ReadonlyMap<string, ModalidadeDoCatalogo>;

function daOferta(
  ofertas: readonly DistribuicaoDeVagas[],
  ofertaCursoId: string,
  nova: (oferta: DistribuicaoDeVagas) => DistribuicaoDeVagas,
): DistribuicaoDeVagas[] {
  return ofertas.map((oferta) => (oferta.ofertaCursoId === ofertaCursoId ? nova(oferta) : oferta));
}

/** A base dos identificadores dos campos do editor da oferta própria. */
export function idBaseDaOfertaPropria(ofertaCursoId: string): string {
  return `f-propria-${ofertaCursoId}`;
}

/** O título do editor da oferta própria, que recebe o foco quando ele abre. */
export function idDoTituloDaOfertaPropria(ofertaCursoId: string): string {
  return `${idBaseDaOfertaPropria(ofertaCursoId)}-titulo`;
}

/** A ação da linha da oferta no quadro, que recebe o foco quando o editor fecha. */
export function idDaAcaoConfigurarAParte(ofertaCursoId: string): string {
  return `configurar-a-parte-${ofertaCursoId}`;
}

/** Só marca a oferta: ela segue com o que tem, e o padrão deixa de reescrevê-la. */
export function comConfiguracaoPropria(
  ofertas: readonly DistribuicaoDeVagas[],
  ofertaCursoId: string,
): DistribuicaoDeVagas[] {
  return daOferta(ofertas, ofertaCursoId, (oferta) => ({ ...oferta, propria: true }));
}

/** A oferta recebe o padrão como qualquer outra; o total e as quantidades que digitou ficam. */
export function seguindoOPadrao(
  ofertas: readonly DistribuicaoDeVagas[],
  ofertaCursoId: string,
  padrao: PadraoDoEdital,
  catalogo: CatalogoDeModalidades,
): DistribuicaoDeVagas[] {
  return daOferta(ofertas, ofertaCursoId, (oferta) => ({
    ...comOPadrao(oferta, padrao, catalogo),
    propria: false,
  }));
}

/** Altera só a oferta; regra, modalidades e quadro seguem coerentes entre si como no padrão. */
export function comAlteracaoDaOferta(
  ofertas: readonly DistribuicaoDeVagas[],
  alteracao: { readonly ofertaCursoId: string; readonly patch: Partial<PadraoDoEdital> },
  catalogo: CatalogoDeModalidades,
): DistribuicaoDeVagas[] {
  return daOferta(ofertas, alteracao.ofertaCursoId, (oferta) =>
    comOPadrao(oferta, { ...padraoDaOferta(oferta), ...alteracao.patch }, catalogo),
  );
}
