import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { type RazaoDaIndisponibilidade } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';

export const IDS_DOS_MOTIVOS_DA_FORMULA = { carregando: 'formula-catalogos-carregando' } as const;

interface SituacaoDaFormula {
  edicaoParada: RazaoDaIndisponibilidade;
  catalogosCarregando: () => boolean;
}

export function bloqueiosDaFormula(situacao: SituacaoDaFormula) {
  const razoesDosSeletores = [
    situacao.edicaoParada,
    { ativa: situacao.catalogosCarregando, valor: IDS_DOS_MOTIVOS_DA_FORMULA.carregando },
  ];
  return {
    campos: bloqueioComMotivo([situacao.edicaoParada]),
    // Os campos só têm a edição parada, que é a primeira razão dos seletores.
    seletores: bloqueioComMotivo(razoesDosSeletores),
  };
}
