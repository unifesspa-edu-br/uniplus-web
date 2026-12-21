import { NOME_DO_CAMPO_DA_FASE } from '../nome-do-campo-da-fase';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { CAMPO_DA_REFERENCIA_TEMPORAL } from '../campo-da-fase';
import { FaseEmEdicao } from '../fase-em-edicao';
import {
  DATA_DO_PROCESSO,
  FORMAS_DA_REFERENCIA_DA_FASE,
  leituraDaReferenciaDaFase,
  referenciaComData,
  referenciaComFase,
  referenciaNaForma,
  rotuloDaForma,
  type ReferenciaTemporalDaFase,
} from '../referencia-temporal-da-fase';

/**
 * A data de referência dos dados da fase: os dados calculados a partir de uma data, como a idade,
 * que ficam conhecidos nesta fase usam a data que ela declara; sem declarar, usam a do processo.
 * Quem decide se a data basta é a API, e a recusa dela aparece junto do campo.
 */
@Component({
  selector: 'sel-referencia-temporal-da-fase',
  imports: [RecusasDoCampoComponent, ValorEmConsultaComponent],
  templateUrl: './referencia-temporal-da-fase.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class ReferenciaTemporalDaFaseComponent {
  protected readonly nome = NOME_DO_CAMPO_DA_FASE;
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cronograma = inject(FormularioDoCronograma);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  private readonly espelho = this.faseEmEdicao.espelho;

  protected readonly emConsulta = this.store.emConsulta;
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly id = this.faseEmEdicao.idDaFase;

  protected readonly referencia = computed<ReferenciaTemporalDaFase | null>(() => {
    this.espelho.versao();
    return this.espelho.formulario()?.controls.referenciaTemporalDosDados.value ?? null;
  });

  protected readonly forma = computed(() => this.referencia()?.tipo ?? DATA_DO_PROCESSO);
  protected readonly comFase = computed(() => referenciaComFase(this.forma()));
  protected readonly comData = computed(() => referenciaComData(this.forma()));

  /** As formas do seletor, com a lida que a tela não conhece, para não a trocar sem querer. */
  protected readonly formas = computed(() => {
    const lida = this.forma();
    const conhecida = FORMAS_DA_REFERENCIA_DA_FASE.some((forma) => forma.valor === lida);
    return conhecida
      ? FORMAS_DA_REFERENCIA_DA_FASE
      : [...FORMAS_DA_REFERENCIA_DA_FASE, { valor: lida, rotulo: rotuloDaForma(lida) }];
  });

  /** As fases do cronograma que a data pode citar. */
  protected readonly fases = this.faseEmEdicao.fasesNoSeletor;

  /** A forma pede a fase e ela ainda não foi escolhida. */
  protected readonly semFase = computed(() => (this.referencia()?.tipoFaseId ?? null) === null);

  /** A fase citada que saiu do cronograma: segue no seletor para não se perder ao gravar. */
  protected readonly faseForaDoCronograma = computed(() => {
    const citada = this.referencia()?.tipoFaseId ?? null;
    if (citada === null) return null;
    return this.fases().some((fase) => fase.tipoFaseId === citada) ? null : citada;
  });

  protected readonly leitura = computed(() =>
    leituraDaReferenciaDaFase(
      this.referencia(),
      (tipoFaseId) => this.fases().find((fase) => fase.tipoFaseId === tipoFaseId)?.nome ?? null,
    ),
  );

  protected readonly recusas = computed(() =>
    this.faseEmEdicao.recusasDoCampo(CAMPO_DA_REFERENCIA_TEMPORAL),
  );

  protected readonly invalido = computed(
    () => this.faseEmEdicao.erroDoCampo(CAMPO_DA_REFERENCIA_TEMPORAL) !== null,
  );

  /** O motivo da indisponibilidade, a ajuda e a recusa descrevem cada campo nessa ordem. */
  protected readonly descritoPor = computed(() =>
    idsDeDescricao(
      this.cronograma.idDoMotivo(),
      this.id('referencia-ajuda'),
      this.recusas().length > 0 ? this.id('referencia-recusa') : null,
    ),
  );

  protected escolherForma(tipo: string): void {
    this.escrever(referenciaNaForma(this.referencia(), tipo));
  }

  protected escolherFase(tipoFaseId: string): void {
    const atual = this.referencia();
    if (atual !== null)
      this.escrever({ ...atual, tipoFaseId: tipoFaseId === '' ? null : tipoFaseId });
  }

  protected escreverData(data: string): void {
    const atual = this.referencia();
    if (atual !== null) this.escrever({ ...atual, data: data === '' ? null : data });
  }

  private escrever(referencia: ReferenciaTemporalDaFase | null): void {
    this.espelho.formulario()?.controls.referenciaTemporalDosDados.setValue(referencia);
  }
}
