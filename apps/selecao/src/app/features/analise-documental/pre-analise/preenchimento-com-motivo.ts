import { computed, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import type { MotivoDaPreAnaliseDto } from '@uniplus/shared-data/selecao';
import { map } from 'rxjs';

import type { SituacaoDaGravacao } from '../cadastro/mudancas-por-gravar';
import { mesmoMotivoETexto } from '../cadastro/mesmo-motivo-e-texto';

/** O que o pedido de reenvio e o parecer preliminar têm em comum: um motivo e um texto opcional. */
export interface MotivoETexto {
  readonly motivoId: string;
  readonly texto?: string | null;
}

const VAZIO = { motivoId: '', texto: '' };

/** O motivo já gravado, se o edital ainda o traz; sem ele, o único que houver. */
function motivoInicial(
  motivos: readonly MotivoDaPreAnaliseDto[],
  gravado: string | undefined,
): string {
  const oferecido = motivos.find((motivo) => motivo.motivoId === gravado);
  const unico = motivos.length === 1 ? motivos[0] : undefined;
  return (oferecido ?? unico)?.motivoId ?? '';
}

/** O que a pessoa está escrevendo, até constar gravado. Cria-se em contexto de injeção. */
export class PreenchimentoComMotivo {
  private readonly visivel = signal(false);
  private readonly inicial = signal(VAZIO);
  private readonly gravadoAoAbrir = signal<MotivoETexto | undefined>(undefined);
  private readonly entregue = signal<MotivoETexto | null>(null);
  readonly campos: FormGroup<{ motivoId: FormControl<string>; texto: FormControl<string> }>;
  private readonly escrito;
  readonly aberto = this.visivel.asReadonly();
  /** O que foi passado à gravação, enquanto a pessoa não muda o que escreveu. */
  readonly confirmado = this.entregue.asReadonly();
  readonly caracteres = computed(() => this.escrito().texto.length);
  /** Há algo que só existe na tela. O motivo que já vem escolhido não conta. */
  readonly temMudanca = computed(() => {
    const { motivoId, texto } = this.escrito();
    const inicial = this.inicial();
    const mudou = motivoId !== inicial.motivoId || texto.trim() !== inicial.texto;
    return this.visivel() && this.entregue() === null && mudou;
  });
  readonly textoNaoRegistrado = computed(() => {
    const texto = this.escrito().texto.trim();
    return this.temMudanca() && texto !== this.inicial().texto ? texto : '';
  });

  constructor(limiteDoTexto: number, motivoObrigatorio = true) {
    this.campos = new FormGroup({
      motivoId: new FormControl('', {
        nonNullable: true,
        validators: motivoObrigatorio ? [Validators.required] : [],
      }),
      texto: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(limiteDoTexto)],
      }),
    });
    const mudancas = this.campos.valueChanges.pipe(map(() => this.campos.getRawValue()));
    this.escrito = toSignal(mudancas, { initialValue: VAZIO });
    mudancas.pipe(takeUntilDestroyed()).subscribe(() => this.entregue.set(null));
  }

  /** Parte do que está em tela, e guarda o que está gravado, que pode ser outra coisa. */
  abrir(
    motivos: readonly MotivoDaPreAnaliseDto[],
    atual?: MotivoETexto,
    gravado?: MotivoETexto,
  ): void {
    this.gravadoAoAbrir.set(gravado);
    this.comecarCom({
      motivoId: motivoInicial(motivos, atual?.motivoId),
      texto: atual?.texto ?? '',
    });
    this.visivel.set(true);
  }

  fechar(): void {
    this.visivel.set(false);
    this.comecarCom(VAZIO);
  }

  /** O que foi preenchido, a partir daqui acompanhado até ser gravado; nulo se falta algo. */
  confirmar(): MotivoETexto | null {
    if (this.campos.invalid) return null;
    const { motivoId, texto } = this.campos.getRawValue();
    const preenchido = { motivoId, ...(texto.trim() ? { texto: texto.trim() } : {}) };
    this.entregue.set(preenchido);
    return preenchido;
  }

  /** Se outra coisa foi gravada desde que a pessoa começou a escrever. */
  gravadoMudou(gravado: MotivoETexto | undefined): boolean {
    const aoAbrir = this.gravadoAoAbrir();
    const mesmo = mesmoMotivoETexto(
      aoAbrir?.motivoId,
      aoAbrir?.texto,
      gravado?.motivoId,
      gravado?.texto,
    );
    return this.visivel() && this.entregue() === null && !mesmo;
  }

  /** Se o que está escrito na tela é aquilo. */
  corresponde({ motivoId, texto }: MotivoETexto): boolean {
    const escrito = this.escrito();
    return mesmoMotivoETexto(escrito.motivoId, escrito.texto.trim(), motivoId, texto);
  }

  constaGravado(
    gravado: MotivoETexto | undefined,
    situacao: SituacaoDaGravacao | undefined,
  ): boolean {
    return !!this.confirmado() && !!gravado && !situacao && this.corresponde(gravado);
  }

  private comecarCom(inicial: typeof VAZIO): void {
    this.inicial.set(inicial);
    this.campos.reset(inicial);
  }
}
