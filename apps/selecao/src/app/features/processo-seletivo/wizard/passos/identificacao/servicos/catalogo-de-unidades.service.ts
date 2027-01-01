import { computed, inject, Injectable } from '@angular/core';
import { acompanharCatalogo } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { opcoesComAsGravadas, type OpcaoDeUnidade } from '../../../shared/unidades-do-cadastro';
import { CatalogoDeUnidadesDoCadastro } from '../../cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';

/** As unidades administradoras que o operador pode escolher, com a leitura do catálogo e sua falha. */
@Injectable()
export class CatalogoDeUnidades {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CatalogoDeUnidadesDoCadastro);

  readonly carregando = this.cadastro.carregando;
  readonly erro = this.cadastro.erro;

  readonly leitura = acompanharCatalogo({
    assunto: 'unidades administradoras',
    falha: this.erro,
    pendente: this.carregando,
    recarregar: () => this.cadastro.recarregar(),
    destino: () => document.getElementById('f-unidade'),
  });

  /**
   * Catálogo vivo mais, quando faltar, a unidade que o processo retomado declara.
   *
   * A unidade referenciada pode ter saído do catálogo, e a própria leitura do catálogo pode falhar.
   * Em ambos os casos o campo, congelado depois da criação, abriria sem valor, e o operador não
   * teria como identificar quem administra o certame. O snapshot devolvido por Seleção traz sigla e
   * nome, e é a única fonte desse rótulo nessa situação.
   */
  readonly opcoes = computed<readonly OpcaoDeUnidade[]>(() => {
    const snapshot = this.store.remoteSnapshot()?.unidadeAdministradora;

    return opcoesComAsGravadas(this.cadastro.opcoes(), snapshot === undefined ? [] : [snapshot]);
  });

  constructor() {
    this.cadastro.carregar();
  }
}
