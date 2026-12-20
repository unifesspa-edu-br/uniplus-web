import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { regraPorChave } from '../../../shared/regra-por-chave';
import { OrdemDeOcupacaoComponent } from '../../../shared/preenchimento-das-vagas/ordem-de-ocupacao.component';
import { QuadroDeRemanejamentoComponent } from '../../../shared/preenchimento-das-vagas/quadro-de-remanejamento.component';
import { RegraDoPreenchimentoComponent } from '../../../shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { EscolhaDoPreenchimento } from '../servicos/escolha-do-preenchimento.service';
import type { RecusaDoCampo as RecusaDaEscolha } from '../servicos/escolha-do-preenchimento.service';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';

@Component({
  selector: 'sel-preenchimento-das-vagas-do-passo',
  standalone: true,
  imports: [
    OrdemDeOcupacaoComponent,
    QuadroDeRemanejamentoComponent,
    RegraDoPreenchimentoComponent,
  ],
  templateUrl: './preenchimento-das-vagas-do-passo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreenchimentoDasVagasDoPassoComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly estado = inject(EstadoDoPassoDeVagas);
  protected readonly escolha = inject(EscolhaDoPreenchimento);
  protected readonly catalogo = inject(CatalogoDasRegrasDoPreenchimento);
  protected converter(recusas: readonly RecusaDaEscolha[]): RecusaDoCampo[] {
    return recusas.map((r) => ({ mensagem: r.texto, codigo: r.codigo, pagina: r.pagina ?? null }));
  }

  protected recusasDoQuadro(regra: boolean): RecusaDoCampo[] {
    return this.converter(
      (this.escolha.recusasDe?.('quadro') ?? []).filter(
        (r) => (r.referencia ?? '').startsWith('regraDoQuadro') === regra,
      ),
    );
  }

  protected recusasPorLinha(
    grupo: 'ordem' | 'quadro',
    tamanho: number,
  ): Record<number, RecusaDoCampo[]> {
    return Object.fromEntries(
      Array.from({ length: tamanho }, (_, i) => [
        i,
        this.converter(this.escolha.recusasDaLinha?.(grupo, i) ?? []),
      ]),
    );
  }
  private readonly catalogos = inject(CatalogosDeDistribuicao);
  protected readonly gravado = computed(() => this.store.remoteSnapshot()?.preenchimentoDasVagas);
  protected readonly ocupacao = computed(() => {
    const regra = this.escolha.escolha().regraDeOcupacao;
    return regraPorChave(
      this.escolha.opcoes().ocupacao,
      regra?.codigo ?? null,
      regra?.versao ?? null,
    );
  });
  protected readonly quadro = computed(() => {
    const regra = this.escolha.escolha().regraDoQuadro;
    return regraPorChave(
      this.escolha.opcoes().quadro,
      regra?.codigo ?? null,
      regra?.versao ?? null,
    );
  });
  protected readonly ligacoes = computed(() =>
    this.catalogos
      .modalidades()
      .filter((m) => this.escolha.conjunto().includes(m.codigo))
      .map((m) => ({ modalidadeCodigo: m.codigo, id: m.id })),
  );
  protected readonly semCadastro = computed(() =>
    this.escolha
      .conjunto()
      .filter((codigo) => !this.ligacoes().some((m) => m.modalidadeCodigo === codigo)),
  );
  // As linhas do conjunto aberto ainda aguardam decisão sobre sua composição.
  protected readonly gravacaoAbertaIndisponivel = computed(
    () => this.escolha.temOfertaAberta() && this.escolha.bloco() === null,
  );
}
