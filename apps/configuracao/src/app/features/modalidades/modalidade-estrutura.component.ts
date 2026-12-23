import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { dadoComOperadores, type ModalidadeDto } from '@uniplus/shared-data/configuracao';
import { dadosParaLeitura, resumoDaRegra } from '@uniplus/shared-inscricao/formulario';
import {
  AlertComponent,
  DadoDirective,
  ListaDeDadosComponent,
} from '@uniplus/shared-ui/components';
import { condicoesDaResposta } from '../../shared/contrato';
import { RecusaDaLeituraComponent, type RecusaDaLeitura } from '../../shared/recusa-da-leitura';

@Component({
  selector: 'cfg-modalidade-estrutura',
  standalone: true,
  imports: [DadoDirective, ListaDeDadosComponent, RecusaDaLeituraComponent, AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modalidade-estrutura.component.html',
  host: { class: 'cfg-page' },
})
export class ModalidadeEstruturaComponent {
  readonly modalidade = input.required<ModalidadeDto>();
  readonly opcoes = input<readonly ModalidadeDto[]>([]);
  readonly dados = input<readonly ReturnType<typeof dadoComOperadores>[] | null>(null);
  readonly recusaDosDados = input<RecusaDaLeitura | null>(null);

  protected readonly quemConcorre = computed(() => {
    const dados = this.dados();
    return resumoDaRegra(
      condicoesDaResposta(this.modalidade().regraDeAplicabilidade),
      dados === null ? null : dadosParaLeitura(dados),
    );
  });

  protected nomeDaModalidade(codigo: string | null | undefined): string | null {
    if (!codigo) return null;
    return this.opcoes().find((opcao) => opcao.codigo === codigo)?.nome ?? codigo;
  }
}
