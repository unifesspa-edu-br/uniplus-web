import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { assinadosDa } from './envio-da-chamada';
import type { PoliticaParaConfirmar } from './previstos-do-edital';

const LISTA_MUDOU =
  'A lista mudou desde a sua confirmação. Confira de novo e confirme antes de publicar.';

/**
 * A política de divulgação do certame que o resultado precisa seguir, com a confirmação de quem
 * publica. A confirmação é um controle do formulário que hospeda o componente. Na chamada, ela vale
 * para a lista, os assinados e a política à vista: se mudam, o componente a desmarca.
 */
@Component({
  selector: 'sel-politica-de-divulgacao',
  imports: [ReactiveFormsModule],
  templateUrl: './politica-de-divulgacao.component.html',
  styleUrl: './politica-de-divulgacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    'aria-labelledby': 'pub-politica-titulo',
    '[attr.aria-describedby]': 'descritoPor()',
  },
})
export class PoliticaDeDivulgacaoComponent {
  readonly politica = input.required<PoliticaParaConfirmar>();
  readonly confirmacao = input.required<FormControl<boolean>>();
  readonly documento = input<DocumentoDoResultadoDto | null>(null);
  readonly daChamada = input(false);
  /** Há pedido em curso ou sem resposta: ele se repete como foi, sem nova confirmação. */
  readonly travada = input(false);
  /** A confirmação foi desmarcada porque mudou o que ela conferia. */
  readonly desfeita = output<void>();
  protected readonly mudou = signal(false);
  protected readonly aviso = computed(() => (this.mudou() ? LISTA_MUDOU : ''));
  protected readonly edital = computed(() =>
    this.daChamada() ? 'O edital que vale para esta chamada' : 'O edital vigente',
  );
  private readonly conferido = computed(() => {
    const documento = this.documento();
    if (!this.daChamada() || !documento) return null;
    return JSON.stringify([documento.id, assinadosDa(documento), this.politica()]);
  });
  private readonly colunas = computed(() => {
    const arquivos = this.documento()?.arquivos ?? [];
    if (arquivos.some((arquivo) => arquivo.colunas === null)) return [];
    return arquivos.flatMap((arquivo) => arquivo.colunas ?? []);
  });
  readonly dadosDaLista = computed(() => [
    ...new Set(
      this.colunas()
        .filter((coluna) => coluna.identificaPessoa)
        .map((c) => c.cabecalho),
    ),
  ]);
  readonly colunasDoResultado = computed(() => [
    ...new Set(
      this.colunas()
        .filter((coluna) => !coluna.identificaPessoa)
        .map((c) => c.cabecalho),
    ),
  ]);
  /** A mensagem de erro da confirmação; `null` quando ela não tem erro a mostrar. */
  readonly erro = input<string | null>(null);
  /** O identificador do texto que descreve a seção enquanto a publicação corre. */
  readonly descritoPor = input<string | null>(null);
  protected readonly idsDeDescricao = idsDeDescricao;

  constructor() {
    this.retirarOAvisoAoConfirmar();
    this.desfazerAoMudarOConferido();
  }

  /** Marcar de novo, ou abrir o formulário em branco, encerra o aviso. */
  private retirarOAvisoAoConfirmar(): void {
    effect((onCleanup) => {
      const marcas = this.confirmacao().valueChanges.subscribe(() => this.mudou.set(false));
      onCleanup(() => marcas.unsubscribe());
    });
  }

  private desfazerAoMudarOConferido(): void {
    let anterior: string | null = null;
    effect(() => {
      const atual = this.conferido();
      if (this.travada()) return;
      const outro = anterior !== null && atual !== anterior;
      anterior = atual;
      if (outro) untracked(() => this.desfazer());
    });
  }

  /** Sem `emitEvent`, a desmarcação não conta como edição e os motivos da recusa ficam. */
  private desfazer(): void {
    const confirmacao = this.confirmacao();
    if (!confirmacao.value) return;
    confirmacao.reset(false, { emitEvent: false });
    this.mudou.set(true);
    this.desfeita.emit();
  }
}
