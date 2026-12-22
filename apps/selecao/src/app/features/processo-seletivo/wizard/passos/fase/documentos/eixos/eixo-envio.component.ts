import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import {
  ajudaDoEnvio,
  type SituacaoDoEnvio,
} from '../../../../shared/exigencias/envio-em-outra-exigencia';
import { FormularioDoCronograma } from '../../../cronograma/servicos/formulario-do-cronograma.service';
import { FaseEmEdicao } from '../../fase-em-edicao';
import { EnvioDaExigenciaNaFase, type ExigenciasDoEnvio } from '../envio-da-exigencia.service';
import { ExigenciasDaFaseStore } from '../exigencias-da-fase.store';
import { RecusasDasExigencias } from '../recusas-das-exigencias.service';

const CAMPO = 'documento.exigenciaDeEnvioChave';

/**
 * Como a pessoa envia o documento: um arquivo para a própria exigência, ou o arquivo já enviado
 * em outra. A exigência em que outras enviam diz quais são, sem escolha.
 */
@Component({
  selector: 'sel-eixo-envio',
  imports: [RecusaDoCampoComponent],
  templateUrl: './eixo-envio.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EixoEnvioComponent {
  protected readonly cronograma = inject(FormularioDoCronograma);
  private readonly envio = inject(EnvioDaExigenciaNaFase);
  private readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly fase = inject(FaseEmEdicao);
  private readonly recusasDasExigencias = inject(RecusasDasExigencias, { optional: true });
  protected readonly idsDeDescricao = idsDeDescricao;

  readonly documentoId = input.required<string>();

  protected readonly idBase = computed(() => this.fase.idDaFase('doc-envio-' + this.documentoId()));

  protected readonly recusas = computed(() =>
    (
      this.recusasDasExigencias?.doCampo(
        this.documentoId(),
        CAMPO,
        this.fase.faseDoRascunho()?.codigo,
      ) ?? []
    ).map((recusa) => ({ ...recusa, pagina: null })),
  );

  protected readonly visao = computed(() => {
    const atual = this.envio.situacao(this.documentoId());
    if (atual === null || !haOQueMostrar(atual.situacao, this.recusas().length)) return null;
    return visaoDoEnvio(atual.situacao, atual.nomeDe);
  });

  protected escolher(valor: string): void {
    this.exigencias.escreverExigencia(this.documentoId(), {
      exigenciaDeEnvioChave: valor === '' ? null : valor,
    });
    this.recusasDasExigencias?.limparCampo(
      this.documentoId(),
      CAMPO,
      this.fase.faseDoRascunho()?.codigo,
    );
  }
}

function visaoDoEnvio(situacao: SituacaoDoEnvio, nomeDe: ExigenciasDoEnvio['nomeDe']) {
  const { valor, indicada, dependentes } = situacao;
  const nomeDaIndicada = indicada === null ? '' : nomeDe(indicada);
  return {
    valor,
    opcoes: opcoesDoEnvio(situacao, nomeDe, nomeDaIndicada),
    dependentes: valor === '' ? dependentes.map(nomeDe).join(', ') : '',
    ajuda: ajudaDoEnvio(situacao, nomeDaIndicada),
  };
}

/** O valor gravado que deixou de ser oferecido continua na lista, para não sumir sozinho. */
function opcoesDoEnvio(
  { valor, candidatas }: SituacaoDoEnvio,
  nomeDe: ExigenciasDoEnvio['nomeDe'],
  nomeDaIndicada: string,
) {
  const opcoes = candidatas.map((item) => ({ valor: item.referencia ?? '', nome: nomeDe(item) }));
  if (valor === '' || opcoes.some((opcao) => opcao.valor === valor)) return opcoes;
  const nome = nomeDaIndicada || 'uma exigência que não está mais na lista';
  return [...opcoes, { valor, nome }];
}

function haOQueMostrar(situacao: SituacaoDoEnvio, recusas: number): boolean {
  return (
    situacao.valor !== '' ||
    situacao.dependentes.length > 0 ||
    situacao.haOutraDoMesmoTipo ||
    recusas > 0
  );
}
