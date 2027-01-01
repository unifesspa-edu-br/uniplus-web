import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type ComprovanteDaConvocacaoDto,
  ConvocacoesApi,
  type IdentificacaoDoFormularioDaConvocacao,
} from '@uniplus/shared-data/selecao';
import {
  ComprovanteDaConvocacaoComponent,
  type FonteDoComprovante,
  LeituraDoComprovanteComponent,
} from '@uniplus/shared-inscricao/comprovante';

import { RECUSAS_DO_CANDIDATO } from '../comprovante/recusas-do-comprovante';
import { rotaDoComprovante } from './rota-do-comprovante';

/** O comprovante de um envio de formulário da convocação, para quem o enviou guardar ou imprimir. */
@Component({
  selector: 'ptl-comprovante-da-convocacao-page',
  standalone: true,
  imports: [ComprovanteDaConvocacaoComponent, LeituraDoComprovanteComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <insc-leitura-do-comprovante
      #leitura
      titulo="Comprovante do formulário da convocação"
      descricao="Guarde este comprovante. Ele registra o que você enviou neste formulário."
      textoDoQueVale="O envio que vale é o último."
      [fonte]="fonte()"
      [numero]="numero()"
      [registro]="registro()"
      [recusas]="recusas"
      [rotaDoEnvio]="rotaDoEnvio()"
    >
      <a inscAcaoDoDocumento class="btn btn--tertiary" routerLink="/inscricao">
        Voltar às minhas inscrições
      </a>
      @if (leitura.lido(); as comprovante) {
        <insc-comprovante-da-convocacao [comprovante]="comprovante" [rotaDoEnvio]="rotaDoEnvio()" />
      }
    </insc-leitura-do-comprovante>
  `,
})
export class ComprovanteDaConvocacaoPage {
  private readonly api = inject(ConvocacoesApi);

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();
  /** O código do formulário na convocação. */
  readonly codigo = input.required<string>();
  /** A ordem do envio, a contar de 1. */
  readonly numero = input.required<string>();

  private readonly formulario = computed<IdentificacaoDoFormularioDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
    formularioCodigo: this.codigo(),
  }));

  protected readonly registro = computed(
    () => `${this.processoId()}|${this.convocacaoId()}|${this.codigo()}|${this.numero()}`,
  );
  protected readonly recusas = RECUSAS_DO_CANDIDATO;
  protected readonly fonte = computed<FonteDoComprovante<ComprovanteDaConvocacaoDto>>(() => {
    const formulario = this.formulario();
    return (numero) => this.api.obterComprovante(formulario, numero);
  });
  protected readonly rotaDoEnvio = computed(() => {
    const formulario = this.formulario();
    return (numero: number): readonly unknown[] => rotaDoComprovante(formulario, numero);
  });
}
