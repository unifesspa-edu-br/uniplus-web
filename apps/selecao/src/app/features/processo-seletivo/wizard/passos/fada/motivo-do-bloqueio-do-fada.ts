import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { type ParadaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { BasesLegaisDoFada } from './bases-legais-do-fada.service';

export const IDS_DO_MOTIVO_DO_FADA = {
  regrasCarregando: 'f-fada-regras-carregando',
  basesLegaisCarregando: 'f-fada-bases-legais-carregando',
} as const;
export const TEXTO_DAS_BASES_LEGAIS_CARREGANDO = 'Aguarde o carregamento das bases legais.';

export function bloqueiosDosCatalogosDoFada(
  parada: ParadaDaEdicaoDoPasso,
  catalogos: CatalogosDeClassificacao,
  basesLegais: BasesLegaisDoFada,
) {
  const edicao = razaoDaEdicaoParada(parada.parada, parada.idDoMotivo);
  const ids = IDS_DO_MOTIVO_DO_FADA;
  const regras = { ativa: catalogos.fada.carregando, valor: ids.regrasCarregando };
  const bases = { ativa: basesLegais.carregando, valor: ids.basesLegaisCarregando };
  return {
    regra: bloqueioComMotivo([edicao, regras]),
    baseLegal: bloqueioComMotivo([edicao, bases]),
  };
}
