import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { rotuloGravado } from '../cadastro/conferencia';
import {
  EscritosPorCopiarComponent,
  type EscritoPorCopiar,
} from '../../comum-das-bancas/escritos-por-copiar.component';
import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { motivoPorExtenso } from './escrito-no-rascunho.component';
import { ParecerPreliminarEmPreparo } from './parecer-preliminar-em-preparo';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';

/** O que a pessoa fez e a tela já não consegue gravar, para ela copiar. */
@Component({
  selector: 'sel-textos-nao-gravados',
  standalone: true,
  imports: [EscritosPorCopiarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sel-escritos-por-copiar [escritos]="escritos()" />`,
})
export class TextosNaoGravadosComponent {
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly preparo = inject(PedidoDeReenvioEmPreparo);
  private readonly parecer = inject(ParecerPreliminarEmPreparo).preenchimento;
  protected readonly escritos = computed<readonly EscritoPorCopiar[]>(() => [
    ...(this.gravacao.gravacaoEncerrada() ? this.digitados() : []),
    ...this.pedidos(),
    ...this.pareceres(),
    ...this.marcacoes(),
  ]);

  /** O que só estava na janela do pedido e no formulário do parecer. */
  private digitados(): readonly EscritoPorCopiar[] {
    const pedido = this.preparo.preenchimento.textoNaoRegistrado();
    const parecer = this.parecer.textoNaoRegistrado();
    const ponto = this.preparo.ponto()?.titulo ?? '';
    return [
      ...(pedido ? [{ titulo: `Pedido de reenvio: ${ponto}`, linhas: [pedido] }] : []),
      ...(parecer ? [{ titulo: 'Parecer preliminar', linhas: [parecer] }] : []),
    ];
  }

  private pedidos(): readonly EscritoPorCopiar[] {
    const { pontos } = this.gravacao.rotulos();
    const escritos = Object.entries(this.gravacao.semGravar(this.gravacao.pedidos));
    return escritos.flatMap(([chave, pedido]) => {
      const titulo = `Pedido de reenvio: ${pontos[chave] ?? ''}`;
      return pedido ? [this.comMotivo(titulo, pedido.motivoId ?? '', pedido.explicacao)] : [];
    });
  }

  private pareceres(): readonly EscritoPorCopiar[] {
    const escritos = Object.values(this.gravacao.semGravar(this.gravacao.parecer));
    return escritos.flatMap((parecer) =>
      parecer ? [this.comMotivo('Parecer preliminar', parecer.motivoId, parecer.texto)] : [],
    );
  }

  private marcacoes(): readonly EscritoPorCopiar[] {
    const { itensDaLista } = this.gravacao.rotulos();
    const escritas = Object.entries(this.gravacao.semGravar(this.gravacao.marcacoes));
    const linhas = escritas.map(
      ([chave, resposta]) => `${itensDaLista[chave] ?? ''}: ${rotuloGravado(resposta)}`,
    );
    return linhas.length > 0 ? [{ titulo: 'Lista de conferência', linhas }] : [];
  }

  private comMotivo(titulo: string, motivoId: string, texto?: string | null): EscritoPorCopiar {
    const motivo = motivoPorExtenso(this.gravacao.rotulos().motivos, motivoId);
    return { titulo, linhas: texto ? [motivo, texto] : [motivo] };
  }
}
