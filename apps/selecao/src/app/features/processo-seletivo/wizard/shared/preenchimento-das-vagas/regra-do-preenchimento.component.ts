import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import {
  EscolhaComExplicacaoComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';
import type { RegraEscolhida } from '../../documento/regra-escolhida';
import { nomeDaRegra } from '../nome-da-regra';
import { RegraExplicadaComponent } from '../regra-explicada/regra-explicada.component';
import { explicarRegra } from '../regra-explicada/regra-em-linguagem-clara';

let proximoId = 0;

@Component({
  selector: 'sel-regra-do-preenchimento',
  standalone: true,
  imports: [EscolhaComExplicacaoComponent, RecusaDoCampoComponent, RegraExplicadaComponent],
  templateUrl: './regra-do-preenchimento.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegraDoPreenchimentoComponent {
  readonly legenda = input.required<string>();
  readonly instrucao = input<string | null>(null);
  readonly opcoes = input<readonly RegraCatalogoDto[]>([]);
  readonly escolhida = input<RegraEscolhida | null>(null);
  /** Mantém a escolha com opções, nenhuma marcada, mesmo quando o catálogo tem uma só. */
  readonly pedeEscolhaComOpcaoUnica = input(false);
  readonly prefixoDoId = input(`regra-preenchimento-${++proximoId}`);
  readonly textoSemOpcoes = input(
    'Nenhuma regra do catálogo serve a este conjunto de modalidades.',
  );
  readonly recusas = input<readonly RecusaDoCampo[]>([]);
  readonly somenteLeitura = input(false);
  readonly mostraOpcaoUnica = input(true);
  readonly desabilitado = input(false);
  readonly escolher = output<RegraEscolhida | null>();
  protected readonly selecionada = computed(() =>
    this.opcoes().find(
      (r) => r.codigo === this.escolhida()?.codigo && r.versao === this.escolhida()?.versao,
    ),
  );
  protected readonly substituivel = computed(
    () => !this.mostraOpcaoUnica() && !!this.escolhida() && !this.selecionada(),
  );
  protected readonly exibida = computed(() =>
    this.mostraOpcaoUnica() && !this.pedeEscolhaComOpcaoUnica() && this.opcoes().length === 1
      ? this.opcoes()[0]
      : this.selecionada(),
  );
  protected readonly explicada = computed(() => explicarRegra(this.exibida()));
  protected readonly valor = computed(() => {
    const indice = this.opcoes().indexOf(this.selecionada() as RegraCatalogoDto);
    return indice >= 0 ? String(indice) : '';
  });
  protected readonly alternativas = computed(() =>
    this.opcoes().map((r, i) => ({
      codigo: String(i),
      rotulo: `${nomeDaRegra(r)} · versão ${r.versao}`,
      descricao: r.baseLegal,
    })),
  );

  protected readonly nome = nomeDaRegra;

  protected trocar(valor: string): void {
    const regra = this.opcoes()[Number(valor)];
    if (regra) this.escolher.emit({ codigo: regra.codigo, versao: regra.versao });
  }
}
