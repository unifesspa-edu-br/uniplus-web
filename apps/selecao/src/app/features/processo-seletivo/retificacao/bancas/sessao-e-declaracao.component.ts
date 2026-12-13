import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { DataDigitadaDirective, type DataDigitada } from '../data-digitada.directive';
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
  protected readonly data = new FormControl<DataDigitada>(
    { texto: '', incompleta: false },
    { nonNullable: true },
  );

  constructor() {
    effect(() => {
      const texto = dataDeLiberacaoParaEdicao(this.banca());
      this.data.setValue({ texto, incompleta: false }, { emitEvent: false });
      if (this.desabilitada()) this.data.disable({ emitEvent: false });
      else this.data.enable({ emitEvent: false });
    });
    this.data.valueChanges.pipe(takeUntilDestroyed()).subscribe((valor) => {
      if (!valor.incompleta) this.editar((banca) => definirDataDeLiberacao(banca, valor.texto));
    });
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
    this.editar((banca) => definirDataDeLiberacao(banca, ''));
  }

  protected recusasDoCampo(campo: 'forma' | 'liberacao'): readonly RecusaOrdenada[] {
    const codigo =
      campo === 'forma'
        ? 'banca.forma_da_sessao_incoerente'
        : 'banca.liberacao_da_declaracao_incoerente';
    return this.recusas().filter((recusa) => recusa.codigo === codigo);
  }
}
