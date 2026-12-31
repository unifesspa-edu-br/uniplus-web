import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { InscricaoDto } from '@uniplus/shared-data/selecao';
import { formatarPrazoDaCorrecao } from '@uniplus/shared-inscricao/comprovante';
import { ConferenciaDaGravacaoComponent } from '@uniplus/shared-ui/components';
import { ANCORA_DE_ENVIO } from './destino-da-ancora';
import type { Operacao } from './gravacao-da-inscricao.tipo';

/** Os botões de gravação preservam o foco durante a operação. */
@Component({
  selector: 'ptl-acoes-da-inscricao',
  standalone: true,
  imports: [ConferenciaDaGravacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-da-inscricao.component.html',
  styleUrl: './acoes-da-inscricao.component.css',
})
export class AcoesDaInscricaoComponent {
  protected readonly ancoraDeEnvio = ANCORA_DE_ENVIO;
  protected readonly idDoMotivo = 'motivo-do-bloqueio-das-acoes';
  protected readonly idDaConferencia = 'conferencia-do-que-foi-gravado';
  readonly titulo = input('Concluir a inscrição');
  readonly rotuloDoEnvio = input('Enviar inscrição');
  readonly rotuloDoReenvio = input('Reenviar inscrição');
  readonly noUltimoPasso = input.required<boolean>();
  readonly enviada = input(false);
  readonly alterada = input(false);
  readonly alteracaoNaoEnviada = input<InscricaoDto['alteracaoNaoEnviada']>(null);
  readonly prazoDaCorrecao = input<InscricaoDto['prazoDaCorrecao']>(null);
  protected readonly textoDoPrazo = computed(() => formatarPrazoDaCorrecao(this.prazoDaCorrecao()));
  /** Uma gravação ou releitura em andamento, ou a página que precisa ser recarregada. */
  readonly bloqueada = input(false);
  /** Por que não é possível salvar agora, quando a tela ainda não mostra o motivo de outra forma. */
  readonly motivoDoBloqueio = input<string | null>(null);
  readonly operacao = input<Operacao | null>(null);
  /** A tela espera a consulta do que foi gravado. */
  readonly conferindo = input(false);
  /** Quando a consulta terminar, tudo o que a pessoa preencheu continua na tela. */
  readonly preenchimentoMantido = input(false);

  readonly salvar = output<void>();
  readonly salvarESair = output<void>();
  readonly enviar = output<void>();
  readonly conferirDeNovo = output<void>();

  private readonly conferencia = viewChild(ConferenciaDaGravacaoComponent);
  protected readonly idDoMotivoAtual = computed(() => {
    if (this.motivoDoBloqueio()) return this.idDoMotivo;
    return this.conferencia()?.visivel() ? this.idDaConferencia : null;
  });
  /** O aviso do desfecho fica no alto da página, logo depois do título. */
  protected readonly tituloDaPagina = () => document.querySelector<HTMLElement>('h1');

  protected readonly textoDoEnvio = computed(() => {
    if (this.operacao() === 'enviando') return 'Enviando…';
    if (!this.enviada()) return this.rotuloDoEnvio();
    return this.alterada() ? 'Enviar as alterações' : this.rotuloDoReenvio();
  });

  private readonly botaoDeSalvarAcionado = signal<'rascunho' | 'rascunho-e-sair' | null>(null);
  private readonly limparBotaoAoTerminar = effect(() => {
    if (this.operacao() === null) this.botaoDeSalvarAcionado.set(null);
  });

  protected readonly salvandoORascunho = computed(
    () => this.operacao() === 'salvando' && this.botaoDeSalvarAcionado() === 'rascunho',
  );
  protected readonly salvandoESaindo = computed(
    () => this.operacao() === 'salvando' && this.botaoDeSalvarAcionado() === 'rascunho-e-sair',
  );
  protected readonly avisoDaGravacao = computed(() =>
    this.salvandoORascunho()
      ? 'Salvando o rascunho…'
      : this.salvandoESaindo()
        ? 'Salvando e saindo…'
        : '',
  );

  protected pedirParaSalvar(): void {
    if (!this.bloqueada()) {
      this.botaoDeSalvarAcionado.set('rascunho');
      this.salvar.emit();
    }
  }

  protected pedirParaSalvarESair(): void {
    if (!this.bloqueada()) {
      this.botaoDeSalvarAcionado.set('rascunho-e-sair');
      this.salvarESair.emit();
    }
  }

  protected pedirParaEnviar(): void {
    if (!this.bloqueada()) this.enviar.emit();
  }
}
