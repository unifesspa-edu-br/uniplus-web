import { ConsequenciaDaAusenciaComponent } from '../../../shared/bancas/consequencia-da-ausencia.component';
import type { BancaDeclarada } from '../../../modelos/banca.models';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';
import type {
  BancaRequeridaDaFase,
  RegraDeDeliberacaoDaBanca,
} from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { ListaDeBancasComponent } from '../../../shared/bancas/lista-de-bancas.component';
import {
  alterarConsequenciaDaBanca,
  identificacaoDaBanca,
} from '../../../shared/bancas/lista-de-bancas';
import { NOME_DO_CAMPO_DA_BANCA } from '../../../shared/bancas/nome-do-campo-da-banca';
import type { RecusasDasBancas } from '../../../shared/bancas/recusas-das-bancas';
import { bancaLida, type BancaLida } from '../../../shared/bancas/banca-lida';
import { BancasEmConsultaComponent } from '../../../shared/bancas/bancas-em-consulta.component';
import { errosDaBancaPorCampo } from '../../../shared/deliberacao/recusas-da-regra';
import { RegraDeDeliberacaoComponent } from '../../../shared/deliberacao/regra-de-deliberacao.component';
import type { RecusaOrdenada } from '../../../shared/recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import { CatalogoDeBancas } from '../../cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../cronograma/catalogos/catalogo-de-documentos.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { FaseEmEdicao } from '../fase-em-edicao';

@Component({
  selector: 'sel-bancas-da-fase',
  imports: [
    ConsequenciaDaAusenciaComponent,
    ListaDeBancasComponent,
    RecusasDoCampoComponent,
    BancasEmConsultaComponent,
    RegraDeDeliberacaoComponent,
  ],
  templateUrl: './bancas-da-fase.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class BancasDaFaseComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly cronograma = inject(FormularioDoCronograma);
  private readonly catalogoDeDocumentos = inject(CatalogoDeDocumentos);
  private readonly catalogoDeBancas = inject(CatalogoDeBancas);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly nome = NOME_DO_CAMPO_DA_BANCA;
  private readonly espelho = this.faseEmEdicao.espelho;
  protected readonly idDaFase = this.faseEmEdicao.idDaFase;
  protected readonly problemaLocal = this.faseEmEdicao.problemaLocal;
  protected readonly recusasDoCampo = this.faseEmEdicao.recusasDoCampo;
  protected readonly temMensagem = this.faseEmEdicao.temMensagem;
  protected readonly categorias = computed(() => this.catalogoDeDocumentos.categorias());
  protected readonly tipos = computed(() =>
    this.catalogoDeBancas.bancas().map((tipo) => ({
      ...tipo,
      rotulo: tipo.codigo.rotulo,
    })),
  );

  protected faseLida() {
    if (this.espelho.formulario() === null) return null;
    return { bancas: this.bancas.map((banca) => this.descreverBanca(banca)) };
  }

  private descreverBanca(banca: BancaRequeridaDaFase): BancaLida {
    const nomes = banca.categoriasDocumentoIds.map(
      (id) => this.categorias().find((categoria) => categoria.id === id)?.nome ?? id,
    );
    const nome = identificacaoDaBanca(this.bancas, banca, '');
    const candidatos = nomes.length === 0 ? nome : `${nome} — julga ${nomes.join(', ')}`;
    return bancaLida(candidatos, banca);
  }

  get bancas(): readonly BancaRequeridaDaFase[] {
    this.espelho.versao();
    return this.espelho.formulario()?.controls.bancasRequeridas.value ?? [];
  }

  protected escreverBancas(bancas: readonly BancaDeclarada[]): void {
    const anteriores = new Map(this.bancas.map((banca) => [banca.identificadorLocal, banca]));
    this.espelho.formulario()?.controls.bancasRequeridas.setValue(
      bancas.map((banca) => ({
        ...banca,
        categoriasDocumentoIds:
          anteriores.get(banca.identificadorLocal)?.categoriasDocumentoIds ?? [],
      })),
    );
  }

  /** As recusas do servidor às bancas, calculadas uma vez a cada mudança e não a cada leitura da tela. */
  protected readonly recusasDasBancas = computed<RecusasDasBancas>(() =>
    this.faseEmEdicao.recusasDasBancas(this.bancas),
  );

  /** O que a conferência local recusa na regra de cada banca, pelo identificador da banca. */
  protected readonly errosDasRegras = computed(
    () =>
      new Map(
        this.bancas.map((banca, posicao) => [banca.identificadorLocal, this.errosDaRegra(posicao)]),
      ),
  );

  private errosDaRegra(posicao: number) {
    return errosDaBancaPorCampo((campo) =>
      this.faseEmEdicao.problemaLocal(`bancasRequeridas.${posicao}.${campo}`),
    );
  }

  protected recusasDasCategorias(banca: BancaDeclarada): readonly RecusaOrdenada[] {
    return (
      this.recusasDasBancas().porControle.get(banca.identificadorLocal)?.categoriasDocumentoIds ??
      []
    );
  }

  protected idDasCategorias(banca: BancaDeclarada): string {
    return this.idDaFase(`bancas-${banca.identificadorLocal}-categorias`);
  }

  protected idDasRecusasDasCategorias(banca: BancaDeclarada): string {
    return `${this.idDasCategorias(banca)}-recusas`;
  }

  protected alterarConsequencia(
    banca: BancaDeclarada,
    valor: BancaDeclarada['consequenciaDaAusencia'],
  ): void {
    this.escreverBancas(alterarConsequenciaDaBanca(this.bancas, banca.identificadorLocal, valor));
  }

  protected declararRegra(banca: BancaDeclarada, regra: RegraDeDeliberacaoDaBanca | null): void {
    this.escreverBancas(
      this.bancas.map((atual) =>
        atual.identificadorLocal === banca.identificadorLocal
          ? { ...atual, regraDeDeliberacao: regra }
          : atual,
      ),
    );
  }

  protected alternarCategoria(banca: BancaDeclarada, categoriaId: string, marcada: boolean): void {
    const bancas = this.bancas.map((atual) => {
      if (atual.identificadorLocal !== banca.identificadorLocal) return atual;
      const semEla = atual.categoriasDocumentoIds.filter((id) => id !== categoriaId);
      return { ...atual, categoriasDocumentoIds: marcada ? [...semEla, categoriaId] : semEla };
    });
    this.espelho.formulario()?.controls.bancasRequeridas.setValue(bancas);
  }

  protected categoriaMarcada(banca: BancaDeclarada, categoriaId: string): boolean {
    return (
      this.bancas
        .find((atual) => atual.identificadorLocal === banca.identificadorLocal)
        ?.categoriasDocumentoIds.includes(categoriaId) === true
    );
  }
}
