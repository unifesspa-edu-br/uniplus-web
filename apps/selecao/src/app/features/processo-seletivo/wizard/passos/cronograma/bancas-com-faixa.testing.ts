import {
  ATO_INDIVIDUAL,
  REGRA_COM_FAIXA,
} from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { acrescentarBancaNaEtapa } from './bancas-da-etapa.testing';
import type { ContextoDoCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_BANCA_HETERO } from './cronograma.testing';

function abrirEtapa(tela: ContextoDoCronograma) {
  tela.comFases(ID_AVALIACAO);
  tela.comEtapasEmFases(['AVALIACAO']);
  tela.expansao.alternarFase(0);
  tela.expansao.alternarEtapa(0);
  return tela.cronograma.etapas.at(0);
}

export function montarBancaComFaixa(tela: ContextoDoCronograma, temFaixa: boolean): void {
  const etapa = abrirEtapa(tela);
  acrescentarBancaNaEtapa(tela.edicao, etapa, ID_BANCA_HETERO);
  const bancas = tela.edicao.bancasDaEtapa(etapa);
  const regra = temFaixa ? REGRA_COM_FAIXA : ATO_INDIVIDUAL;
  tela.edicao.escreverBancas(etapa, [{ ...bancas[0], regraDeDeliberacao: regra }]);
  tela.detectar();
}
