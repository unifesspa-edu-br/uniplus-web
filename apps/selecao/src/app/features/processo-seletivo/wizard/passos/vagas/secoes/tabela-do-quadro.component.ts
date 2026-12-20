import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { codigoComNome } from '@uniplus/shared-utils';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { paradaDaEdicaoDoPasso } from '../../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { focarAposRenderizar } from '../../../shared/foco-apos-renderizar';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { quantidadeInvalida } from '../conferencia-das-vagas';
import { comQuantidade, comVoBase } from '../edicao-do-quadro';
import { ConferenciaDoQuadro } from '../servicos/conferencia-do-quadro.service';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { SimulacaoDoQuadro } from '../servicos/simulacao-do-quadro.service';
import { idDaAcaoConfigurarAParte, idDoTituloDaOfertaPropria } from '../oferta-propria';
import { quantidadeDoQuadro } from '../totais-do-quadro';

/** O quadro de vagas: uma linha por oferta, uma coluna por modalidade e os totais no rodapé. */
@Component({
  selector: 'sel-tabela-do-quadro',
  imports: [ValorLegivelDirective, FormsModule],
  templateUrl: './tabela-do-quadro.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class TabelaDoQuadroComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogos = inject(CatalogosDeDistribuicao);
  protected readonly estado = inject(EstadoDoPassoDeVagas);
  protected readonly conferencia = inject(ConferenciaDoQuadro);
  protected readonly simulacao = inject(SimulacaoDoQuadro);
  private readonly injetor = inject(Injector);
  protected readonly parada = paradaDaEdicaoDoPasso();
  protected readonly codigoComNome = codigoComNome;
  protected readonly idDaAcaoConfigurarAParte = idDaAcaoConfigurarAParte;
  protected readonly quantidade = quantidadeDoQuadro;
  protected readonly quantidadeInvalida = quantidadeInvalida;

  protected alterarVoBase(ofertaCursoId: string, voBase: string): void {
    this.estado.substituir(comVoBase(this.estado.distribuicoes(), ofertaCursoId, voBase));
  }

  protected alterarQuantidade(ofertaCursoId: string, modalidadeId: string, valor: string): void {
    this.estado.substituir(
      comQuantidade(this.estado.distribuicoes(), { ofertaCursoId, modalidadeId }, valor),
    );
  }

  /** O botão sai da tela com a troca de ramo: o foco segue para o editor que passa a existir. */
  protected configurarAParte(ofertaCursoId: string): void {
    if (this.parada.parada()) return;
    this.estado.tornarPropria(ofertaCursoId);
    focarAposRenderizar(this.injetor, idDoTituloDaOfertaPropria(ofertaCursoId));
  }

  protected pedirRemocao(ofertaCursoId: string): void {
    if (this.parada.parada()) return;
    this.estado.remocaoPendente.set(ofertaCursoId);
  }
}
