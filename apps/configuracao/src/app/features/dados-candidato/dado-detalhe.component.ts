import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { TemPermissaoDirective } from '@uniplus/shared-auth/components';
import { DadoCandidatoDto, FonteValoresDadoCodigo } from '@uniplus/shared-data/configuracao';
import {
  DrawerComponent,
  FalhaDeLeituraComponent,
  type LeituraAcompanhada,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { DetalheDaProtecaoComponent } from '../../shared/detalhe-do-catalogo';
import {
  HistoricoDaProtecaoComponent,
  HistoricoDasManifestacoesComponent,
  SituacaoDaAprovacaoComponent,
} from '../../shared/protecao-do-catalogo';
import { ROTULO_DO_COMPONENTE_PADRAO, protecaoExibidaDoDado } from './dado-candidato.regras';
import { ID_DAS_REGRAS_DO_DETALHE } from './ids-do-dado';

/** O detalhe de leitura de um dado do catálogo, com as ações que levam à edição e ao aceite. */
@Component({
  selector: 'cfg-dado-detalhe',
  imports: [
    TemPermissaoDirective,
    DetalheDaProtecaoComponent,
    DrawerComponent,
    HistoricoDaProtecaoComponent,
    HistoricoDasManifestacoesComponent,
    SituacaoDaAprovacaoComponent,
    TagComponent,
    FalhaDeLeituraComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-detalhe.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class DadoDetalheComponent {
  protected readonly codigosDaSituacao = SituacaoDaAprovacaoCodigo;
  readonly aberto = model.required<boolean>();
  readonly dado = input.required<DadoCandidatoDto | null>();
  /** As regras padrão do dado em prosa, na ordem em que a API as devolve. */
  readonly regras = input.required<readonly string[]>();
  /** A lista está sendo lida ou gravada: nada se abre a partir de uma lista que vai mudar. */
  readonly indisponivel = input.required<boolean>();
  /** A leitura do catálogo que nomeia os dados das regras. */
  readonly leituraDoCatalogo = input.required<LeituraAcompanhada>();
  readonly editar = output<DadoCandidatoDto>();
  readonly aceitar = output<DadoCandidatoDto>();

  protected readonly titulo = computed(() => this.dado()?.descritivo.nome ?? 'Dado do candidato');
  /** Os municípios da prova presencial: cada processo declara os seus, e esta tela não os cadastra. */
  protected readonly valoresDeCadaProcesso = computed(
    () =>
      this.dado()?.definicao.valores.fonte?.codigo ===
      FonteValoresDadoCodigo.MUNICIPIOS_PROVA_PRESENCIAL,
  );
  protected readonly idDasRegras = ID_DAS_REGRAS_DO_DETALHE;
  /**
   * O histórico das manifestações técnicas, só para ler: quem administra o cadastro ou quem
   * consulta a proteção de dados.
   */
  protected readonly permissoesDasManifestacoes = [
    PERMISSAO.configuracao.dadosCandidatoConsultar,
    PERMISSAO.configuracao.protecaoDoCatalogoConsultar,
  ];
  protected readonly permissaoDeManter = PERMISSAO.configuracao.dadosCandidatoManter;
  protected readonly permissaoDeConsultar = PERMISSAO.configuracao.dadosCandidatoConsultar;
  protected readonly rotuloDoPadrao = ROTULO_DO_COMPONENTE_PADRAO;
  protected readonly protecaoDe = protecaoExibidaDoDado;
}
