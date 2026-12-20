import { type Signal } from '@angular/core';
import { CatalogoDeUnidadesDoCadastro } from '../catalogos/catalogo-de-unidades-do-cadastro.service';

interface SituacaoDaNovaFase {
  edicaoLiberada: Signal<boolean>;
  idDoMotivo: Signal<string | null>;
  unidadesSemLista: Signal<boolean>;
  catalogoDeUnidades: CatalogoDeUnidadesDoCadastro;
  semFasesDisponiveis: Signal<boolean>;
  semEscolha: Signal<boolean>;
}

function razaoDaEdicao(situacao: SituacaoDaNovaFase) {
  return {
    ativa: () => !situacao.edicaoLiberada(),
    // Lido na hora de decidir, não na criação da lista.
    get valor() {
      return situacao.idDoMotivo();
    },
  };
}

function razoesDasUnidades(situacao: SituacaoDaNovaFase) {
  return [
    { ativa: () => situacao.unidadesSemLista(), valor: 'cr-nova-fase-sem-unidades' },
    {
      ativa: () => situacao.catalogoDeUnidades.carregando(),
      valor: 'cr-nova-fase-carregando-unidades',
    },
    { ativa: () => !situacao.catalogoDeUnidades.carregada(), valor: null },
  ];
}

export function razoesDaNovaFase(situacao: SituacaoDaNovaFase) {
  return [
    razaoDaEdicao(situacao),
    ...razoesDasUnidades(situacao),
    { ativa: () => situacao.semFasesDisponiveis(), valor: 'cr-nova-fase-sem-fases-disponiveis' },
    { ativa: () => situacao.semEscolha(), valor: 'cr-nova-fase-sem-escolha' },
  ];
}
