import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  inject,
  signal,
  model,
  viewChildren,
  ElementRef,
} from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { DistribuicoesDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  ButtonComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  FilterBarComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import {
  DistribuicoesDoProcessoConsulta,
  type ProcessoDasDistribuicoes,
} from './distribuicoes-do-processo.consulta';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { RegimeDeTurnoCodigo } from '@uniplus/shared-data/configuracao';

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
/** Tamanho máximo da busca por texto que a API aceita (`q`, UnidadesController). */
export const TAMANHO_MAXIMO_DA_BUSCA = 256;

const regimeTurno: Record<RegimeDeTurnoCodigo, string> = {
  [RegimeDeTurnoCodigo.INTEGRAL]: 'Integral',
  [RegimeDeTurnoCodigo.REGULAR]: 'Regular',
};

@Component({
  selector: 'sel-distribuicoes-do-processo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './distribuicoes-do-processo.component.css',
  templateUrl: './distribuicoes-do-processo.component.html',
  imports: [
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    AlertComponent,
    FilterBarComponent,
    ButtonComponent,
    TagComponent,
  ],
  providers: [DistribuicoesDoProcessoConsulta],
})
export class DistribuicoesDoProcessoComponent {
  readonly processo = input.required<ProcessoDasDistribuicoes>();
  private readonly permissoes = inject(PermissoesService);
  protected readonly consulta = inject(DistribuicoesDoProcessoConsulta);
  protected readonly situacao = this.consulta.situacao;
  protected readonly busca = signal('');
  protected readonly tamanhoMaximoDaBusca = TAMANHO_MAXIMO_DA_BUSCA;
  protected readonly dados = computed(() => {
    const atual = this.situacao();
    if (atual.estado === 'lido') return atual.dados;
    return atual.estado === 'falha' ? (atual.anterior?.dados ?? null) : null;
  });
  protected readonly ofertasCurso = viewChildren<ElementRef<HTMLDetailsElement>>('oferta');
  protected readonly termoBusca = model('');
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
      const atual = this.situacao();
      return atual.estado === 'falha' ? atual.mensagem : null;
    }),
    pendente: computed(() => this.situacao().estado === 'lendo'),
    recarregar: () => this.consulta.tentarNovamente(),
    destino: () => null,
    recusada: computed(() =>
      ['recusado', 'nao-encontrado', 'sem-acesso'].includes(this.situacao().estado),
    ),
  });
  protected readonly ofertasFiltradas = computed(() => {
    const ofertas = this.dados()?.ofertas ?? [];
    const termo = this.normalizar(this.busca());
    if (!termo) return ofertas;
    return ofertas.filter((oferta) => this.normalizar(this.textoDaOferta(oferta)).includes(termo));
  });

  constructor() {
    this.consulta.definirProcesso(this.processo);
  }

  protected numero(valor: number): string {
    return NUMERO.format(valor);
  }

  protected buscar(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.busca.set(event.target.value);
  }

  protected semApuracaoTotal(total: number, semModalidadeApurada: number): boolean {
    return total > 0 && semModalidadeApurada === total;
  }

  private normalizar(valor: string): string {
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR')
      .trim();
  }

  private textoDaOferta(oferta: DistribuicoesDoProcessoDto['ofertas'][number]): string {
    return [
      oferta.curso?.nome ?? '',
      oferta.campus?.nome ?? '',
      this.regimeDeTurnoRotulo(oferta.regimeDeTurno) ?? '',
      ...oferta.turnos.map((turno) => `${turno.codigo} ${turno.rotulo}`),
    ].join(' ');
  }

  protected recolherTodasOfertas(): void {
    if (!this.ofertasCurso() || this.ofertasCurso().length <= 0) {
      return;
    }
    this.ofertasCurso().forEach((oferta) => (oferta.nativeElement.open = false));
  }

  protected expandirTodasOfertas(): void {
    if (!this.ofertasCurso() || this.ofertasCurso().length <= 0) {
      return;
    }
    this.ofertasCurso().forEach((oferta) => (oferta.nativeElement.open = true));
  }

  protected regimeDeTurnoRotulo(regimeDeTurnoCodigo: string): string {
    return regimeTurno[regimeDeTurnoCodigo as RegimeDeTurnoCodigo] ?? 'Não encontrado';
  }
}
