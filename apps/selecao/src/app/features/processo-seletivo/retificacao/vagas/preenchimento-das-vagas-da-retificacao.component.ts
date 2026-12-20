import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  Injector,
  DestroyRef,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { coletarPaginas, isApiOk } from '@uniplus/shared-core/http';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { rotulosDasModalidades } from '../../wizard/shared/preenchimento-das-vagas/rotulos-das-modalidades';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { OrdemDeOcupacaoComponent } from '../../wizard/shared/preenchimento-das-vagas/ordem-de-ocupacao.component';
import { QuadroDeRemanejamentoComponent } from '../../wizard/shared/preenchimento-das-vagas/quadro-de-remanejamento.component';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { recusasPorGrupoDoPreenchimento } from './recusas-por-grupo-do-preenchimento';
import type { RegraEscolhida } from '../../wizard/documento/regra-escolhida';
import { normalizarLinhasDoQuadro } from './normalizar-linhas-do-quadro';

@Component({
  selector: 'sel-preenchimento-das-vagas-da-retificacao',
  standalone: true,
  imports: [
    OrdemDeOcupacaoComponent,
    QuadroDeRemanejamentoComponent,
    RegraDoPreenchimentoComponent,
    RecusasDoCampoComponent,
  ],
  providers: [
    PreenchimentoDasVagasDaRetificacao,
    RegrasDeDistribuicaoDoDocumento,
    CatalogoDasRegrasDoPreenchimento,
  ],
  templateUrl: './preenchimento-das-vagas-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreenchimentoDasVagasDaRetificacaoComponent {
  protected readonly normalizarLinhasDoQuadro = normalizarLinhasDoQuadro;
  readonly regraAlterada = output<'ocupacao' | 'quadro' | 'momento'>();
  readonly recusas = input<readonly RecusaOrdenada[]>([]);
  protected alterarRegra(
    parte: 'ocupacao' | 'quadro' | 'momento',
    regra: RegraEscolhida | null,
  ): void {
    if (this.escolha.escolher(parte, regra)) this.regraAlterada.emit(parte);
  }
  protected readonly grupos = computed(() =>
    recusasPorGrupoDoPreenchimento(this.recusas(), {
      regras: this.escolha.conjunto().length > 0 && this.situacao() === 'pronta',
      bloco: this.escolha.bloco() !== null,
      ordem: this.escolha.bloco()?.ordemDeOcupacao?.length ?? 0,
      quadro: this.escolha.bloco()?.quadroDeRemanejamento?.length ?? 0,
    }),
  );
  protected readonly linhasDaOrdem = computed(() =>
    Object.fromEntries(this.grupos().linhasDaOrdem),
  );
  protected readonly linhasDoQuadro = computed(() =>
    Object.fromEntries(this.grupos().linhasDoQuadro),
  );
  protected readonly escolha = inject(PreenchimentoDasVagasDaRetificacao);
  protected readonly distribuicao = inject(RegrasDeDistribuicaoDoDocumento);
  private readonly catalogo = inject(CatalogoDasRegrasDoPreenchimento);
  private readonly injetor = inject(Injector);
  private readonly destruicao = inject(DestroyRef);
  private modalidadesSolicitadas = false;
  protected readonly rotulos = signal<Record<string, string>>({});
  protected readonly situacao = computed(() => {
    const estados = [this.catalogo.situacao(), this.distribuicao.situacao()];
    return estados.includes('falhou')
      ? 'falhou'
      : estados.includes('carregando')
        ? 'carregando'
        : 'pronta';
  });

  constructor() {
    effect(() => {
      const vazio = this.escolha.conjunto().length === 0;
      if (!vazio)
        untracked(() => {
          this.catalogo.carregar();
          this.carregarModalidades();
        });
    });
  }

  private carregarModalidades(): void {
    if (this.modalidadesSolicitadas) return;
    this.modalidadesSolicitadas = true;
    const api = this.obterApi();
    if (!api) return;
    coletarPaginas((cursor) => api.listar({ cursor }))
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe({
        next: (r) => {
          if (isApiOk(r)) this.rotulos.set(rotulosDasModalidades(r.data));
        },
        error: () => undefined,
      });
  }

  private obterApi(): ModalidadesApi | null {
    try {
      return this.injetor.get(ModalidadesApi);
    } catch {
      return null;
    }
  }

  protected tentarDeNovo(): void {
    if (this.catalogo.situacao() !== 'pronta') this.catalogo.carregar();
    if (this.distribuicao.situacao() !== 'pronta') this.distribuicao.tentarDeNovo();
  }
}
