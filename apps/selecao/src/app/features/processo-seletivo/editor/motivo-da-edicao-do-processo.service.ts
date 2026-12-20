import { computed, inject, Injectable } from '@angular/core';
import { ReleituraDosIdentificadores } from '../wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { primeiroMotivoAtivo } from '../wizard/shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { IDS_DO_MOTIVO_DA_EDICAO } from './motivos-da-edicao-do-processo';

/**
 * Diz qual aviso da página explica por que a edição do processo está parada. Vale o primeiro, na
 * ordem em que o operador o resolve: a ação em andamento, a gravação sem resposta, a leitura que
 * falta e os identificadores do cronograma que faltam confirmar.
 */
@Injectable()
export class MotivoDaEdicaoDoProcesso {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly gravacao = inject(GravacaoDoProcesso);
  private readonly identificadores = inject(ReleituraDosIdentificadores);

  readonly acaoEmAndamento = computed(
    () => this.store.operacaoEmAndamento() || this.gravacao.enviando(),
  );

  readonly gravacaoOuCriacaoSemResposta = computed(
    () => this.gravacao.gravacaoSemResposta() !== null || this.store.criacaoIndefinida(),
  );

  readonly idDoMotivo = computed<string | null>(() =>
    primeiroMotivoAtivo([
      { ativa: this.acaoEmAndamento, valor: IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento },
      {
        ativa: this.gravacaoOuCriacaoSemResposta,
        valor: IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
      },
      { ativa: this.store.releituraPendente, valor: IDS_DO_MOTIVO_DA_EDICAO.leituraPendente },
      {
        ativa: () => this.identificadores.pendente() !== null,
        valor: this.identificadores.idDoAviso,
      },
    ]),
  );
}
