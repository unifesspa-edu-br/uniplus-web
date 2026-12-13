import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { definirIdentificadorLegivel } from '../wizard/documento/edicoes/identificacao.edicao';
import {
  normalizarIdentificadorLegivel,
  problemaDoIdentificadorLegivel,
} from '../wizard/shared/identificador-legivel';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Component({
  selector: 'sel-identificador-da-retificacao',
  imports: [ReactiveFormsModule, RecusaDoCampoComponent],
  templateUrl: './identificador-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdentificadorDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  private readonly recusasAtuais = linkedSignal(() => this.recusas());
  private readonly edicao = inject(RetificacaoEmEdicao);
  protected readonly controle = new FormControl('', { nonNullable: true });
  protected readonly publicado = computed(
    () => this.edicao.base()?.documento.identificacao?.identificadorLegivel?.trim() || '',
  );
  protected readonly recusasDoCampo = computed(() =>
    this.recusasAtuais().filter((item) => item.campo === '/identificacao/identificadorLegivel'),
  );
  protected readonly erro = computed(() => {
    const valor = this.edicao.documento()?.identificacao?.identificadorLegivel ?? '';
    const problema = valor.trim() ? problemaDoIdentificadorLegivel(valor) : null;
    return problema?.includes('Guid')
      ? 'Escolha um identificador diferente do identificador interno.'
      : problema;
  });
  constructor() {
    this.controle.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => this.alterar(valor));
    effect(() => this.sincronizar());
    inject(DestroyRef).onDestroy(() =>
      this.edicao.entradasInvalidas.limpar('retificacao-identificador'),
    );
  }
  private sincronizar(): void {
    const valor = this.edicao.documento()?.identificacao?.identificadorLegivel ?? '';
    if (this.controle.value !== valor) this.controle.setValue(valor, { emitEvent: false });
    const erro = this.publicado() ? null : this.erro();
    if (erro) this.edicao.entradasInvalidas.marcar('retificacao-identificador', erro);
    else this.edicao.entradasInvalidas.limpar('retificacao-identificador');
  }
  private alterar(valor: string): void {
    if (this.publicado()) return;
    this.recusasAtuais.set([]);
    this.edicao.aplicar((documento) =>
      definirIdentificadorLegivel(documento, normalizarIdentificadorLegivel(valor)),
    );
  }
}
