import { computed, inject, Injectable } from '@angular/core';
import { rotuloDaUnidade } from '@uniplus/shared-data/organizacao';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { opcoesComAsGravadas } from '../../../shared/unidades-do-cadastro';
import { CatalogoDeUnidadesDoCadastro } from '../catalogos/catalogo-de-unidades-do-cadastro.service';

/** As unidades que cuidam das bancas das etapas: o que o cadastro oferece e o que o processo gravou. */
@Injectable()
export class UnidadesDasBancasDasEtapas {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly catalogo = inject(CatalogoDeUnidadesDoCadastro);

  /** O cadastro e, quando faltar nele, a unidade que o processo guardou em alguma etapa. */
  readonly paraEscolha = computed(() =>
    opcoesComAsGravadas(this.catalogo.opcoes(), [
      ...this.store.unidadesDasBancasGravadas().values(),
    ]),
  );

  /** A unidade que o processo guardou na etapa; vazio quando ela não declara ou é nova. */
  idGravadoNa(idDaEtapa: string | null): string {
    return this.gravadaNa(idDaEtapa)?.origemId ?? '';
  }

  /** A cópia gravada na etapa prevalece sobre o cadastro, como na unidade da fase. */
  rotulo(id: string, idDaEtapa: string | null): string {
    const gravada = this.gravadaNa(idDaEtapa);
    if (gravada?.origemId === id) return rotuloDaUnidade(gravada);
    const opcao = this.paraEscolha().find((unidade) => unidade.id === id);
    return opcao?.rotulo ?? this.catalogo.textoDaUnidadeSemNome();
  }

  private gravadaNa(idDaEtapa: string | null) {
    return this.store.unidadesDasBancasGravadas().get(idDaEtapa ?? '');
  }
}
