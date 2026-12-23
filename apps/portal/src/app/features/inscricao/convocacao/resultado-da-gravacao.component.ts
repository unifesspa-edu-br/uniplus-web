import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertComponent,
  DadoDirective,
  ListaDeDadosComponent,
} from '@uniplus/shared-ui/components';

import { PendenciasDaInscricaoComponent } from '../formulario/pendencias-da-inscricao.component';
import type { RecusaDoResumo } from '../formulario/preenchimento-dos-formularios';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import { acessoAoReenvio } from './acesso-ao-reenvio';
import { AvisosDoConflitoComponent } from './avisos-do-conflito.component';
import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import type { ConvocacaoCarregada } from './leitura-da-convocacao';
import { rotaDoComprovante } from './rota-do-comprovante';
import { instantePorExtenso } from './situacao-do-envio';

/**
 * O que resultou de salvar, de enviar ou de reler o formulário: o recibo, as recusas ou o que mudou no
 * servidor. Recebe o foco quando há algo novo a ler. Sem resultado, não ocupa espaço na página.
 */
@Component({
  selector: 'ptl-resultado-da-gravacao',
  standalone: true,
  imports: [
    AlertComponent,
    AvisosDoConflitoComponent,
    DadoDirective,
    ListaDeDadosComponent,
    PendenciasDaInscricaoComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-gravacao.component.html',
  styleUrl: './resultado-da-gravacao.component.css',
  host: { '[hidden]': '!temResultado()' },
})
export class ResultadoDaGravacaoComponent {
  private readonly injector = inject(Injector);
  private readonly grupo = viewChild<ElementRef<HTMLElement>>('grupo');
  protected readonly gravacao = inject(GravacaoDaConvocacao);

  readonly carga = input.required<ConvocacaoCarregada>();
  /** As recusas que ainda valem, na ordem da API. */
  readonly recusas = input.required<readonly RecusaDoResumo[]>();
  readonly irAoAviso = output<AvisoDeEdicao>();
  readonly irARecusa = output<RecusaDoResumo>();

  protected readonly temResultado = computed(
    () =>
      this.gravacao.recusa() !== null ||
      this.gravacao.conflito() !== null ||
      this.gravacao.enviado() !== null,
  );
  protected readonly rotulo = computed(() => {
    const conflito = this.gravacao.conflito();
    if (conflito?.operacao === null) return 'Atualização do formulário';
    const operacao = conflito?.operacao ?? this.gravacao.recusa()?.operacao ?? 'enviando';
    return operacao === 'enviando' ? 'Resultado do envio' : 'Resultado do salvamento';
  });
  protected readonly proximoPasso = computed(() => {
    const { aceitaRascunho, situacao } = this.carga();
    if (aceitaRascunho) return 'salvar';
    return situacao.mostraFormulario ? 'enviar' : null;
  });
  protected readonly reenvio = computed(() => {
    const { identificacao, resumo } = this.carga();
    return acessoAoReenvio(identificacao, [resumo]);
  });
  protected readonly porExtenso = instantePorExtenso;
  protected readonly rotaDoComprovante = rotaDoComprovante;

  constructor() {
    effect(() => {
      if (!this.temResultado()) return;
      this.gravacao.recusa();
      this.gravacao.conflito();
      this.gravacao.enviado();
      const focar = (): void => this.grupo()?.nativeElement.focus();
      afterNextRender(focar, { injector: this.injector });
    });
  }
}
