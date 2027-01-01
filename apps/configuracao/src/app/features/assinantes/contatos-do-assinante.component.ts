import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  untracked,
  viewChild,
} from '@angular/core';
import { AssinanteDto } from '@uniplus/shared-data/configuracao';
import {
  DialogComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarTelefone } from '@uniplus/shared-utils';
import { LeituraDoAssinante } from './leitura-do-assinante';

/** O e-mail e o telefone de um assinante, lidos só quando a pessoa pede. */
@Component({
  selector: 'cfg-contatos-do-assinante',
  standalone: true,
  imports: [
    DialogComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contatos-do-assinante.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class ContatosDoAssinanteComponent {
  private readonly dados = inject(LeituraDoAssinante);
  /** A pessoa cujos contatos foram pedidos; `null` mantém o diálogo fechado. */
  readonly assinante = model<AssinanteDto | null>(null);
  readonly unidadeId = input.required<string | null>();

  protected readonly aberto = computed(() => this.assinante() !== null);
  protected readonly contatos = this.dados.contatos;
  protected readonly carregando = this.dados.carregando;
  protected readonly telefone = computed(() => formatarTelefone(this.contatos()?.telefone ?? ''));
  private readonly conteudo = viewChild<ElementRef<HTMLElement>>('conteudo');
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.aberto() ? this.dados.falha() : null)),
    pendente: this.dados.carregando,
    registro: computed(() => {
      const assinante = this.assinante();
      return assinante ? `${this.unidadeId() ?? ''}|${assinante.id}` : null;
    }),
    recarregar: () => this.dados.reler(),
    destino: () => this.conteudo()?.nativeElement,
  });

  constructor() {
    effect(() => {
      this.unidadeId();
      untracked(() => this.fechar());
    });
  }

  /** Os contatos não ficam na memória depois de fechados. */
  protected fechar(): void {
    if (!this.aberto()) return;
    this.assinante.set(null);
    this.dados.fechar();
  }
}
