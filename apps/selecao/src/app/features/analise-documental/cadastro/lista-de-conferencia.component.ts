import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import type { ItemDeConferenciaDto, RespostaDaConferencia } from '@uniplus/shared-data/selecao';

import {
  ROTULO_DA_RESPOSTA,
  comMarcacao,
  type MarcacaoFeita,
  type RespostasDaConferencia,
} from './conferencia';

/** Acima disto a contagem e o salto se repetem no fim, para não ser preciso voltar ao começo. */
const ITENS_SEM_ATALHO_NO_FIM = 10;

let semente = 0;

/**
 * A lista de conferência da banca. Informa cada mudança por `marcou` e não grava nada: quem a usa
 * decide o que fazer. Uma lista é de um cadastro só: ao trocar de cadastro, quem a usa a recria.
 */
@Component({
  selector: 'sel-lista-de-conferencia',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-conferencia.component.html',
})
export class ListaDeConferenciaComponent {
  readonly itens = input.required<readonly ItemDeConferenciaDto[]>();
  /** A resposta que quem usa a lista guarda de cada item. */
  readonly respostas = input<RespostasDaConferencia>({});
  /** O problema de cada item, pela chave. */
  readonly erros = input<Readonly<Record<string, string>>>({});
  readonly desativada = input(false);
  readonly marcou = output<MarcacaoFeita>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private ultimoVisitado = -1;
  protected readonly semAtalhoNoFim = ITENS_SEM_ATALHO_NO_FIM;
  protected readonly id = `sel-conferencia-${++semente}-`;
  protected readonly opcoes = Object.entries(ROTULO_DA_RESPOSTA).map(([valor, rotulo]) => ({
    valor: valor as RespostaDaConferencia,
    rotulo,
  }));
  private readonly marcadas = linkedSignal<RespostasDaConferencia>(() => this.respostas());
  protected readonly linhas = computed(() =>
    this.itens().map((item, indice) => this.linha(item, indice)),
  );
  private readonly semResposta = computed(() =>
    this.linhas().flatMap((linha) => (linha.resposta ? [] : [linha.indice])),
  );
  protected readonly podeSaltar = computed(
    () => this.semResposta().length > 0 && !this.desativada(),
  );
  protected readonly contagem = computed(() => {
    const total = this.itens().length;
    const faltam = this.semResposta().length;
    if (faltam > 0) return `Falta responder ${faltam} de ${total} itens.`;
    return total === 1 ? 'O item tem resposta.' : `Os ${total} itens têm resposta.`;
  });

  protected responder(chave: string, resposta: RespostaDaConferencia | null): void {
    this.marcadas.update((atuais) => comMarcacao(atuais, { chave, resposta }));
    this.marcou.emit({ chave, resposta });
  }

  /** O botão some com a marcação: o foco vai para a primeira opção do item. */
  protected limpar(chave: string, grupo: HTMLFieldSetElement): void {
    this.responder(chave, null);
    grupo.querySelector('input')?.focus();
  }

  protected visitar(indice: number): void {
    this.ultimoVisitado = indice;
  }

  /** O próximo item sem resposta depois do último visitado; no fim, volta ao primeiro. */
  protected irAoProximo(): void {
    const pendentes = this.semResposta();
    const proximo = pendentes.find((indice) => indice > this.ultimoVisitado) ?? pendentes[0];
    const grupo = this.host.nativeElement.querySelectorAll('fieldset')[proximo];
    grupo?.querySelector('input')?.focus();
  }

  private linha(item: ItemDeConferenciaDto, indice: number) {
    const erro = this.erros()[item.chave] ?? '';
    const resposta = this.marcadas()[item.chave];
    const descritores = erro ? `${this.id}${indice}-erro` : null;
    return { item, indice, resposta, erro, descritores };
  }
}
