import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { CatalogosDeAtendimento } from './catalogos-de-atendimento.service';

export const IDS_DO_MOTIVO_DO_ATENDIMENTO = {
  carregando: 'atend-aviso-carregando',
  erro: 'atend-aviso-erro-do-catalogo',
} as const;

export function motivoDoBloqueioDoAtendimento(catalogos: CatalogosDeAtendimento) {
  const parada = paradaDaEdicaoDoPasso();
  return bloqueioComMotivo([
    razaoDaEdicaoParada(parada.parada, parada.idDoMotivo),
    { ativa: () => catalogos.carregando(), valor: IDS_DO_MOTIVO_DO_ATENDIMENTO.carregando },
    { ativa: () => catalogos.erro() !== null, valor: IDS_DO_MOTIVO_DO_ATENDIMENTO.erro },
  ]);
}
