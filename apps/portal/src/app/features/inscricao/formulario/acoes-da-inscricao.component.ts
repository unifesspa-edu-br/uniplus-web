import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { ANCORA_DE_ENVIO } from './destino-da-ancora';
import type { Operacao } from './gravacao-da-inscricao.tipo';

/** Os botões de gravação preservam o foco durante a operação. */
@Component({
  selector: 'ptl-acoes-da-inscricao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-da-inscricao.component.html',
  styleUrl: './acoes-da-inscricao.component.css',
})
export class AcoesDaInscricaoComponent {
  protected readonly ancoraDeEnvio = ANCORA_DE_ENVIO;
  readonly noUltimoPasso = input.required<boolean>();
  readonly enviada = input(false);
  /** Uma gravação ou releitura em andamento, ou a página que precisa ser recarregada. */
  readonly bloqueada = input(false);
  readonly operacao = input<Operacao | null>(null);

  readonly salvar = output<void>();
  readonly salvarESair = output<void>();
  readonly enviar = output<void>();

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
