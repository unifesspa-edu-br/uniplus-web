import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ehPedidoNaoEnviado,
  paginaDoProblema,
  textoDoServidorPodeSerExibido,
  tituloDaFalhaParaExibir,
} from '@uniplus/shared-core/http';
import { LinkDetalhesDoErroComponent } from '@uniplus/shared-ui/components';
import type { FalhaDaPublicacao } from '../retificacao/falha-local-da-retificacao';
import { CausasNoDocumentoComponent } from './causas-no-documento.component';

@Component({
  selector: 'sel-falha-da-api',
  standalone: true,
  imports: [CausasNoDocumentoComponent, LinkDetalhesDoErroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (podeExibirTextoDoServidor()) {
      <p class="quebra-palavra-longa">{{ problema().title }}</p>
      @if (problema().detail; as detalhe) {
        <p class="quebra-palavra-longa">{{ detalhe }}</p>
      }
      @if (codigo(); as codigo) {
        <p class="quebra-palavra-longa">Código: {{ codigo }}</p>
      }
      @if (paginaDoProblema(problema()); as pagina) {
        <ui-link-detalhes-do-erro [pagina]="pagina" />
      }
      <sel-causas-no-documento
        [causas]="problema().errors ?? []"
        [problema]="problema()"
        [nomeDoCampo]="nomeDoCampo()"
      />
    } @else {
      <p class="quebra-palavra-longa">{{ tituloDaFalhaParaExibir(problema()) }}</p>
    }
    @if (podeExibirConteudoProjetado()) {
      <!-- O conteúdo projetado complementa a recusa escrita pelo Uni+ ou o pedido que não saiu. -->
      <ng-content />
    }
  `,
})
export class FalhaDaApiComponent {
  readonly problema = input.required<FalhaDaPublicacao>();
  readonly nomeDoCampo = input<(campo: string) => string | null | undefined>(() => null);
  protected readonly podeExibirTextoDoServidor = computed(() => {
    const falha = this.problema();
    return 'origem' in falha || textoDoServidorPodeSerExibido(falha);
  });
  protected readonly podeExibirConteudoProjetado = computed(
    () => this.podeExibirTextoDoServidor() || ehPedidoNaoEnviado(this.problema()),
  );
  protected readonly tituloDaFalhaParaExibir = (falha: FalhaDaPublicacao) =>
    'origem' in falha ? falha.title : tituloDaFalhaParaExibir(falha);
  protected readonly codigo = computed(() => {
    const falha = this.problema();
    return 'code' in falha ? falha.code : null;
  });
  protected readonly paginaDoProblema = paginaDoProblema;
}
