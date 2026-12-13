import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  fornecerVocabularioDeTiposDeDecisao,
  VOCABULARIO_DE_TIPOS_DE_DECISAO,
} from '@uniplus/shared-data/configuracao';
import { coletarPaginas, isApiOk } from '@uniplus/shared-core/http';
import { MotivosDeDecisaoApi, type MotivoDeDecisaoDto } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { VocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';

@Component({
  selector: 'sel-bancas-da-retificacao',
  imports: [ParteDeBancasDaRetificacaoComponent],
  providers: [
    CatalogoDeBancas,
    CatalogoDasConsequenciasDeIndeferimento,
    CatalogoDasOpcoesDoRecurso,
    VocabulariosDaRegra,
    fornecerVocabularioDeTiposDeDecisao(),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="retificacao-bancas-titulo">
      <h2 id="retificacao-bancas-titulo" class="form-section__title">Bancas e recurso</h2>
      <button
        type="button"
        class="btn btn--secondary"
        [attr.aria-expanded]="aberta()"
        aria-controls="retificacao-bancas-conteudo"
        (click)="alternar()"
      >
        {{ aberta() ? 'Fechar bancas e recurso' : 'Editar bancas e recurso' }}
      </button>
      <div id="retificacao-bancas-conteudo">
        @if (aberta()) {
          @if (falhaDosCatalogos()) {
            <p>Não foi possível carregar todas as opções de bancas e recurso.</p>
            <button type="button" class="btn btn--secondary" (click)="recarregarCatalogos()">
              Tentar de novo
            </button>
          }
          @for (fase of fases(); track $index) {
            <sel-parte-de-bancas-da-retificacao
              [fase]="fase"
              [catalogo]="motivos()"
              [catalogoCarregado]="motivosCarregados()"
            />
          }
          @for (etapa of etapas(); track $index) {
            <sel-parte-de-bancas-da-retificacao
              [etapa]="etapa"
              [catalogo]="motivos()"
              [catalogoCarregado]="motivosCarregados()"
            />
          }
          @if (falhaDosMotivos()) {
            <p>Não foi possível carregar os motivos de decisão.</p>
            <button type="button" class="btn btn--secondary" (click)="carregarMotivos()">
              Tentar de novo
            </button>
          }
        }
      </div>
    </section>
  `,
})
export class BancasDaRetificacaoComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly bancas = inject(CatalogoDeBancas);
  private readonly consequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  private readonly recursos = inject(CatalogoDasOpcoesDoRecurso);
  private readonly api = inject(MotivosDeDecisaoApi);
  private readonly tiposDeDecisao = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  protected readonly aberta = signal(false);
  protected readonly falhaDosCatalogos = computed(
    () =>
      this.bancas.erro() !== null ||
      this.consequencias.erro() !== null ||
      this.recursos.erro() !== null,
  );
  protected readonly motivos = signal<readonly MotivoDeDecisaoDto[]>([]);
  protected readonly motivosCarregados = signal(false);
  protected readonly falhaDosMotivos = signal(false);
  protected readonly fases = computed(() =>
    (this.edicao.documento()?.cronograma?.fases ?? []).filter(
      (fase) =>
        !!fase.bancasRequeridas?.length ||
        !!fase.regraRecurso ||
        this.edicao
          .base()
          ?.documento.cronograma?.fases?.some(
            (original) =>
              original.chave === fase.chave &&
              (!!original.bancasRequeridas?.length || !!original.regraRecurso),
          ),
    ),
  );
  protected readonly etapas = computed(() =>
    (this.edicao.documento()?.etapas ?? []).filter(
      (etapa) =>
        !!etapa.bancas?.length ||
        !!etapa.recursos?.length ||
        this.edicao
          .base()
          ?.documento.etapas?.some(
            (original) =>
              original.chave === etapa.chave &&
              (!!original.bancas?.length || !!original.recursos?.length),
          ),
    ),
  );

  private iniciou = false;

  protected alternar(): void {
    this.aberta.update((aberta) => !aberta);
    if (this.aberta() && !this.iniciou) {
      this.iniciou = true;
      this.carregarCatalogos();
    }
  }

  private carregarCatalogos(): void {
    this.bancas.carregar();
    this.consequencias.carregar();
    this.recursos.carregar();
    this.tiposDeDecisao.carregar();
    void this.carregarMotivos();
  }

  protected recarregarCatalogos(): void {
    this.bancas.recarregar();
    this.consequencias.recarregar();
    this.recursos.recarregar();
    this.tiposDeDecisao.recarregar();
  }

  protected async carregarMotivos(): Promise<void> {
    const resultado = await firstValueFrom(
      coletarPaginas((cursor) => this.api.listar({ apenasAtivos: false, cursor })),
    );
    this.motivosCarregados.set(isApiOk(resultado));
    this.falhaDosMotivos.set(!isApiOk(resultado));
    if (isApiOk(resultado)) this.motivos.set(resultado.data);
  }
}
