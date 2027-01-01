import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharLeitura,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';
import {
  IndicadoresDoProcessoConsulta,
  type ProcessoDosIndicadores,
} from './indicadores-do-processo.consulta';

@Component({
  selector: 'sel-indicadores-do-processo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './indicadores-do-processo.component.css',
  templateUrl: './indicadores-do-processo.component.html',
  imports: [AlertComponent, EmptyStateComponent, FalhaDeLeituraComponent],
  providers: [IndicadoresDoProcessoConsulta],
})
export class IndicadoresDoProcessoComponent {
  readonly processo = input.required<ProcessoDosIndicadores>();
  private readonly permissoes = inject(PermissoesService);
  protected readonly consulta = inject(IndicadoresDoProcessoConsulta);
  protected readonly situacao = this.consulta.situacao;
  protected readonly idDoEstado = 'sel-indicadores-estado';
  protected readonly dados = computed(() => {
    const situacao = this.situacao();
    if (situacao.estado === 'lido') return situacao.dados;
    return situacao.estado === 'falha' ? (situacao.anterior?.dados ?? null) : null;
  });
  protected readonly leituraDasPermissoes = acompanharLeitura({
    falha: computed(() =>
      this.permissoes.estado() === 'indisponivel'
        ? 'Não foi possível conferir suas permissões. Tente novamente.'
        : null,
    ),
    pendente: computed(() => this.permissoes.estado() === 'carregando'),
    recarregar: () => void this.permissoes.recarregar(),
    destino: () => null,
    assunto: 'permissões',
  });
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.situacao().estado === 'lendo'),
    recarregar: () => this.consulta.tentarNovamente(),
    registro: computed(() => this.processo().id),
    destino: () => null,
    recusada: computed(() =>
      ['recusado', 'nao-encontrado', 'sem-acesso'].includes(this.situacao().estado),
    ),
  });

  constructor() {
    this.consulta.definirProcesso(this.processo);
  }
}
