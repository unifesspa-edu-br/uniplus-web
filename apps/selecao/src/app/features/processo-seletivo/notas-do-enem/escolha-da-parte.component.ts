import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  RecusaDoCampoComponent,
  SpinnerComponent,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { mensagemDaFalha } from '../leitura';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { fraseDoUltimoEnvio, rotuloDaParte } from './rotulos-do-envio';

/**
 * A parte do último envio da edição a que o retorno responde. A tela diz qual é o último envio e,
 * com mais de uma parte, a pessoa escolhe a parte, sem pré-seleção, para não registrar o retorno
 * numa parte por engano. Com uma parte só não há o que escolher: ela vale e o campo não aparece.
 * Sem envio na edição, nada é mostrado: quem usa explica o que falta.
 */
@Component({
  selector: 'sel-escolha-da-parte',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    RecusaDoCampoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escolha-da-parte.component.html',
  styleUrl: './compartilhado.css',
  host: { class: 'notas__parte', '[class.notas__sem-campo]': 'semNadaAMostrar()' },
})
export class EscolhaDaParteComponent {
  readonly idDoCampo = input.required<string>();
  /** O número da parte escolhida; vazio sem escolha. */
  readonly controle = input.required<FormControl<string>>();
  /** Aviso de que falta escolher a parte. */
  readonly erro = input<string | null>(null);
  /** As recusas que a API fez ao envio ou à parte, junto do campo. */
  readonly recusas = input<readonly RecusaDoCampo[]>([]);

  protected readonly notas = inject(NotasDoEnemDoProcesso);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly campo = viewChild<ElementRef<HTMLSelectElement>>('campo');

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.notas.enviosDoRetorno())),
    pendente: this.notas.relendoEnviosDoRetorno,
    recarregar: () => void this.notas.recarregarEnviosDoRetorno(),
    destino: () => this.host.nativeElement.querySelector('select'),
  });

  protected readonly fraseDoUltimoEnvio = fraseDoUltimoEnvio;
  protected readonly rotuloDaParte = rotuloDaParte;

  /** Os ids que descrevem o campo: o envio em tela, o aviso de falta e as recusas da API. */
  protected readonly descricaoDoCampo = computed(() => {
    const id = this.idDoCampo();
    return idsDeDescricao(
      `${id}-envio`,
      this.erro() !== null ? `${id}-erro` : null,
      this.recusas().length > 0 ? `${id}-recusa` : null,
    );
  });

  /** Envios lidos e nenhum gerado: quem usa explica o que falta, e este bloco não ocupa a linha. */
  protected readonly semNadaAMostrar = computed(
    () =>
      this.notas.enviosDoRetorno().estado === 'lido' && this.notas.envioAtualDoRetorno() === null,
  );

  private readonly idDoEnvioEmTela = computed(() => this.notas.envioAtualDoRetorno()?.id ?? null);

  constructor() {
    // Outro envio em tela não guarda a escolha: a pessoa ainda não viu as partes dele.
    effect(() => {
      this.idDoEnvioEmTela();
      untracked(() => this.controle().setValue('', { emitEvent: false }));
    });
  }

  focar(): void {
    this.campo()?.nativeElement.focus();
  }
}
