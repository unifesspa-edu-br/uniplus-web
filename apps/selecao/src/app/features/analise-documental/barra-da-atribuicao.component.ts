import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { AtribuicaoDeCadastros, type PedidoDaAtribuicao } from './atribuicao-de-cadastros';
import { AtribuirCadastrosDialogComponent } from './atribuir-cadastros-dialog.component';
import { MarcacaoDeCadastros } from './marcacao-de-cadastros';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

let semente = 0;

/** «Marcar todos», quantos estão marcados e a entrada para atribuir, só para quem conduz a banca. */
@Component({
  selector: 'sel-barra-da-atribuicao',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, AtribuirCadastrosDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-da-atribuicao.component.html',
})
export class BarraDaAtribuicaoComponent {
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly podeConduzir = input.required<boolean>();
  readonly temLinhas = input.required<boolean>();
  readonly carregando = input.required<boolean>();
  readonly listaAtualizada = input.required<boolean>();
  readonly atribuido = output<PedidoDaAtribuicao>();
  readonly recusado = output<void>();

  protected readonly marcacao = inject(MarcacaoDeCadastros);
  protected readonly atribuicao = inject(AtribuicaoDeCadastros);
  protected readonly trabalho = inject(TRABALHO_DA_BANCA);
  protected readonly aberto = signal(false);
  private readonly numero = ++semente;
  protected readonly idDaContagem = `sel-marcados-${this.numero}`;
  protected readonly idDaEspera = `sel-espera-da-marcacao-${this.numero}`;

  protected readonly contagem = computed(() => {
    const quantidade = this.marcacao.quantidade();
    if (quantidade === 0) {
      return 'Nenhum cadastro marcado. Marque ao menos um para atribuir ou redistribuir.';
    }
    return quantidade === 1 ? '1 cadastro marcado.' : `${quantidade} cadastros marcados.`;
  });
  protected readonly idDoMotivo = computed(() => {
    if (this.atribuicao.envio.semConfirmacao()) return null;
    if (this.carregando()) return this.idDaEspera;
    return this.marcacao.quantidade() === 0 ? this.idDaContagem : null;
  });

  constructor() {
    effect(() => {
      this.local();
      untracked(() => this.aberto.set(false));
    });
  }

  protected abrir(): void {
    if (this.idDoMotivo() === null) this.aberto.set(true);
  }
}
