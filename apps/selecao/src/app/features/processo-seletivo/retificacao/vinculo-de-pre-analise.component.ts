import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import {
  etapasDeConferenciaCandidatas,
  definirEtapaDePreAnalise,
} from '../wizard/documento/edicoes/conferencia.edicao';
import { naFase } from '../wizard/documento/edicoes/fases-do-cronograma.edicao';
import { naEtapa } from '../wizard/documento/edicoes/na-etapa';
import { faseEmConsulta } from './consulta-da-fase';
import type { DatasDaParte } from './datas-da-retificacao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Component({
  selector: 'sel-vinculo-de-pre-analise',
  imports: [RecusaDoCampoComponent],
  templateUrl: './vinculo-de-pre-analise.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VinculoDePreAnaliseComponent {
  readonly parte = input.required<DatasDaParte>();
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  protected readonly atual = computed(() => {
    const parte = this.parte();
    const documento = this.edicao.documento();
    return parte.parte === 'fase'
      ? documento?.cronograma?.fases?.[parte.posicao]
      : documento?.etapas?.[parte.posicao];
  });
  protected readonly etapas = computed(() => {
    const documento = this.edicao.documento();
    return documento ? etapasDeConferenciaCandidatas(documento) : [];
  });
  protected readonly consulta = computed(() => {
    const parte = this.parte();
    const fase =
      parte.parte === 'fase'
        ? parte.chave
        : this.edicao.documento()?.etapas?.[parte.posicao]?.faseChave;
    return faseEmConsulta(this.andamento, fase ?? '', this.edicao.base()?.documento);
  });
  protected readonly identificador = computed(
    () => `pre-analise-${this.parte().parte}-${this.parte().posicao}`,
  );
  protected readonly recusasDoVinculo = computed(() => {
    const parte = this.parte();
    const prefixo = parte.parte === 'fase' ? '/cronograma/fases' : '/etapas';
    const campo = `${prefixo}/${parte.posicao}/etapaDePreAnaliseChave`;
    return this.recusas().filter(
      (recusa) => recusa.campo === campo || recusa.campo.startsWith(campo + '/'),
    );
  });

  protected alterar(valor: string): void {
    if (this.consulta()) return;
    const parte = this.parte();
    this.edicao.aplicar((documento) =>
      parte.parte === 'fase'
        ? naFase(documento, parte.chave, (fase) =>
            definirEtapaDePreAnalise(fase, valor || undefined),
          )
        : naEtapa(documento, parte.chave, (etapa) =>
            definirEtapaDePreAnalise(etapa, valor || undefined),
          ),
    );
  }
}
