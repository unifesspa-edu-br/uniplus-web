import { type Signal } from '@angular/core';
import type { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';
import { CatalogoDeUnidadesDoCadastro } from '../catalogos/catalogo-de-unidades-do-cadastro.service';

interface SituacaoDaNovaFase {
  cronograma: Pick<FormularioDoCronograma, 'razaoDeEdicaoParada'>;
  unidadesSemLista: Signal<boolean>;
  catalogoDeUnidades: CatalogoDeUnidadesDoCadastro;
  semFasesDisponiveis: Signal<boolean>;
  semEscolha: Signal<boolean>;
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
    situacao.cronograma.razaoDeEdicaoParada,
    ...razoesDasUnidades(situacao),
    { ativa: () => situacao.semFasesDisponiveis(), valor: 'cr-nova-fase-sem-fases-disponiveis' },
    { ativa: () => situacao.semEscolha(), valor: 'cr-nova-fase-sem-escolha' },
  ];
}
