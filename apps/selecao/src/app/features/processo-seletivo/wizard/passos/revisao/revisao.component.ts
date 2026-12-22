import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
} from '@uniplus/shared-ui/components';
import { TemPermissaoDirective } from '@uniplus/shared-auth/components';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';

import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AnexoEditalComponent } from '../../shared/anexo-edital/anexo-edital.component';
import { ListaDeAnexosDoRascunho } from '../../shared/anexos-do-edital/lista-de-anexos-do-rascunho.service';
import { AnexosDoEditalComponent } from '../../shared/anexos-do-edital/anexos-do-edital.component';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { avisoDaRegraDoMomento } from '../../shared/preenchimento-das-vagas/escolha-do-preenchimento';
import { opcoesDoMomento } from '../../shared/preenchimento-das-vagas/opcoes-do-preenchimento';
import { documentosPorFase } from '../../shared/documentos-exigidos';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { RegrasDasModalidadesComponent } from '../../shared/regras-das-modalidades.component';
import { CatalogoDeFases } from '../cronograma/catalogos/catalogo-de-fases.service';
import { AvisosDaRevisaoComponent } from './avisos-da-revisao.component';
import { confirmacaoDaPublicacao } from './confirmacao-da-publicacao';
import { recusasParaOsAnexos } from './recusas-no-campo';
import { acompanharLeituraDaProntidao, TITULO_DA_FALHA_DA_PRONTIDAO } from './leitura-da-prontidao';
import { ProntidaoDaPublicacao } from './prontidao-da-publicacao.service';
import { OfertasForaDoPadraoNaRevisaoComponent } from './secoes/ofertas-fora-do-padrao.component';
import { haOfertaForaDoPadrao } from '../vagas/diferencas-do-padrao';
import { AtoDaPublicacaoComponent } from './secoes/ato-da-publicacao.component';
import { RecusasDaPublicacaoComponent } from './secoes/recusas-da-publicacao.component';
import { ConformidadeEstruturalComponent } from './secoes/conformidade-estrutural.component';
import { ConformidadeLegalComponent } from './secoes/conformidade-legal.component';
import { ConferenciaDaPublicacao } from './servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from './servicos/publicacao-do-processo.service';
import { PROVIDERS_DA_PUBLICACAO } from './providers-da-publicacao';
import { envioEmAndamento } from '../../shared/anexos-do-edital/anexos-do-edital';
import { LeituraDoAtoPublicado } from '../../shared/leitura-do-ato-publicado';

const TAMANHO_DO_HASH_ABREVIADO = 12;

function contagemEmTexto(quantidade: number, singular: string, plural: string): string {
  return quantidade === 1 ? `1 ${singular}` : `${quantidade} ${plural}`;
}

/**
 * Passo Revisão e Publicação. Confere, contra o que o servidor realmente aplica, o checklist
 * estrutural, a conformidade legal e o par documento e tipo de ato, e publica o processo.
 *
 * O passo é o único que entra e sai do wizard (`validar`, `persistir`, `confirmacaoDeGravacao`):
 * a conferência e a publicação são serviços do passo, e as seções que mostram o resultado
 * injetam o que ele provê. Recarrega o checklist a cada entrada, porque qualquer passo anterior
 * muda o que o servidor considera conforme.
 */
@Component({
  selector: 'sel-step-revisao',
  imports: [
    AnexoEditalComponent,
    AnexosDoEditalComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    RegrasDasModalidadesComponent,
    AvisosDaRevisaoComponent,
    TemPermissaoDirective,
    ConformidadeEstruturalComponent,
    ConformidadeLegalComponent,
    AtoDaPublicacaoComponent,
    OfertasForaDoPadraoNaRevisaoComponent,
    RecusasDaPublicacaoComponent,
  ],
  templateUrl: './revisao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provePassoDoWizard(RevisaoPassoComponent),
    ...PROVIDERS_DA_PUBLICACAO,
    CatalogoDasRegrasDoPreenchimento,
    LeituraDoAtoPublicado,
  ],
})
export class RevisaoPassoComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly prontidao = inject(ProntidaoDaPublicacao);
  protected readonly conferencia = inject(ConferenciaDaPublicacao);
  protected readonly publicacao = inject(PublicacaoDoProcesso);
  protected readonly recusasDoServidor = inject(RecusasDaPublicacao);
  private readonly catalogoDoPreenchimento = inject(CatalogoDasRegrasDoPreenchimento);
  private readonly listaDeAnexos = inject(ListaDeAnexosDoRascunho);
  private readonly permissoes = inject(PermissoesService);
  private readonly catalogoDeFases = inject(CatalogoDeFases);

  protected readonly permissaoDePublicar = PERMISSAO.selecao.processosPublicar;
  protected readonly tituloDaFalhaDaProntidao = TITULO_DA_FALHA_DA_PRONTIDAO;

  protected readonly leituraDaProntidao = acompanharLeituraDaProntidao(
    this.prontidao,
    this.conferencia,
  );

  /** As recusas da publicação, a conferir de novo quando o rascunho mudou depois delas. */
  protected readonly recusasParaOsAnexos = recusasParaOsAnexos(this.recusasDoServidor);

  /** Só quem publica vê o campo de anexo; a orientação de anexar não serve a quem não o vê. */
  protected readonly haOfertasPropriasNoQuadro = computed(() =>
    haOfertaForaDoPadrao(this.store.draft().vagas.ofertas),
  );

  protected readonly avisoDoMomento = computed(() => {
    const gravado = this.store.remoteSnapshot();
    const preenchimento = gravado?.preenchimentoDasVagas;
    if (!preenchimento || !gravado?.distribuicaoVagas?.length) return null;
    if (this.catalogoDoPreenchimento.situacao() !== 'pronta') return null;
    return avisoDaRegraDoMomento(
      preenchimento.regraDoMomentoDoRemanejamento,
      opcoesDoMomento(this.catalogoDoPreenchimento.regras()),
    );
  });

  protected readonly podePublicar = computed(() => this.permissoes.tem(this.permissaoDePublicar));

  /** Quem concorre em cada modalidade ofertada, pela regra que o processo congelou. */
  protected readonly regrasDasModalidades = this.store.oferta.regrasDasModalidades;

  /**
   * Os documentos exigidos por fase, com a situação da base legal que a publicação confere: a
   * exigência que decide o resultado precisa de norma resolvida.
   */
  protected readonly documentosDasFases = computed(() => {
    const { documentos, cronograma } = this.store.draft();
    const nomeDaFase = this.catalogoDeFases.nomeDaFase();
    return documentosPorFase(
      documentos,
      cronograma.fases.map((fase) => fase.codigo),
    ).map((fase) => ({
      ...fase,
      nome: nomeDaFase(fase.faseCodigo),
      obrigatoriosEmTexto: contagemEmTexto(fase.obrigatorios, 'obrigatório', 'obrigatórios'),
      facultativosEmTexto: contagemEmTexto(fase.facultativos, 'facultativo', 'facultativos'),
      semNormaEmTexto: contagemEmTexto(fase.semNorma, 'exigência', 'exigências'),
    }));
  });

  /** A publicação que esta sessão acabou de confirmar, com os hashes abreviados para caber na tela. */
  protected readonly resumoDaPublicacao = computed(() => {
    const snapshot = this.publicacao.snapshotConfirmado();
    if (snapshot === null) return null;

    return {
      snapshotPublicacaoId: snapshot.snapshotPublicacaoId,
      schemaVersion: snapshot.schemaVersion,
      hashConfiguracao: snapshot.hashConfiguracao.slice(0, TAMANHO_DO_HASH_ABREVIADO),
      hashEdital: snapshot.hashEdital.slice(0, TAMANHO_DO_HASH_ABREVIADO),
    };
  });

  constructor() {
    effect(() => {
      const id = this.store.processoSeletivoId();
      if (id === null || !this.store.isLast()) return;
      untracked(() => {
        void this.prontidao.recarregar(id, this.conferencia.dataReferenciaLegal());
        if (!this.store.emConsulta()) this.catalogoDoPreenchimento.carregar();
      });
    });
  }

  validar(): ValidacaoDoPasso {
    return this.conferencia.validar();
  }

  persistir(): Promise<ValidacaoDoPasso> {
    return this.publicacao.persistir();
  }

  /**
   * Relê o checklist do servidor. A página o chama depois de gravar de novo um passo anterior
   * corrigido, para a conferência em tela refletir a correção antes de julgar de novo.
   */
  async recarregarChecklist(): Promise<void> {
    const enviando = this.store.draft().publicacao.anexos.some(envioEmAndamento);
    if (!enviando) await this.listaDeAnexos.aguardarPendentes();
    await this.conferencia.atualizar();
  }

  rotuloDeAvanco(): string {
    return 'Publicar processo';
  }

  confirmacaoDeGravacao(): ConfirmacaoDeGravacao | null {
    if (!this.conferencia.validar().valid) return null;

    return confirmacaoDaPublicacao(
      this.store.draft(),
      this.prontidao.tiposAto(),
      this.catalogoDeFases.fasePorId(),
    );
  }
}
