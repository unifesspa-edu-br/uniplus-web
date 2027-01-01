import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import type { CodigoDaAba } from './aba-do-processo';
import { AbasDoProcessoComponent, idDaAba, idDoPainel } from './abas-do-processo.component';

const TITULO_GENERICO = 'Acompanhamento';

const SITUACOES_RECUSADAS: ReadonlySet<SituacaoApresentada['estado']> = new Set([
  'nao-encontrado',
  'acesso-negado',
]);

/** Processo como a apresentação o conhece: só identificador e nome. */
export interface ProcessoDoAcompanhamento {
  readonly id: string;
  readonly nome: string;
}

/** O que a apresentação mostra; só `lido` carrega o processo, os demais nunca herdam um nome. */
export type SituacaoApresentada =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'falha'; readonly mensagem: string }
  | { readonly estado: 'nao-encontrado' }
  | { readonly estado: 'acesso-negado' }
  | { readonly estado: 'lido'; readonly processo: ProcessoDoAcompanhamento };

/**
 * Apresentação da página de um processo seletivo: cabeçalho, retorno ao painel e as abas
 * Acompanhamento, Inscrições, Homologação, Bancas, Notas e Relatórios.
 *
 * Não lê a URL, não consulta HTTP nem decide permissões. Recebe a situação, o destino do painel (o
 * retorno é um link, que abre também em nova aba) e a aba aberta (`[(aba)]`, que começa em
 * Acompanhamento), e comunica `tentarNovamente`. Pontos de integração,
 * exibidos só com o processo carregado: `[acoesDoProcesso]` (ações do cabeçalho) e um por aba, no
 * lugar da mensagem provisória: `[conteudoDoAcompanhamento]`, `[conteudoDasInscricoes]`,
 * `[conteudoDaHomologacao]`, `[conteudoDasBancas]`, `[conteudoDasNotas]` e `[conteudoDosRelatorios]`. As mensagens são
 * provisórias: não afirmam que o processo não tem esses dados.
 *
 * O conteúdo projetado existe mesmo com a aba escondida: quem integrar uma consulta própria decide
 * quando fazê-la.
 */
@Component({
  selector: 'sel-acompanhamento-do-processo',
  standalone: true,
  imports: [
    AbasDoProcessoComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './acompanhamento-do-processo.component.css',
  template: `
    <ui-page-header [heading]="titulo()">
      <div uiPageActions class="acompanhamento__acoes">
        <a class="btn btn--tertiary" [routerLink]="destinoDoPainel()">Voltar ao painel</a>
        @if (situacao().estado === 'lido') {
          <ng-content select="[acoesDoProcesso]" />
        }
      </div>
    </ui-page-header>

    <ui-falha-de-leitura
      titulo="Não foi possível carregar o processo seletivo"
      [leitura]="leitura"
    />

    @switch (situacao().estado) {
      @case ('lendo') {
        <p class="acompanhamento__espera" role="status" aria-busy="true">
          <ui-spinner spinnerSize="sm" />
          Carregando processo seletivo…
        </p>
      }
      @case ('nao-encontrado') {
        <ui-empty-state heading="Processo seletivo não encontrado" />
      }
      @case ('acesso-negado') {
        <ui-empty-state
          variant="error"
          heading="Acesso negado"
          description="Você não tem permissão para acompanhar este processo seletivo."
        />
      }
      @case ('lido') {
        <sel-abas-do-processo [(selecionada)]="aba" />

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('acompanhamento')"
          [attr.aria-labelledby]="idDaAba('acompanhamento')"
          [hidden]="aba() !== 'acompanhamento'"
        >
          <ng-content select="[conteudoDoAcompanhamento]">
            <p class="acompanhamento__vazio">
              Não há informações de acompanhamento disponíveis no momento.
            </p>
          </ng-content>
        </div>

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('inscricoes')"
          [attr.aria-labelledby]="idDaAba('inscricoes')"
          [hidden]="aba() !== 'inscricoes'"
        >
          <ng-content select="[conteudoDasInscricoes]">
            <p class="acompanhamento__vazio">
              Não há informações de Inscrições disponíveis no momento
            </p>
          </ng-content>
        </div>

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('homologacao')"
          [attr.aria-labelledby]="idDaAba('homologacao')"
          [hidden]="aba() !== 'homologacao'"
        >
          <ng-content select="[conteudoDaHomologacao]">
            <p class="acompanhamento__vazio">
              Não há informações de Homologação disponíveis no momento
            </p>
          </ng-content>
        </div>

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('bancas')"
          [attr.aria-labelledby]="idDaAba('bancas')"
          [hidden]="aba() !== 'bancas'"
        >
          <ng-content select="[conteudoDasBancas]">
            <p class="acompanhamento__vazio">Não há informações de Bancas disponíveis no momento</p>
          </ng-content>
        </div>

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('notas')"
          [attr.aria-labelledby]="idDaAba('notas')"
          [hidden]="aba() !== 'notas'"
        >
          <ng-content select="[conteudoDasNotas]">
            <p class="acompanhamento__vazio">Não há informações de Notas disponíveis no momento</p>
          </ng-content>
        </div>

        <div
          role="tabpanel"
          class="acompanhamento__painel"
          tabindex="0"
          [id]="idDoPainel('relatorios')"
          [attr.aria-labelledby]="idDaAba('relatorios')"
          [hidden]="aba() !== 'relatorios'"
        >
          <ng-content select="[conteudoDosRelatorios]">
            <p class="acompanhamento__vazio">
              Não há informações de Relatórios disponíveis no momento
            </p>
          </ng-content>
        </div>
      }
    }
  `,
})
export class AcompanhamentoDoProcessoComponent {
  readonly situacao = input.required<SituacaoApresentada>();

  readonly destinoDoPainel = input.required<string>();
  readonly registro = input<string | null>(null);

  readonly tentarNovamente = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly idDaAba = idDaAba;
  protected readonly idDoPainel = idDoPainel;

  /** A aba aberta; quem usa a apresentação decide onde guardá-la. */
  readonly aba = model<CodigoDaAba>('acompanhamento');

  /** O nome só aparece depois do sucesso: nunca completa o cabeçalho com o processo anterior. */
  private readonly nome = computed(() => {
    const situacao = this.situacao();
    return situacao.estado === 'lido' ? situacao.processo.nome : null;
  });

  protected readonly titulo = computed(() => this.nome() ?? TITULO_GENERICO);

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.situacao().estado === 'lendo'),
    recarregar: () => this.tentarNovamente.emit(),
    registro: this.registro,
    destino: () => this.host.nativeElement.querySelector('h1'),
    recusada: computed(() => SITUACOES_RECUSADAS.has(this.situacao().estado)),
  });
}
