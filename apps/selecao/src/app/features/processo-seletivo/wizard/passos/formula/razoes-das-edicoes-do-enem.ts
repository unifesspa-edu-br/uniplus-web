import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { type RazaoDaIndisponibilidade } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';

export const IDS_DOS_MOTIVOS_DAS_EDICOES = {
  gravando: 'edicoes-gravando',
  catalogo: 'edicoes-catalogo',
  indisponivel: 'edicoes-indisponivel',
} as const;

interface SituacaoDasEdicoes {
  edicaoParada: RazaoDaIndisponibilidade;
  gravando: () => boolean;
  catalogoIndisponivel: () => boolean;
  classificacaoNaoGravada: () => boolean;
}

function razoesComunsDosControles(situacao: SituacaoDasEdicoes) {
  return [
    situacao.edicaoParada,
    { ativa: situacao.gravando, valor: IDS_DOS_MOTIVOS_DAS_EDICOES.gravando },
  ];
}

export function bloqueiosDasEdicoesDoEnem(situacao: SituacaoDasEdicoes) {
  const comuns = razoesComunsDosControles(situacao);
  return {
    campos: bloqueioComMotivo(comuns),
    acrescentar: bloqueioComMotivo([
      ...comuns,
      { ativa: situacao.catalogoIndisponivel, valor: IDS_DOS_MOTIVOS_DAS_EDICOES.catalogo },
    ]),
    gravar: bloqueioComMotivo([
      ...comuns,
      { ativa: situacao.classificacaoNaoGravada, valor: IDS_DOS_MOTIVOS_DAS_EDICOES.indisponivel },
    ]),
  };
}
