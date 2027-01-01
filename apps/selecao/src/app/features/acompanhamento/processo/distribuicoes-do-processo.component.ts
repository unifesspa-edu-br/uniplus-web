import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  AlertComponent,
  ButtonComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  FilterBarComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import {
  DistribuicoesDoProcessoConsulta,
  type ProcessoDasDistribuicoes,
} from './distribuicoes-do-processo.consulta';
import {
  avisoDeInscricoesSemModalidade,
  concorrenciaDaModalidade,
  concorrenciaDaOpcao,
  formatarNumero,
  inscricoesDaModalidade,
  ofertaCombinaComABusca,
  regimeDaOferta,
  rotuloDaOpcao,
  rotuloDeVagas,
  turnosDaOferta,
} from './apresentacao-das-distribuicoes';

/** Tamanho máximo do texto da busca por oferta. */
const TAMANHO_MAXIMO_DA_BUSCA = 256;

@Component({
  selector: 'sel-distribuicoes-do-processo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './distribuicoes-do-processo.component.css',
  templateUrl: './distribuicoes-do-processo.component.html',
  imports: [
    AlertComponent,
    ButtonComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    FilterBarComponent,
  ],
  providers: [DistribuicoesDoProcessoConsulta],
})
export class DistribuicoesDoProcessoComponent {
  readonly processo = input.required<ProcessoDasDistribuicoes>();
  private readonly permissoes = inject(PermissoesService);
  protected readonly consulta = inject(DistribuicoesDoProcessoConsulta);
  protected readonly situacao = this.consulta.situacao;
  protected readonly idDoEstado = 'sel-distribuicoes-estado';
  protected readonly busca = signal('');
  protected readonly tamanhoMaximoDaBusca = TAMANHO_MAXIMO_DA_BUSCA;
  protected readonly detalhesDasOfertas =
    viewChildren<ElementRef<HTMLDetailsElement>>('detalhesDaOferta');
  protected readonly dados = computed(() => {
    const atual = this.situacao();
    if (atual.estado === 'lido') return atual.dados;
    return atual.estado === 'falha' ? (atual.anterior?.dados ?? null) : null;
  });
  protected readonly ofertasFiltradas = computed(() =>
    (this.dados()?.ofertas ?? []).filter((oferta) => ofertaCombinaComABusca(oferta, this.busca())),
  );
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
    registro: computed(() => this.processo().id),
    destino: () => null,
    recusada: computed(() =>
      ['recusado', 'nao-encontrado', 'sem-acesso'].includes(this.situacao().estado),
    ),
  });

  protected readonly avisoDeInscricoesSemModalidade = avisoDeInscricoesSemModalidade;
  protected readonly concorrenciaDaModalidade = concorrenciaDaModalidade;
  protected readonly concorrenciaDaOpcao = concorrenciaDaOpcao;
  protected readonly formatarNumero = formatarNumero;
  protected readonly inscricoesDaModalidade = inscricoesDaModalidade;
  protected readonly regimeDaOferta = regimeDaOferta;
  protected readonly rotuloDaOpcao = rotuloDaOpcao;
  protected readonly rotuloDeVagas = rotuloDeVagas;
  protected readonly turnosDaOferta = turnosDaOferta;

  constructor() {
    this.consulta.definirProcesso(this.processo);
  }

  protected abrirOuFecharTodas(abrir: boolean): void {
    this.detalhesDasOfertas().forEach((detalhes) => (detalhes.nativeElement.open = abrir));
  }
}
