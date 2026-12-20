import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { type RazaoDaIndisponibilidade } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';

export const IDS_DOS_MOTIVOS_DO_PESO = { carregando: 'peso-area-lista-carregando' } as const;

export const TEXTO_DA_LISTA_CARREGANDO =
  'Aguarde o carregamento da lista de resoluções de Peso por Área.';

interface SituacaoDoPesoPorArea {
  edicaoParada: RazaoDaIndisponibilidade;
  listaCarregando: () => boolean;
  listaVazia: () => boolean;
}

export function bloqueiosDoPesoPorArea(situacao: SituacaoDoPesoPorArea) {
  const carregando = { ativa: situacao.listaCarregando, valor: IDS_DOS_MOTIVOS_DO_PESO.carregando };
  return {
    secao: bloqueioComMotivo([situacao.edicaoParada, carregando]),
    seletor: bloqueioComMotivo([
      situacao.edicaoParada,
      { ...carregando, ativa: () => situacao.listaCarregando() && situacao.listaVazia() },
    ]),
    atualizar: bloqueioComMotivo([carregando]),
  };
}
