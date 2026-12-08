import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TextoFormatadoComponent } from '@uniplus/shared-ui/texto-formatado';
import { formatarDataBr } from '@uniplus/shared-utils';
import { of, startWith, switchMap } from 'rxjs';
import { CodigoDeVerificacaoComponent } from '../codigo-de-verificacao/codigo-de-verificacao';

let proximoSufixo = 0;

@Component({
  selector: 'ui-versao-do-texto',
  standalone: true,
  imports: [ReactiveFormsModule, TextoFormatadoComponent, CodigoDeVerificacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './versao-do-texto.component.html',
  styleUrl: './versao-do-texto.component.css',
})
export class VersaoDoTextoComponent {
  protected readonly publicadaEm = (instante: string) => formatarDataBr(instante, 'datetime');
  readonly versao = input.required<{
    numero: number;
    publicadaEm?: string | null;
    ato: string;
    resumo: string;
    texto: string;
  }>();
  readonly aceite = input<FormControl<boolean> | null>(null);
  readonly tentou = input(false);
  readonly nivelDoPrimeiroTitulo = input(3);
  protected readonly textoApresentado = computed(() =>
    this.versao().texto.replace(/nº[ \t]+(?=\d)/g, 'nº\u00a0'),
  );
  protected readonly idDoErro = `ui-termo-erro-${proximoSufixo++}`;
  private readonly marcado = toSignal(
    toObservable(this.aceite).pipe(
      switchMap((controle) =>
        controle === null ? of(true) : controle.valueChanges.pipe(startWith(controle.value)),
      ),
    ),
    { initialValue: true },
  );
  protected readonly semAceite = computed(() => this.tentou() && !this.marcado());

  protected trazerAreaDoTextoAVista(evento: FocusEvent): void {
    const area = evento.target as HTMLElement;
    if (area.scrollHeight <= area.clientHeight || !area.matches(':focus-visible')) return;
    // O Firefox pode deixar a área focada parcialmente escondida no diálogo.
    area.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}
