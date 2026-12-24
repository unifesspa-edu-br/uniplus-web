import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EmptyStateComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { gruposDeBancas } from './bancas-do-processo';
import { DistribuicaoEntreBancasComponent } from './distribuicao/distribuicao-entre-bancas.component';
import { NomesDasFases } from './nomes-das-fases';

/** Se a conta pode ver as bancas: `verificando` enquanto as permissões carregam. */
type AcessoAsBancas = 'verificando' | 'negado' | 'concedido';

/**
 * As bancas que o processo publicado declara, por fase e por etapa, no conteúdo da aba Bancas do
 * acompanhamento. Só consulta com a permissão de consultar bancas; a API ainda decide pela
 * unidade responsável de cada fase, e a recusa dela é dita dentro da banca.
 */
@Component({
  selector: 'sel-bancas-do-processo',
  standalone: true,
  imports: [
    AlertComponent,
    BancaDoProcessoComponent,
    DistribuicaoEntreBancasComponent,
    EmptyStateComponent,
    SpinnerComponent,
  ],
  providers: [NomesDasFases],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bancas-do-processo.component.html',
  styleUrl: './bancas-do-processo.component.css',
})
export class BancasDoProcessoComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();

  private readonly permissoes = inject(PermissoesService);
  private readonly nomes = inject(NomesDasFases);
  protected readonly nomeDaFase = this.nomes.nomeDaFase;

  protected readonly acesso = computed<AcessoAsBancas>(() => {
    const estado = this.permissoes.estado();
    if (estado === 'pendente' || estado === 'carregando') return 'verificando';
    return this.permissoes.temAlguma(PERMISSAO.selecao.bancasConsultar) ? 'concedido' : 'negado';
  });

  /** Um processo em rascunho ainda não tem configuração publicada: a API não tem bancas a mostrar. */
  protected readonly publicado = computed(() => this.processo().situacao.codigo !== 'RASCUNHO');

  protected readonly grupos = computed(() =>
    gruposDeBancas(this.processo(), this.nomes.nomeDaFase()),
  );

  constructor() {
    effect(() => {
      if (this.acesso() === 'concedido') this.nomes.carregar();
    });
  }
}
