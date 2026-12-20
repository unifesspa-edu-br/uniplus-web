import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';

import type { BaseLegalConfig, RegraDeComprovacao } from '../../../processo-seletivo.models';
import { documentosDe } from '../../../shared/exigencias/consulta-das-exigencias';
import { avisoDeMudancaDeAlcance } from '../../../shared/exigencias/alcance-das-exigencias';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { bloqueioComMotivo } from '../../../shared/bloqueio-com-motivo';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasFormasDeComprovacao } from '../../cronograma/catalogos/catalogo-das-formas-de-comprovacao.service';
import { FormularioDoCronograma } from '../../cronograma/servicos/formulario-do-cronograma.service';
import { FaseEmEdicao } from '../fase-em-edicao';
import { CriterioDeDistincaoComponent } from './criterio-de-distincao.component';
import { ConsequenciaENormasComponent } from './consequencia-e-normas.component';
import { GrupoDeDocumentosComponent, type DocumentoDoGrupo } from './grupo-de-documentos.component';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';
import { GruposDeDocumentosStore } from './grupos-de-documentos.store';

@Component({
  selector: 'sel-edicao-de-grupos',
  imports: [GrupoDeDocumentosComponent, ConsequenciaENormasComponent, CriterioDeDistincaoComponent],
  providers: [GruposDeDocumentosStore, CatalogoDasFormasDeComprovacao],
  templateUrl: './edicao-de-grupos.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EdicaoDeGruposComponent {
  protected readonly grupos = inject(GruposDeDocumentosStore);
  protected readonly recusas = inject(RecusasDasExigencias, { optional: true });
  protected readonly catalogo = inject(CatalogoDasFormasDeComprovacao);
  protected readonly cronograma = inject(FormularioDoCronograma);
  private readonly processo = inject(ProcessoSeletivoStore);
  private readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly consequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  private readonly fase = inject(FaseEmEdicao, { optional: true });
  protected readonly aberto = signal(false);
  protected readonly escolhidos = signal<ReadonlySet<string>>(new Set());
  protected readonly idDaLegenda =
    this.fase?.idDaFase('escolha-documentos-para-combinar') ?? 'escolha-documentos-para-combinar';
  protected readonly bloqueioDaCriacao = bloqueioComMotivo([
    this.cronograma.razaoDeEdicaoParada,
    { ativa: () => this.escolhidos().size < 2, valor: () => this.idDaLegenda },
  ]);
  protected readonly aviso = signal('');
  protected readonly opcoes = this.consequencias.opcoes;

  constructor() {
    effect(() => {
      const identificadores =
        this.recusas?.todas().map((recusa) => recusa.identificadorDaRegra) ?? [];
      if (
        this.grupos
          .grupos()
          .some((grupo) => identificadores.includes(grupo.identificadorNoRascunho))
      ) {
        this.aberto.set(true);
        this.catalogo.carregar();
      }
    });
  }

  protected recusasDoCampo(identificador: string, campo: string) {
    return (this.recusas?.doCampo(identificador, campo) ?? []).map((recusa) => ({
      ...recusa,
      pagina: null,
    }));
  }

  protected abrir(): void {
    if (!this.cronograma.edicaoLiberada()) return;
    this.aberto.set(!this.aberto());
    if (this.aberto()) this.catalogo.carregar();
  }

  protected escolher(identificador: string, marcado: boolean): void {
    this.escolhidos.update((atuais) => {
      const proximos = new Set(atuais);
      if (marcado) proximos.add(identificador);
      else proximos.delete(identificador);
      return proximos;
    });
  }

  protected criar(destino: HTMLElement): void {
    if (this.bloqueioDaCriacao.bloqueado()) return;
    const quantidade = this.grupos.grupos().length;
    this.grupos.criar([...this.escolhidos()]);
    if (this.grupos.grupos().length === quantidade) {
      this.aviso.set('Escolha documentos do mesmo momento de coleta e formulário.');
      return;
    }
    this.escolhidos.set(new Set());
    this.aviso.set('Documentos combinados em um grupo.');
    destino.focus();
  }

  protected disponiveis(grupo: RegraDeComprovacao): readonly DocumentoDoGrupo[] {
    const primeiro = documentosDe([grupo])[0];
    const regras = this.grupos.documentosSoltos().filter((regra) => {
      const documento = regra.documento;
      return (
        documento !== null &&
        primeiro !== undefined &&
        documento.etapaChave === primeiro.etapaChave &&
        documento.formularioCodigo === primeiro.formularioCodigo
      );
    });
    return this.nomes(regras);
  }

  protected retirar(grupo: RegraDeComprovacao, identificador: string, destino: HTMLElement): void {
    const tipo = this.exigencias.tipoDoDocumento(identificador);
    const nome = this.exigencias.nomeDoTipoDaExigencia(identificador);
    const antes = this.processo.draft().documentos;
    this.grupos.retirar(grupo.identificadorNoRascunho, identificador);
    const aviso = avisoDeMudancaDeAlcance(antes, this.processo.draft().documentos, tipo, nome);
    this.aviso.set(['Documento retirado do grupo.', aviso].filter(Boolean).join(' '));
    destino.focus();
  }

  protected incluir(grupo: RegraDeComprovacao, identificador: string, destino: HTMLElement): void {
    this.grupos.incluir(grupo.identificadorNoRascunho, identificador);
    this.aviso.set('Documento incluído no grupo.');
    destino.focus();
  }

  protected nomes(regras: readonly RegraDeComprovacao[]): readonly DocumentoDoGrupo[] {
    const nomes = this.exigencias.nomesDasExigencias();
    return regras.map((regra) => ({
      identificador: regra.identificadorNoRascunho,
      nome: this.nomesDaRegra(regra, nomes).join(', '),
    }));
  }

  private nomesDaRegra(regra: RegraDeComprovacao, nomes: ReadonlyMap<string, string>): string[] {
    if (regra.forma === 'DOCUMENTO') return [nomes.get(regra.identificadorNoRascunho) ?? ''];
    return (regra.itens ?? []).flatMap((item) => this.nomesDaRegra(item, nomes));
  }

  protected atualizarConsequencia(grupo: RegraDeComprovacao, consequencia: string): void {
    this.grupos.editar(grupo.identificadorNoRascunho, { consequencia: consequencia || null });
    this.recusas?.limparCampo(grupo.identificadorNoRascunho, 'indeferimento.consequencia');
    this.aviso.set('Consequência do grupo atualizada.');
  }

  protected atualizarNormas(
    grupo: RegraDeComprovacao,
    basesLegais: readonly BaseLegalConfig[],
  ): void {
    this.grupos.editar(grupo.identificadorNoRascunho, { basesLegais });
    this.recusas?.limparCampo(grupo.identificadorNoRascunho, 'indeferimento.basesLegais');
    this.aviso.set('Normas do grupo atualizadas.');
  }
}
