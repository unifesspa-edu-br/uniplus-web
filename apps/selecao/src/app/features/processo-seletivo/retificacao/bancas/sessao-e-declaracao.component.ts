import { entradasInvalidasDoComponente } from '../entradas-invalidas-do-componente';
import { recusasDoDestino } from './destino-do-campo-da-banca';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  FormaDaSessaoDaBanca,
  type DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { DataDigitadaDirective, type DataDigitada } from '../data-digitada.directive';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { instanteEmUtc } from '../../wizard/documento/instante-em-utc';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import {
  dataDeLiberacaoParaEdicao,
  definirDataDeLiberacao,
  definirFormaDaSessao,
} from '../../wizard/documento/edicoes/sessao-e-declaracao.edicao';

type Banca = DocumentoDaConfiguracaoBanca;
type Edicao = (banca: Banca) => Banca;
type Forma = NonNullable<Banca['formaDaSessao']>['forma'];

@Component({
  selector: 'sel-sessao-e-declaracao',
  imports: [ReactiveFormsModule, DataDigitadaDirective, RecusasDoCampoComponent],
  templateUrl: './sessao-e-declaracao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessaoEDeclaracaoComponent {
  readonly banca = input.required<Banca>();
  readonly identificadorBase = input.required<string>();
  readonly desabilitada = input(false);
  readonly recusas = input<readonly RecusaOrdenada[]>([]);
  readonly alterada = output<Edicao>();
  private readonly edicao = inject(RetificacaoEmEdicao, { optional: true });
  private readonly entradas = entradasInvalidasDoComponente(this.edicao?.entradasInvalidas);
  protected readonly formas = FormaDaSessaoDaBanca;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly erroData = signal('');
  protected readonly data = new FormControl<DataDigitada>(
    { texto: '', incompleta: false },
    { nonNullable: true },
  );

  constructor() {
    effect(() => {
      const texto = dataDeLiberacaoParaEdicao(this.banca());
      if (!this.erroData()) this.data.setValue({ texto, incompleta: false }, { emitEvent: false });
      if (this.desabilitada()) this.data.disable({ emitEvent: false });
      else this.data.enable({ emitEvent: false });
    });
    this.data.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => {
      this.atualizarData(valor);
    });
  }

  private atualizarData(valor: DataDigitada): void {
    if (this.desabilitada()) return;
    const invalida = valor.incompleta || (!!valor.texto && !instanteEmUtc(valor.texto));
    const mensagem = invalida ? 'Complete a data e a hora.' : '';
    const id = `${this.identificadorBase()}-liberacao`;
    this.erroData.set(mensagem);
    if (mensagem) this.entradas.marcar(id, mensagem);
    else this.entradas.limpar(id);
    if (!invalida) this.editar((banca) => definirDataDeLiberacao(banca, valor.texto));
  }

  protected editar(edicao: Edicao): void {
    if (!this.desabilitada()) this.alterada.emit(edicao);
  }

  protected escolher(forma?: Forma): void {
    this.editar((banca) => definirFormaDaSessao(banca, forma ? { forma } : undefined));
  }

  protected dado(campo: 'local' | 'enderecoInstitucional', valor: string): void {
    this.editar((banca) => {
      const sessao = banca.formaDaSessao;
      return sessao ? definirFormaDaSessao(banca, { ...sessao, [campo]: valor }) : banca;
    });
  }

  protected retirar(): void {
    this.data.setValue({ texto: '', incompleta: false });
    this.editar((banca) => definirDataDeLiberacao(banca, ''));
  }

  protected recusasDoCampo(campo: 'forma' | 'liberacao'): readonly RecusaOrdenada[] {
    return recusasDoDestino(this.recusas(), campo);
  }
}
