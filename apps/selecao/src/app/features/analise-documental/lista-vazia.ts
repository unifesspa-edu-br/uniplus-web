import {
  SituacaoDoCadastroCodigo,
  type CadastroDaBancaDto,
  type FiltroDosCadastros,
} from '@uniplus/shared-data/selecao';

export interface AvisoDeListaVazia {
  readonly titulo: string;
  readonly descricao: string;
  readonly podeLimpar: boolean;
}

export function temFiltro(filtro: FiltroDosCadastros): boolean {
  return Object.values(filtro).some((valor) => valor !== null);
}

export function avisoDeListaVazia(filtro: FiltroDosCadastros): AvisoDeListaVazia {
  if (!temFiltro(filtro)) {
    return {
      titulo: 'Nenhum cadastro nesta banca',
      descricao: 'Quando houver cadastros para analisar, eles aparecem aqui.',
      podeLimpar: false,
    };
  }
  const soDisponiveis =
    filtro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL &&
    filtro.modalidade === null &&
    filtro.chamadaId === null &&
    filtro.atribuidaAMim === null;
  return soDisponiveis ? SEM_DISPONIVEL : SEM_CADASTRO_NO_FILTRO;
}

const SEM_DISPONIVEL: AvisoDeListaVazia = {
  titulo: 'Nenhum cadastro disponível nesta banca',
  descricao: 'Não há cadastro para assumir agora.',
  podeLimpar: true,
};

const SEM_CADASTRO_NO_FILTRO: AvisoDeListaVazia = {
  titulo: 'Nenhum cadastro com estes filtros',
  descricao: 'Limpe os filtros para ver os demais cadastros.',
  podeLimpar: true,
};

export function nenhumDisponivel(cadastros: readonly CadastroDaBancaDto[]): boolean {
  return (
    cadastros.length > 0 &&
    cadastros.every((cadastro) => cadastro.situacao !== SituacaoDoCadastroCodigo.DISPONIVEL)
  );
}
