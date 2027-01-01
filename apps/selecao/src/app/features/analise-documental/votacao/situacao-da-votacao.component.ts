import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';

import { quantoFaltaParaEncerrar } from '../../comum-das-bancas/quanto-falta-para-encerrar';
import { textoDoVotoDaPresidencia } from '../../comum-das-bancas/voto-da-presidencia';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { nomeDoLugar } from './textos-da-votacao';

/** Onde a votação está, quantos votos faltam e quem compõe a banca, sem dizer quem votou. */
@Component({
  selector: 'sel-situacao-da-votacao',
  standalone: true,
  imports: [FalhaDeLeituraComponent, SpinnerComponent, ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacao-da-votacao.component.html',
})
export class SituacaoDaVotacaoComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cadastro = inject(LeituraDoCadastro);
  protected readonly leitura = inject(LeituraDaVotacao);
  protected readonly nomeDoLugar = nomeDoLugar;
  /** Só a votação aberta tem votos por vir. */
  protected readonly quantoFalta = computed(() => {
    const votacao = this.leitura.votacao();
    if (votacao?.situacao.codigo !== SituacaoDaVotacaoCodigo.ABERTA) return '';
    return `${quantoFaltaParaEncerrar(votacao.faltam)} para encerrar.`;
  });
  protected readonly anuncio = computed(() => {
    if (this.leitura.carregando()) return 'Carregando a votação';
    const votacao = this.leitura.votacao();
    if (
      votacao?.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA &&
      votacao.minhaParticipacao.conduz &&
      !votacao.minhaParticipacao.podeEncerrar &&
      votacao.minhaParticipacao.impedimentosDoEncerramento.some((item) =>
        textoDoVotoDaPresidencia(item.codigo),
      )
    ) {
      return 'Falta o voto da presidência.';
    }
    return this.quantoFalta() || (this.leitura.votacao()?.situacao.rotulo ?? '');
  });
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'votação',
    falha: this.leitura.falha,
    pendente: this.leitura.carregando,
    recarregar: () => this.leitura.tentarDeNovo(),
    registro: this.leitura.registro,
    destino: () => this.host.nativeElement.ownerDocument.querySelector('h1'),
  });

  constructor() {
    effect(() => {
      const retirada = this.leitura.semAcesso();
      if (retirada) untracked(() => this.cadastro.retirar(retirada));
    });
  }
}
