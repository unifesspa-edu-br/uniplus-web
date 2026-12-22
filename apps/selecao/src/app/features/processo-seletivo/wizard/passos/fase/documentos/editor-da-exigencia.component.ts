import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { EditorDeCondicoesComponent } from '@uniplus/shared-inscricao/formulario';
import { ComboboxComponent } from '@uniplus/shared-ui/components';

import type { BaseLegalConfig } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { DADO_MODALIDADE } from '../../../shared/exigencias/exigencias-documentais';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { aguardaFormulario } from '../../../shared/exigencias/formulario-da-exigencia';
import { FaseEmEdicao } from '../fase-em-edicao';
import { ModeloAtivoComponent } from './modelo-ativo.component';
import { PrazoDeEmissaoComponent } from './prazo-de-emissao.component';
import { ValidadeDoDocumentoComponent } from './validade-do-documento.component';
import { ArquivoAceitoComponent } from './arquivo-aceito.component';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { ConsequenciaENormasComponent } from './consequencia-e-normas.component';
import type { ResumoDoDocumento } from '../tipos-da-conferencia';
import { EixoAlcanceComponent } from './eixos/eixo-alcance.component';
import { EixoEnvioComponent } from './eixos/eixo-envio.component';
import { EnvioDaExigenciaNaFase } from './envio-da-exigencia.service';
import { EixoEtapaComponent } from './eixos/eixo-etapa.component';
import { EixoFormularioComponent } from './eixos/eixo-formulario.component';
import { EixoRepeticaoComponent } from './eixos/eixo-repeticao.component';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { GatilhoDasExigenciasStore } from './gatilho-das-exigencias.store';

/** A exigência de um documento na fase aberta: os campos que o operador edita. */
@Component({
  selector: 'sel-editor-da-exigencia',
  imports: [
    ArquivoAceitoComponent,
    PrazoDeEmissaoComponent,
    ValidadeDoDocumentoComponent,
    ComboboxComponent,
    EditorDeCondicoesComponent,
    EixoAlcanceComponent,
    EixoEnvioComponent,
    EixoEtapaComponent,
    EixoFormularioComponent,
    EixoRepeticaoComponent,
    ModeloAtivoComponent,
    ConsequenciaENormasComponent,
  ],
  templateUrl: './editor-da-exigencia.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
  host: { class: 'doc-item doc-item--exigido' },
})
export class EditorDaExigenciaComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly exigencias = inject(ExigenciasDaFaseStore);
  protected readonly gatilho = inject(GatilhoDasExigenciasStore);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  private readonly envio = inject(EnvioDaExigenciaNaFase);
  private readonly catalogoDeConsequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  protected readonly recusas = inject(RecusasDasExigencias, { optional: true });

  readonly resumo = input.required<ResumoDoDocumento>();
  readonly remover = output<void>();

  protected readonly faseCodigo = () => this.faseEmEdicao.faseDoRascunho()?.codigo;
  protected readonly idDaFase = this.faseEmEdicao.idDaFase;

  readonly consequenciasDaFase = this.catalogoDeConsequencias.opcoes;

  protected removerDocumento(): void {
    if (!this.cronograma.edicaoLiberada()) return;
    this.remover.emit();
  }

  ehObrigatorio(id: string): boolean {
    return this.exigencias.exigenciaDoDocumento(id).obrigatorio;
  }

  /**
   * Exigência obrigatória decide sozinha o resultado da análise — e é por isso que a publicação
   * cobra a norma dela. A facultativa segue sem norma declarada.
   */
  escolherObrigatoriedade(id: string, valor: string): void {
    this.exigencias.escreverExigencia(id, { obrigatorio: valor === 'sim' });
  }

  /**
   * O arquivo aceito que vem da exigência que o recebe. `null` mantém os campos próprios: no
   * envio próprio e quando há recusa neles, para a causa não ficar escondida.
   */
  arquivoDeOutraExigencia(id: string) {
    const recusados = this.recusas?.doCampo(id, 'documento.requisitos', this.faseCodigo()) ?? [];
    return recusados.length > 0 ? null : this.envio.arquivoDeOutra(id);
  }

  recusasDaConsequencia(id: string) {
    return (
      this.recusas?.doCampo(id, 'documento.indeferimento.consequencia', this.faseCodigo()) ?? []
    ).map((recusa) => ({ ...recusa, pagina: null }));
  }

  consequenciaDoDocumento(id: string): string {
    return this.exigencias.exigenciaDoDocumento(id).consequenciaIndeferimento;
  }

  /**
   * A consequência é o que faz a exigência decidir sozinha o resultado. Quem declara uma
   * consequência está dizendo que ela decide, e a publicação vai cobrar a norma.
   */
  escolherConsequencia(id: string, consequencia: string): void {
    this.exigencias.escreverExigencia(id, { consequenciaIndeferimento: consequencia });
    this.recusas?.limparCampo(id, 'documento.indeferimento.consequencia', this.faseCodigo());
  }

  /** As normas que sustentam a exigência nesta fase — são N por exigência (ADR-0074). */
  basesLegaisDoDocumento(id: string): readonly BaseLegalConfig[] {
    return this.exigencias.exigenciaDoDocumento(id).basesLegais;
  }

  /**
   * Grava as normas da exigência como o editor as devolve: a lista inteira a cada mudança. A
   * última não sai (o editor recebe o mínimo de uma): a exigência que decide o resultado precisa
   * de norma resolvida para publicar, e a linha em branco não viaja no comando de qualquer forma.
   */
  definirBasesLegais(id: string, bases: readonly BaseLegalConfig[]): void {
    this.exigencias.escreverExigencia(id, { basesLegais: bases });
  }

  /** O dado que tem controle próprio ao lado do gatilho: o editor não o mostra. */
  readonly dadoDoControleExterno = DADO_MODALIDADE;

  /** Se a fase ainda não tem formulário: no lugar da escolha, a tela avisa que o documento espera por ele. */
  aguardaFormulario(): boolean {
    return aguardaFormulario(this.exigencias.codigosDaFaseAberta());
  }
}
