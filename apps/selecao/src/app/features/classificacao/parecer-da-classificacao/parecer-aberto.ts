import { Injectable, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import type {
  MotivoDoParecerDto,
  PedidoDoParecerDaClassificacao,
} from '@uniplus/shared-data/selecao';
import { MotivosDoDialogo, type MotivoDoDialogo } from '../../parecer-da-banca/motivos-do-dialogo';
import type { AlvoDoParecer } from './alvo-do-parecer';

export const TAMANHO_MAXIMO_DO_TEXTO = 500;
export const TAMANHO_MAXIMO_DO_ITEM = 20;

export interface AberturaDoParecer {
  readonly alvo: AlvoDoParecer;
  readonly calculoId: string;
  /** Os motivos que o edital aceita no resultado avaliado. */
  readonly motivos: readonly MotivoDoParecerDto[];
}

function motivosDoSentido(abertura: AberturaDoParecer | null): readonly MotivoDoDialogo[] {
  return (abertura?.motivos ?? [])
    .filter((motivo) => motivo.sentido.codigo === abertura?.alvo.sentido)
    .map((motivo) => ({ id: motivo.motivoId, descricao: motivo.descricao }))
    .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'));
}

/**
 * O parecer que está sendo dado: o cálculo e o sentido fixados na abertura e o que a pessoa digita.
 * O texto fica só em memória.
 */
@Injectable()
export class ParecerAberto extends MotivosDoDialogo {
  private readonly abertura = signal<AberturaDoParecer | null>(null);
  readonly sentido = computed(() => this.abertura()?.alvo.sentido ?? 'FAVORAVEL');
  readonly causas = computed(() => this.abertura()?.alvo.causas ?? []);
  readonly cursos = computed(() => this.abertura()?.alvo.cursos ?? []);
  readonly disponiveis = computed(() => motivosDoSentido(this.abertura()));
  readonly carregando = signal(false).asReadonly();
  readonly erro = signal<string | null>(null).asReadonly();
  readonly itens = new FormControl<readonly string[]>([], { nonNullable: true });
  readonly texto = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(TAMANHO_MAXIMO_DO_TEXTO)],
  });
  private readonly situacaoDosItens = toSignal(this.itens.statusChanges);
  private readonly situacaoDoTexto = toSignal(this.texto.statusChanges);
  readonly camposInvalidos = computed(() => {
    this.situacaoDosItens();
    this.situacaoDoTexto();
    return this.sentido() === 'DESFAVORAVEL' && (this.itens.invalid || this.texto.invalid);
  });

  abrir(abertura: AberturaDoParecer): void {
    this.abertura.set(abertura);
    this.apagarDigitado();
  }

  descartar(): void {
    this.abertura.set(null);
    this.apagarDigitado();
  }

  apagarDigitado(): void {
    this.itens.reset();
    this.texto.reset();
  }

  pedido(motivoId: string, inscricaoIds: string[]): PedidoDoParecerDaClassificacao {
    const calculoId = this.abertura()?.calculoId ?? '';
    return { calculoId, motivoId, inscricaoIds, ...this.complemento() };
  }

  private complemento(): Partial<PedidoDoParecerDaClassificacao> {
    if (this.sentido() === 'FAVORAVEL') return {};
    const itens = this.itens.value;
    const texto = this.texto.value.trim();
    return {
      ...(itens.length > 0 ? { itensDescumpridos: itens } : {}),
      ...(texto ? { textoComplementar: texto } : {}),
    };
  }

  /** Os motivos chegam com a situação do resultado: não há leitura própria deles. */
  carregar(): void {
    return;
  }

  recarregar(): void {
    return;
  }
}
