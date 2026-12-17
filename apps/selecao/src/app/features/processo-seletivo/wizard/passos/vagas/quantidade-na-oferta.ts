import { DistribuicaoDeVagas } from '../../processo-seletivo.models';
import { ehRamoFederal, quantidadeEhDeclarada } from './composicao-de-vagas';

/**
 * O que a oferta faz com a quantidade de uma modalidade: o edital a declara, a regra a calcula, ou
 * a oferta não a oferece.
 */
type QuantidadeNaOferta = 'declarada' | 'calculada' | 'nao-oferecida';

/**
 * A mesma modalidade pode ser declarada numa oferta e calculada em outra: quem decide é o ramo da
 * regra de cada oferta. Composição desconhecida não se presume declarada nem calculada.
 */
export function quantidadeNaOferta(
  oferta: DistribuicaoDeVagas,
  modalidadeId: string,
  composicaoVagas?: string,
): QuantidadeNaOferta {
  const oferece = oferta.modalidades.some((modalidade) => modalidade.id === modalidadeId);
  if (composicaoVagas === undefined || !oferece) return 'nao-oferecida';

  return quantidadeEhDeclarada(composicaoVagas, ehRamoFederal(oferta.ramoDaDistribuicao))
    ? 'declarada'
    : 'calculada';
}
