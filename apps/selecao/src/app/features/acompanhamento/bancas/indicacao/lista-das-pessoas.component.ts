import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ConvocacaoDaAnaliseDto } from '@uniplus/shared-data/selecao';

import { DeficienciasInformadasComponent } from '../../../lista-de-convocados/deficiencias-informadas.component';
import { NomeDaInscricaoComponent } from '../../../lista-de-convocados/nome-da-inscricao.component';
import { identificacaoDaPessoa } from './identificacao-da-pessoa';
import { podeSerIndicada } from './regras-da-indicacao';
import { MAXIMO_POR_ENVIO, type SelecaoDePessoas } from './selecao-de-pessoas';

/**
 * As pessoas da página numa tabela, que em tela estreita vira um cartão por pessoa. A caixa de
 * seleção só aparece em quem espera a indicação, ou já está marcado.
 */
@Component({
  selector: 'sel-lista-das-pessoas',
  standalone: true,
  imports: [DeficienciasInformadasComponent, NomeDaInscricaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-das-pessoas.component.html',
  styleUrl: './indicacao.css',
})
export class ListaDasPessoasComponent {
  readonly pessoas = input.required<readonly ConvocacaoDaAnaliseDto[]>();
  readonly selecao = input.required<SelecaoDePessoas>();

  protected readonly identificacao = identificacaoDaPessoa;
  protected readonly textoDoLimite = `Cada indicação leva até ${MAXIMO_POR_ENVIO} pessoas.`;
  protected readonly indicaveis = computed(() => this.pessoas().filter(podeSerIndicada));
  protected readonly comCaixa = computed(() =>
    this.pessoas().some((pessoa) => this.temCaixa(pessoa)),
  );
  protected readonly comDeficiencias = computed(() =>
    this.pessoas().some((pessoa) => !!pessoa.deficiencias),
  );
  protected readonly haDeOutraChamada = computed(() =>
    this.indicaveis().some((pessoa) => this.selecao().deOutraChamada(pessoa)),
  );
  /** "Selecionar todas" diz o que alcança quando não é a página inteira. */
  protected readonly rotuloDeTodas = computed(() => {
    const alvo = this.selecao().chamadaDaPagina();
    if (this.indicaveis().some(({ chamada }) => chamada.id !== alvo?.id)) {
      return `Selecionar todas da chamada ${alvo?.numero} nesta página`;
    }
    return this.indicaveis().length === this.pessoas().length
      ? 'Selecionar todas desta página'
      : 'Selecionar todas desta página que podem ser indicadas';
  });

  protected readonly motivoDeTodas = computed(() => {
    if (this.haDeOutraChamada()) return 'indicacao-uma-chamada';
    return this.selecao().cheia() ? 'indicacao-limite' : null;
  });

  /** Quem está marcado sempre se desmarca, mesmo que a releitura mude a situação. */
  protected temCaixa(pessoa: ConvocacaoDaAnaliseDto): boolean {
    return podeSerIndicada(pessoa) || this.selecao().marcada(pessoa.convocacaoId);
  }

  /** O texto na tela que diz por que a caixa está indisponível. */
  protected motivo(pessoa: ConvocacaoDaAnaliseDto): string | null {
    if (this.selecao().disponivel(pessoa)) return null;
    return this.selecao().deOutraChamada(pessoa) ? 'indicacao-uma-chamada' : 'indicacao-limite';
  }
}
