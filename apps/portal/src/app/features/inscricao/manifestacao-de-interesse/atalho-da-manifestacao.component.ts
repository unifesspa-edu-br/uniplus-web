import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA } from '@uniplus/shared-core/http';
import { AlertComponent, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { lerManifestacao } from './leitura-da-manifestacao';

/**
 * O link para a manifestação de interesse, na inscrição enviada da lista. Sem previsão no
 * processo, nada aparece.
 */
@Component({
  selector: 'ptl-atalho-da-manifestacao',
  standalone: true,
  imports: [AlertComponent, FalhaDeLeituraComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (recusaDaLeitura(); as motivo) {
      <ui-alert variant="danger" heading="Consulta da manifestação de interesse recusada">{{
        motivo
      }}</ui-alert>
    }
    <ui-falha-de-leitura
      titulo="Não foi possível consultar a manifestação de interesse"
      [leitura]="leitura"
    />
    @if (prevista()) {
      <a
        #link
        class="btn btn--secondary btn--sm"
        [routerLink]="['/inscricao', processoId(), 'manifestacao-de-interesse']"
      >
        Manifestação de interesse<span class="sr-only"> em {{ nomeDoProcesso() }}</span>
      </a>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    ui-falha-de-leitura:empty {
      display: none;
    }

    .btn {
      align-self: flex-start;
      max-width: 100%;
      text-align: center;
      white-space: normal;
    }
  `,
})
export class AtalhoDaManifestacaoComponent {
  private readonly link = viewChild<ElementRef<HTMLAnchorElement>>('link');

  readonly processoId = input.required<string>();
  readonly nomeDoProcesso = input.required<string>();

  private readonly lida = lerManifestacao(
    this.processoId,
    () => this.link()?.nativeElement,
    (contexto) => contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true),
  );
  private readonly consulta = this.lida.consulta;
  protected readonly prevista = computed(() => {
    const dados = this.consulta.data();
    return dados !== null && dados.situacaoSemChamada?.codigo !== 'NAO_PREVISTA';
  });
  protected readonly recusaDaLeitura = this.lida.recusa;
  protected readonly leitura = this.lida.leitura;
}
