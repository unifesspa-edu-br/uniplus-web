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
} from '@angular/core';
import type { ItemDeRespostaDto } from '@uniplus/shared-data/selecao';
import {
  RespostaExibidaComponent,
  valorExibido,
  type ValorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import {
  AlertComponent,
  DadoDirective,
  ListaDeDadosComponent,
  ValorApresentadoComponent,
  type UiValorEmConsulta,
} from '@uniplus/shared-ui/components';

import {
  DADO_NAO_DISPONIVEL,
  chaveDoCampo,
  type RevelacaoDoCampo,
} from './detalhe-da-inscricao.service';
import { AVISO_DE_REVELACAO_PENDENTE } from './textos-da-revelacao';

let semente = 0;

/** O pedido de revelar um campo: o dado e, quando o item está em grupo, a ocorrência. */
export interface PedidoDeRevelacao {
  readonly dadoCodigo: string;
  readonly ocorrenciaId: string | null;
}

/** Uma resposta pronta para a lista: o endereço sai em linhas, a situação em etiqueta; o resto, pelo valor em consulta. */
interface RespostaExibida {
  readonly idDoAviso: string;
  readonly chave: string;
  readonly dadoCodigo: string;
  readonly rotulo: string;
  readonly descricao: string;
  readonly podeRevelar: boolean;
  readonly exibido: ValorExibido;
  /** A forma mascarada, a única que vai para o papel. */
  readonly mascarado: UiValorEmConsulta;
  readonly revelacao: RevelacaoDoCampo | null;
  readonly aviso: string;
}

function avisoDa(revelacao: RevelacaoDoCampo | null, rotulo: string): string {
  if (revelacao?.estado === 'pendente') return AVISO_DE_REVELACAO_PENDENTE;
  if (revelacao?.estado === 'revelado') return `${rotulo} revelado`;
  if (revelacao?.estado === 'indisponivel') return DADO_NAO_DISPONIVEL;
  return revelacao?.estado === 'falha' ? revelacao.mensagem : '';
}

function dadosDaResposta(
  item: ItemDeRespostaDto,
  ocorrenciaId: string | null,
  revelacao: RevelacaoDoCampo | null,
): Omit<RespostaExibida, 'exibido' | 'mascarado' | 'idDoAviso'> {
  return {
    chave: chaveDoCampo(item.dadoCodigo, ocorrenciaId),
    dadoCodigo: item.dadoCodigo,
    rotulo: item.rotulo,
    descricao: item.descricao,
    podeRevelar: item.podeRevelar,
    revelacao,
    aviso: avisoDa(revelacao, item.rotulo),
  };
}

function respostaExibida(
  item: ItemDeRespostaDto,
  ocorrenciaId: string | null,
  revelacao: RevelacaoDoCampo | null,
): Omit<RespostaExibida, 'idDoAviso'> {
  const exibir = (valor: unknown): ValorExibido =>
    valorExibido(item.tipo.codigo, valor, item.componente.codigo);
  const original = exibir(item.valor);
  const mascarado = 'valor' in original ? original.valor : null;
  const valor = revelacao?.estado === 'revelado' ? revelacao.valor : item.valor;
  return { ...dadosDaResposta(item, ocorrenciaId, revelacao), mascarado, exibido: exibir(valor) };
}

/**
 * As respostas de uma inscrição como lista de dados: o rótulo, o valor segundo o componente e o
 * `tipo`, e a descrição do campo como dica, em texto visível, que o teclado, o leitor de tela e o
 * toque alcançam do mesmo jeito. Mostra só os itens que recebe. A ação "Revelar" aparece no item
 * que a API marca com `podeRevelar`, e só nele; o valor revelado substitui o mascarado naquele
 * campo e vive no estado da página do detalhe.
 */
@Component({
  selector: 'sel-respostas-da-inscricao',
  standalone: true,
  imports: [
    AlertComponent,
    DadoDirective,
    ListaDeDadosComponent,
    RespostaExibidaComponent,
    ValorApresentadoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-lista-de-dados [colunas]="2">
      @for (resposta of respostas(); track resposta.chave) {
        <ng-template uiDado [rotulo]="resposta.rotulo">
          <span
            class="resposta__valor"
            [attr.data-chave]="resposta.chave"
            [attr.tabindex]="resposta.podeRevelar ? -1 : null"
          >
            <span [class.u-no-print]="resposta.revelacao?.estado === 'revelado'">
              <insc-resposta-exibida [exibido]="resposta.exibido" />
            </span>
            @if (resposta.revelacao?.estado === 'revelado') {
              <span class="u-print-only" aria-hidden="true">
                <ui-valor-apresentado [valor]="resposta.mascarado" />
              </span>
            }
          </span>
          @if (resposta.podeRevelar) {
            @switch (resposta.revelacao?.estado) {
              @case ('revelado') {
                <button
                  type="button"
                  class="btn btn--tertiary btn--sm resposta__revelar u-no-print"
                  [attr.aria-label]="'Ocultar ' + resposta.rotulo"
                  (click)="ocultarCampo(resposta)"
                >
                  Ocultar
                </button>
              }
              @case ('indisponivel') {}
              @default {
                <button
                  type="button"
                  class="btn btn--secondary btn--sm resposta__revelar u-no-print"
                  [attr.data-revelar]="resposta.chave"
                  [attr.aria-label]="'Revelar ' + resposta.rotulo"
                  [attr.aria-disabled]="resposta.revelacao?.estado === 'pendente' ? 'true' : null"
                  [attr.aria-describedby]="
                    resposta.revelacao?.estado === 'pendente' ? resposta.idDoAviso : null
                  "
                  (click)="revelarCampo(resposta)"
                >
                  Revelar
                </button>
              }
            }
            <div
              class="resposta__aviso"
              [id]="resposta.idDoAviso"
              [class.sr-only]="resposta.revelacao?.estado === 'revelado'"
              [attr.data-aviso]="resposta.chave"
              tabindex="-1"
              aria-live="polite"
            >
              @if (resposta.revelacao?.estado === 'indisponivel') {
                <ui-alert variant="info" [dynamic]="false">{{ resposta.aviso }}</ui-alert>
              } @else if (resposta.revelacao?.estado === 'falha') {
                <ui-alert variant="danger" [dynamic]="false">{{ resposta.aviso }}</ui-alert>
              } @else {
                {{ resposta.aviso }}
              }
            </div>
          }
          @if (resposta.descricao) {
            <small class="resposta__dica">{{ resposta.descricao }}</small>
          }
        </ng-template>
      }
    </ui-lista-de-dados>
  `,
  styles: `
    .resposta__revelar {
      margin-inline-start: var(--space-2);
    }
    .resposta__aviso {
      display: block;
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    .resposta__dica {
      display: block;
      margin-top: var(--space-1);
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
  `,
})
export class RespostasDaInscricaoComponent {
  private readonly idDaInstancia = ++semente;
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private estados: ReadonlyMap<string, RevelacaoDoCampo['estado']> | null = null;

  readonly itens = input.required<readonly ItemDeRespostaDto[]>();
  /** A ocorrência do grupo a que os itens pertencem; ausente fora de grupo. */
  readonly ocorrenciaId = input<string | null>(null);
  /** Onde a revelação de cada campo está, por dado e ocorrência. */
  readonly revelacoes = input<ReadonlyMap<string, RevelacaoDoCampo>>(new Map());
  readonly revelar = output<PedidoDeRevelacao>();
  readonly ocultar = output<PedidoDeRevelacao>();

  protected readonly respostas = computed(() => {
    const ocorrencia = this.ocorrenciaId();
    const revelacoes = this.revelacoes();
    return this.itens().map((item, indice) => ({
      ...respostaExibida(
        item,
        ocorrencia,
        revelacoes.get(chaveDoCampo(item.dadoCodigo, ocorrencia)) ?? null,
      ),
      idDoAviso: `aviso-da-revelacao-${this.idDaInstancia}-${indice}`,
    }));
  });

  constructor() {
    effect(() => {
      const agora = new Map(
        this.respostas().flatMap((r) =>
          r.revelacao ? [[r.chave, r.revelacao.estado] as const] : [],
        ),
      );
      const antes = this.estados;
      this.estados = agora;
      this.levarOFocoAoResultado(antes, agora);
    });
  }

  private levarOFocoAoResultado(
    antes: ReadonlyMap<string, string> | null,
    agora: ReadonlyMap<string, string>,
  ): void {
    for (const [chave, estado] of agora) {
      const terminou = estado === 'revelado' || estado === 'indisponivel';
      if (antes?.get(chave) === 'pendente' && terminou && this.focoEstaNoBotao(chave)) {
        const atributo = estado === 'revelado' ? 'data-chave' : 'data-aviso';
        afterNextRender(() => this.focar(atributo, chave), { injector: this.injector });
        return;
      }
    }
  }

  /** Só quem ainda está no botão "Revelar" do campo, quando a resposta chega, tem o foco levado adiante. */
  private focoEstaNoBotao(chave: string): boolean {
    const botoes = this.raiz.nativeElement.querySelectorAll<HTMLElement>('[data-revelar]');
    const botao = Array.from(botoes).find((b) => b.dataset['revelar'] === chave);
    return botao !== undefined && botao === document.activeElement;
  }

  /** O botão sai da tela; o foco segue para o valor revelado, o aviso ou o botão que volta, em vez de cair no corpo da página. */
  private focar(atributo: 'data-chave' | 'data-aviso' | 'data-revelar', chave: string): void {
    const alvos = this.raiz.nativeElement.querySelectorAll<HTMLElement>(`[${atributo}]`);
    Array.from(alvos)
      .find((alvo) => alvo.getAttribute(atributo) === chave)
      ?.focus();
  }

  protected revelarCampo(resposta: RespostaExibida): void {
    if (resposta.revelacao?.estado === 'pendente') return;
    this.revelar.emit({ dadoCodigo: resposta.dadoCodigo, ocorrenciaId: this.ocorrenciaId() });
  }

  protected ocultarCampo(resposta: RespostaExibida): void {
    this.ocultar.emit({ dadoCodigo: resposta.dadoCodigo, ocorrenciaId: this.ocorrenciaId() });
    afterNextRender(() => this.focar('data-revelar', resposta.chave), { injector: this.injector });
  }
}
