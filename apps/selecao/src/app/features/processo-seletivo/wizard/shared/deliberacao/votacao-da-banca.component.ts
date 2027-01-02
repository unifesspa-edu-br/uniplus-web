import { entradaInteiraDaRetificacao } from './entrada-inteira-da-retificacao';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';

import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';
import { RecusasDoCampoComponent } from '../recusas/recusas-do-campo.component';
import { NOME_DO_CAMPO_DA_BANCA } from '../bancas/nome-do-campo-da-banca';
import { estadoDoControle, type EstadoDoControle } from './estado-do-controle';
import type { CampoDaBanca, RecusasDaBancaPorCampo } from './recusas-da-regra';
import {
  alterarRegra,
  controlesAVista,
  quorumSegueOsIntegrantes,
  type CampoDaRegra,
} from './regra-de-deliberacao';

import { opcoesComValorAtual } from './opcoes-da-regra';
import { VocabulariosDaRegra } from './vocabularios-da-regra.service';

@Component({
  selector: 'sel-votacao-da-banca',
  imports: [RecusasDoCampoComponent],
  templateUrl: './votacao-da-banca.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: contents; }',
})
export class VotacaoDaBancaComponent {
  readonly regra = input.required<RegraDeDeliberacaoDaBanca>();
  readonly idBase = input.required<string>();
  readonly desabilitada = input(false);
  /** A conferência feita na tela, por campo. */
  readonly erros = input<Partial<Record<CampoDaBanca, string>>>({});
  /** As recusas do servidor, por campo. */
  readonly recusas = input<RecusasDaBancaPorCampo>({});
  readonly regraChange = output<RegraDeDeliberacaoDaBanca>();

  private readonly entradaQuorum = entradaInteiraDaRetificacao();
  protected readonly vocabularios = inject(VocabulariosDaRegra);
  protected readonly opcoesComValorAtual = opcoesComValorAtual;
  protected readonly nome = NOME_DO_CAMPO_DA_BANCA;
  protected readonly quorumFixo = computed(() => quorumSegueOsIntegrantes(this.regra()));
  protected readonly aVista = computed(() => controlesAVista(this.regra()));

  constructor() {
    effect(() => {
      if (this.quorumFixo()) this.entradaQuorum.limpar(this.id('quorum'));
    });
  }

  protected id(campo: CampoDaBanca): string {
    return `${this.idBase()}-${campo}`;
  }

  protected estado(campo: CampoDaBanca, comDica = false): EstadoDoControle {
    return estadoDoControle(
      this.id(campo),
      (campo === 'quorum' ? this.entradaQuorum.erro() : '') || this.erros()[campo],
      this.recusas()[campo] ?? [],
      comDica,
    );
  }

  protected alterar(campo: CampoDaRegra, valor: string): void {
    if (campo === 'quorum' && !this.entradaQuorum.validar(this.id(campo), valor)) return;
    const regra = alterarRegra(this.regra(), campo, valor);
    const opcao = this.vocabularios.opcao(campo, valor);
    this.regraChange.emit(
      opcao ? { ...regra, rotulos: { ...regra.rotulos, [campo]: opcao } } : regra,
    );
  }
}
