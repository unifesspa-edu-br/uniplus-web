import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import {
  type AnaliseComBancasDto,
  type LocalDaFase,
  type MudancaDoModoDto,
} from '@uniplus/shared-data/selecao';
import { instanteLegivel } from '@uniplus/shared-utils';

import { aceitaIndicacao } from '../indicacao/regras-da-indicacao';
import { rotaDaIndicacao } from '../indicacao/rota-da-indicacao';
import { ModoDaAnalise } from './modo-da-analise';
import { MudarModoDialogComponent } from './mudar-modo-dialog.component';
import { PessoasQueEsperamIndicacaoComponent } from './pessoas-que-esperam-indicacao.component';
import { TEXTOS_DA_ESCOLHA } from './textos-da-distribuicao';

/** Uma análise que tem modo de distribuição; a de recurso, por exemplo, não tem. */
export type AnaliseComModo = AnaliseComBancasDto & {
  readonly formaDeEncaminhamento: NonNullable<AnaliseComBancasDto['formaDeEncaminhamento']>;
};

export function distribuiPessoas(analise: AnaliseComBancasDto): analise is AnaliseComModo {
  return analise.formaDeEncaminhamento !== null;
}

const FALHA_DO_HISTORICO = 'O modo em vigor continua na tela. Só o histórico não foi lido.';

/** Quem definiu o modo, quando e, se houve mudança, de qual para qual. */
function fraseDaUltimaMudanca(mudanca: MudancaDoModoDto): string {
  const quem = mudanca.definidaPorNome ?? 'uma pessoa sem nome registrado';
  const quando = instanteLegivel(mudanca.definidaEm);
  if (mudanca.formaAnterior === null) return `Definido por ${quem} em ${quando}.`;
  const de = mudanca.formaAnterior.rotulo;
  return `Mudado de ${de} para ${mudanca.forma.rotulo} por ${quem} em ${quando}.`;
}

/** Uma análise: quantas bancas tem, o modo em vigor, quem o definiu e a ação de mudar. */
@Component({
  selector: 'sel-analise-da-distribuicao',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    MudarModoDialogComponent,
    PessoasQueEsperamIndicacaoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [ModoDaAnalise],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analise-da-distribuicao.component.html',
  styleUrl: './distribuicao.css',
})
export class AnaliseDaDistribuicaoComponent {
  readonly local = input.required<LocalDaFase>();
  readonly analise = input.required<AnaliseComModo>();
  readonly etapa = input<string | null>(null);
  readonly mostrarModalidades = input(false);
  readonly podeAlterar = input(false);

  protected readonly modo = inject(ModoDaAnalise);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly permissoes = inject(PermissoesService);
  protected readonly mudando = signal(false);
  protected readonly textosDaEscolha = TEXTOS_DA_ESCOLHA;
  protected readonly aceitaIndicacao = aceitaIndicacao;

  protected readonly idBase = computed(() => `analise-${this.analise().bancaDeclaradaId}`);
  protected readonly ultimaMudanca = computed(() => {
    const mudanca = this.modo.vigente()?.ultimaMudanca;
    return mudanca ? fraseDaUltimaMudanca(mudanca) : null;
  });

  /** O caminho das pessoas da análise, para quem indica a banca, em qualquer modo. */
  protected readonly rotaDaIndicacao = computed(() => {
    if (!this.permissoes.temAlguma(PERMISSAO.selecao.bancasIndicar)) return null;
    const { processoId, faseId } = this.local();
    return rotaDaIndicacao(processoId, faseId, this.analise().bancaDeclaradaId);
  });

  /** No modo manual quem abre indica a banca; no automático, só vê as pessoas. */
  protected readonly textoDaLigacao = computed(() => {
    const emVigor = this.modo.vigente()?.modo ?? this.analise().formaDeEncaminhamento;
    return aceitaIndicacao(emVigor) ? 'Indicar a banca das pessoas' : 'Ver as pessoas da análise';
  });

  protected readonly historico = acompanharLeitura({
    falha: computed(() => (this.modo.historicoFalhou() ? FALHA_DO_HISTORICO : null)),
    pendente: this.modo.lendo,
    recarregar: () => void this.modo.reler(),
    registro: computed(() => {
      const local = this.local();
      return `${local.processoId}|${local.faseId}|${this.analise().bancaDeclaradaId}`;
    }),
    destino: () => this.host.nativeElement.querySelector('h5'),
  });

  /** Com uma leitura em curso, o diálogo abriria sobre um modo que ainda pode mudar. */
  protected abrirAMudanca(): void {
    if (!this.modo.lendo()) this.mudando.set(true);
  }

  constructor() {
    effect(() => {
      const analise = this.analise();
      const local = { ...this.local(), etapaId: analise.etapaId };
      untracked(() =>
        this.modo.iniciar(
          { ...local, bancaId: analise.bancaDeclaradaId },
          analise.formaDeEncaminhamento,
        ),
      );
    });
  }
}
