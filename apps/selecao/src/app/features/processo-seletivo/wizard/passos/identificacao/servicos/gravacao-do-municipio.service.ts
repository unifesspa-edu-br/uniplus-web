import { computed, inject, Injectable } from '@angular/core';

import type { LocalidadeSelecionada } from '../../../modelos/identificacao.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import type { ResultadoGravacaoComInconclusiva } from '../../../shared/gravacao/resultado-da-gravacao';

/** A troca do município de um processo já criado, enquanto ele é rascunho. */
@Injectable()
export class GravacaoDoMunicipio {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);

  /** Rascunho, ou processo ainda não criado, e sem criação inconclusiva a reenviar. */
  private readonly declaravel = computed(
    () => this.store.edicaoPermitida() && !this.store.criacaoIndefinida(),
  );

  readonly editavel = computed(() => this.declaravel() && this.store.aceitaEdicao());

  /** O município que o servidor tem, quando a tela já mostra outro num processo criado. */
  readonly substituido = computed(() => {
    const gravada = this.store.localidadeGravada();
    return this.store.processoSeletivoId() !== null && this.aGravar() !== null ? gravada : null;
  });

  /** O município que precisa ir ao servidor, ou `null` quando não há o que gravar. */
  aGravar(): LocalidadeSelecionada | null {
    const desejada = this.store.draft().identificacao.localidade;
    if (!this.declaravel() || desejada === null) return null;
    const mesma = desejada.codigoIbge === this.store.localidadeGravada()?.codigoIbge;
    return mesma ? null : desejada;
  }

  registrarCriada(): void {
    this.store.localidadeGravada.set(this.store.draft().identificacao.localidade);
  }

  /** Sem resposta conclusiva o servidor pode ter gravado o valor enviado: o anterior não vale mais. */
  async gravar(
    processoId: string,
    localidade: LocalidadeSelecionada,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    const geracao = this.store.geracao();
    const { codigoIbge, nome, uf } = localidade;
    const resultado = await this.cadastro.definirLocalidade(processoId, { codigoIbge, nome, uf });
    if (geracao !== this.store.geracao()) return resultado;
    if (resultado.ok) this.store.localidadeGravada.set(localidade);
    else if (resultado.inconclusiva) this.store.localidadeGravada.set(undefined);
    return resultado;
  }
}
