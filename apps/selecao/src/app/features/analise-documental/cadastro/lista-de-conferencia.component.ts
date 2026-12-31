import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';
import { ehTextoDeFaltaDeResposta } from '@uniplus/shared-core/http';
import type { ItemDeConferenciaDto, RespostaDaConferencia } from '@uniplus/shared-data/selecao';

import {
  ROTULO_DA_RESPOSTA,
  escolhasPorGravar,
  textoDaGravacao,
  type EscolhasPorGravar,
  type GravacaoDasRespostas,
  type MarcacaoFeita,
  type RespostasDaConferencia,
} from './conferencia';

/** Acima disto a contagem e o salto se repetem no fim, para não ser preciso voltar ao começo. */
const ITENS_SEM_ATALHO_NO_FIM = 10;

let semente = 0;

/**
 * A lista de conferência da banca. Informa cada mudança por `marcou` e não grava nada: quem a usa
 * decide o que fazer. Sem `gravacao`, não fala em gravação. Uma lista é de um cadastro só: ao
 * trocar de cadastro, quem a usa a recria.
 */
@Component({
  selector: 'sel-lista-de-conferencia',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-conferencia.component.html',
})
export class ListaDeConferenciaComponent {
  readonly itens = input.required<readonly ItemDeConferenciaDto[]>();
  /** O que está gravado; sem gravação item a item, o que quem usa a lista guarda. */
  readonly respostas = input<RespostasDaConferencia>({});
  readonly gravacao = input<GravacaoDasRespostas | null>(null);
  /** As escolhas ainda não gravadas, para a lista recriada não mostrar só o gravado. */
  readonly porGravar = input<EscolhasPorGravar>({});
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
  /** Sem gravação item a item, quem usa a lista é quem guarda: ela segue a entrada. */
  private readonly escolhidas = linkedSignal<
    { gravadas: RespostasDaConferencia; gravacao: GravacaoDasRespostas | null },
    EscolhasPorGravar
  >({
    source: () => ({ gravadas: this.respostas(), gravacao: this.gravacao() }),
    computation: ({ gravadas, gravacao }, anterior) => {
      if (!gravacao) return {};
      const escolhas = anterior?.value ?? untracked(this.porGravar);
      return escolhasPorGravar(gravadas, gravacao, escolhas);
    },
  });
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
  protected readonly gravadas = computed(() => {
    if (!this.gravacao()) return '';
    const gravadas = this.linhas().filter((linha) => linha.textoDaGravacao === 'Gravada.');
    return `Gravadas: ${gravadas.length} de ${this.itens().length}.`;
  });
  /** Texto fixo, para o leitor de tela anunciar a falha uma vez e não a cada item. */
  protected readonly falha = computed(() => {
    const motivos = Object.values(this.gravacao() ?? {}).flatMap((s) =>
      s?.situacao === 'falha' ? [s.motivo] : [],
    );
    if (motivos.length === 0) return '';
    const semResposta = motivos.filter(ehTextoDeFaltaDeResposta).length;
    if (semResposta === motivos.length)
      return 'Há marcações sem resposta do servidor. Veja cada item.';
    if (semResposta === 0)
      return 'Há marcações que não foram gravadas. Veja o motivo em cada item.';
    return 'Há marcações recusadas ou sem resposta do servidor. Veja o motivo em cada item.';
  });

  protected responder(chave: string, resposta: RespostaDaConferencia | null): void {
    this.escolhidas.update((atuais) => ({ ...atuais, [chave]: resposta }));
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
    const gravada = this.respostas()[item.chave];
    const escolhas = this.escolhidas();
    const resposta = item.chave in escolhas ? (escolhas[item.chave] ?? undefined) : gravada;
    const estado = this.gravacao()?.[item.chave];
    const textos = {
      aviso: item.anteriorAoReenvio && resposta ? 'Marcado antes do reenvio. Confira.' : '',
      textoDaGravacao: this.gravacao() ? textoDaGravacao(estado, gravada, resposta) : '',
      erro: this.erros()[item.chave] ?? '',
    };
    return { item, indice, resposta, ...textos, descritores: this.descritores(indice, textos) };
  }

  private descritores(
    indice: number,
    textos: { aviso: string; textoDaGravacao: string; erro: string },
  ): string | null {
    const ids = [
      textos.aviso ? `${this.id}${indice}-aviso` : '',
      textos.textoDaGravacao ? `${this.id}${indice}-gravacao` : '',
      textos.erro ? `${this.id}${indice}-erro` : '',
    ].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : null;
  }
}
