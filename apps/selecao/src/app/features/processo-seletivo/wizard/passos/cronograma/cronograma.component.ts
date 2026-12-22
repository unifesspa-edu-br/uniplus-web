import { ModelosGuardadosNaPublicacao } from '../fase/documentos/modelos-guardados-na-publicacao.service';
import { RecusasDasExigencias } from '../fase/documentos/recusas-das-exigencias.service';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';

import { type ValidacaoDoPasso } from '../../processo-seletivo.models';
import { FasePassoComponent } from '../fase/fase.component';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { emOrdem } from '../../shared/recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../../shared/recusas/recusas-do-campo.component';
import { EtapasOrfasComponent } from './etapas-orfas.component';
import { DadosDaFaseComponent } from './fase/dados-da-fase.component';
import { CabecalhoDaFaseComponent } from './fase/cabecalho-da-fase.component';
import { NovaFaseComponent } from './fase/nova-fase.component';
import { ConvencaoDeContagemComponent } from './convencao-de-contagem.component';
import { FaseEmConsultaComponent } from './consulta/fase-em-consulta.component';
import { SituacaoDosCatalogosDoCronograma } from './catalogos/situacao-dos-catalogos-do-cronograma.service';
import { ConferenciaDoCronograma } from './servicos/conferencia-do-cronograma.service';
import { ApresentacaoDasRecusasDasExigencias } from './servicos/apresentacao-das-recusas-das-exigencias.service';
import { EdicaoDaEtapa } from './servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from './servicos/expansao-do-cronograma.service';
import { FasesNoServidor } from './servicos/fases-no-servidor.service';
import { MotivosEscolhidosPeloProcesso } from './servicos/motivos-escolhidos-pelo-processo.service';
import { FormularioDoCronograma } from './servicos/formulario-do-cronograma.service';
import { GravacaoDasExigenciasDocumentais } from '../../shared/exigencias/gravacao-das-exigencias-documentais.service';
import { GravacaoDoCronograma } from './servicos/gravacao-do-cronograma.service';
import { IdaAoCampoDaPublicacao } from './servicos/ida-ao-campo-da-publicacao.service';
import { RecusasDaPublicacaoNoCronograma } from './servicos/recusas-da-publicacao-no-cronograma.service';
import { LeituraDaLinhaDoTempo } from './servicos/leitura-da-linha-do-tempo.service';
import { RecusaDaGravacaoDasEtapas } from './servicos/recusa-da-gravacao-das-etapas.service';
import { RecusasDoServidorNasEtapas } from './servicos/recusas-do-servidor-nas-etapas.service';
import { RecusasDoServidorNasFases } from './servicos/recusas-do-servidor-nas-fases.service';
import { ReleituraDosIdentificadores } from './servicos/releitura-dos-identificadores.service';
import { UnidadesResponsaveisDasFases } from './servicos/unidades-responsaveis-das-fases.service';
import { MENSAGEM_DOCUMENTO_SEM_FASE } from '../../shared/exigencias/documentos-sem-fase';
import { convencaoLida } from './convencao-de-contagem';
import { EtapasDaFaseComponent } from './fase/etapas-da-fase.component';

@Component({
  selector: 'sel-step-cronograma',
  imports: [
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ValorEmConsultaComponent,
    ReactiveFormsModule,
    FasePassoComponent,
    FaseEmConsultaComponent,
    ConvencaoDeContagemComponent,
    NovaFaseComponent,
    CabecalhoDaFaseComponent,
    DadosDaFaseComponent,
    EtapasOrfasComponent,
    EtapasDaFaseComponent,
    RecusasDoCampoComponent,
  ],
  templateUrl: './cronograma.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    ModelosGuardadosNaPublicacao,
    {
      provide: ReleituraDosIdentificadores,
      useFactory: () =>
        inject(ReleituraDosIdentificadores, { skipSelf: true, optional: true }) ??
        new ReleituraDosIdentificadores(),
    },
    RecusasDasExigencias,
    provePassoDoWizard(CronogramaPassoComponent),
    UnidadesResponsaveisDasFases,
    FormularioDoCronograma,
    FasesNoServidor,
    MotivosEscolhidosPeloProcesso,
    RecusasDoServidorNasEtapas,
    RecusaDaGravacaoDasEtapas,
    RecusasDoServidorNasFases,
    EdicaoDaEtapa,
    LeituraDaLinhaDoTempo,
    ConferenciaDoCronograma,
    GravacaoDasExigenciasDocumentais,
    GravacaoDoCronograma,
    ApresentacaoDasRecusasDasExigencias,
    ExpansaoDoCronograma,
    IdaAoCampoDaPublicacao,
  ],
})
export class CronogramaPassoComponent {
  readonly store = inject(ProcessoSeletivoStore);
  readonly situacao = inject(SituacaoDosCatalogosDoCronograma);
  protected readonly motivosEscolhidos = inject(MotivosEscolhidosPeloProcesso);
  protected readonly releituraDosIdentificadores = inject(ReleituraDosIdentificadores);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly conferencia = inject(ConferenciaDoCronograma);
  protected readonly mensagemDoDocumentoSemFase = MENSAGEM_DOCUMENTO_SEM_FASE;
  protected readonly gravacao = inject(GravacaoDoCronograma);
  protected readonly leitura = inject(LeituraDaLinhaDoTempo);
  protected readonly expansao = inject(ExpansaoDoCronograma);
  private readonly recusasDaPublicacao = inject(RecusasDaPublicacaoNoCronograma);

  readonly formulario = this.cronograma.formulario;
  readonly fases = this.cronograma.fases;
  readonly etapas = this.cronograma.etapas;
  readonly linhaDoTempo = this.cronograma.linhaDoTempo;
  readonly avisoDaMarca = computed(() => {
    const codigo = this.cronograma.sequencia.primeiraFaseDesmarcada();
    const fase = this.linhaDoTempo().find((item) => item.grupo.controls.codigo.value === codigo);
    return fase === undefined
      ? null
      : `A fase ${fase.nome} passou a ser a primeira do cronograma e deixou de estar marcada como no mesmo momento da anterior.`;
  });
  readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  private readonly versaoDoFormulario = this.cronograma.versao;

  constructor() {
    this.situacao.carregar();
    inject(IdaAoCampoDaPublicacao);
  }

  /** As recusas da última publicação que apontam fase ou etapa que já não existe. */
  protected readonly recusasDoPasso = computed(() => emOrdem(this.recusasDaPublicacao.doPasso()));

  readonly convencaoDeContagemLida = computed(() => {
    this.versaoDoFormulario();
    const { algoritmoContagemCodigo, algoritmoContagemVersao } = this.formulario.controls;
    return convencaoLida(algoritmoContagemCodigo.value, algoritmoContagemVersao.value);
  });

  validar(): ValidacaoDoPasso {
    return this.conferencia.validar();
  }

  persistir(): Promise<ValidacaoDoPasso> {
    return this.gravacao.persistir();
  }

  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }
}
