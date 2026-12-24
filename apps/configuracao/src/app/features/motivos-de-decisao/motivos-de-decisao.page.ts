import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  fornecerVocabularioDeTiposDeDecisao,
  VOCABULARIO_DE_TIPOS_DE_DECISAO,
} from '@uniplus/shared-data/configuracao';
import {
  fornecerSubclassificacoesDosMotivos,
  MotivoDeDecisaoDto,
  SUBCLASSIFICACOES_DOS_MOTIVOS,
  TipoMotivoDeDecisaoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  FalhaDeLeituraDoCampoComponent,
  IndicadorDaLeituraDirective,
} from '@uniplus/shared-ui/components';
import { ConfirmacaoDeRemocaoComponent } from '../../shared/confirmacao-de-remocao';
import { EdicaoDosMotivosDeDecisao } from './edicao-dos-motivos-de-decisao';
import { MotivoDeDecisaoFormularioComponent } from './motivo-de-decisao-formulario.component';
import { MotivosDeDecisaoListaComponent } from './motivos-de-decisao-lista.component';
import { MotivosDeDecisaoStore } from './motivos-de-decisao.store';

@Component({
  selector: 'cfg-motivos-de-decisao-page',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    FalhaDeLeituraDoCampoComponent,
    IndicadorDaLeituraDirective,
    ConfirmacaoDeRemocaoComponent,
    MotivoDeDecisaoFormularioComponent,
    MotivosDeDecisaoListaComponent,
  ],
  providers: [
    MotivosDeDecisaoStore,
    EdicaoDosMotivosDeDecisao,
    fornecerSubclassificacoesDosMotivos(),
    fornecerVocabularioDeTiposDeDecisao(),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './motivos-de-decisao.page.html',
  host: { class: 'cfg-page' },
})
export class MotivosDeDecisaoPage {
  protected readonly store = inject(MotivosDeDecisaoStore);
  protected readonly edicao = inject(EdicaoDosMotivosDeDecisao);
  protected readonly vocabulario = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  private readonly subclassificacoes = inject(SUBCLASSIFICACOES_DOS_MOTIVOS);

  /** O filtro vale para a análise documental, sozinha ou entre todos os tipos. */
  protected readonly filtroDeSubclassificacao = computed(() => {
    const tipo = this.store.tipo();
    const cabe = tipo === '' || tipo === TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL;
    return cabe
      ? this.subclassificacoes.doTipo(TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL)
      : null;
  });
  protected readonly leituraDoFiltro = acompanharLeitura({
    falha: computed(() => this.filtroDeSubclassificacao()?.erro() ?? null),
    pendente: computed(() => this.filtroDeSubclassificacao()?.carregando() ?? false),
    recarregar: () => this.filtroDeSubclassificacao()?.recarregar(),
    destino: () => document.getElementById('cfg-motivos-subclassificacao'),
    assunto: 'as subclassificações',
  });
  /** O que a lista mostra, para o título, o anúncio e a lista vazia; vazio sem nenhum filtro. */
  protected readonly filtros = computed(() => {
    const tipo = this.store.tipo();
    const subclassificacao = this.store.subclassificacao();
    return [
      tipo && this.vocabulario.rotulo()(tipo),
      subclassificacao &&
        this.subclassificacoes.rotulo(
          TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL,
          subclassificacao,
        ),
    ]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly mostraSubclassificacao = computed(
    () => !this.store.tipo() || this.subclassificacoes.doTipo(this.store.tipo()) !== null,
  );
  protected readonly rotuloDaSubclassificacao = (motivo: MotivoDeDecisaoDto): string =>
    this.subclassificacoes.rotulo(motivo.tipo.codigo, motivo.subclassificacao ?? '');
  protected readonly leituraDosTipos = acompanharLeitura({
    falha: this.vocabulario.erro,
    pendente: this.vocabulario.carregando,
    recarregar: () => this.vocabulario.recarregar(),
    destino: () => document.getElementById('cfg-motivos-tipo'),
    assunto: 'os tipos de decisão',
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.store.mensagemDeErro,
    pendente: this.store.carregando,
    indisponivel: this.edicao.gravando,
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById('cfg-motivos-de-decisao-list-title'),
  });

  constructor() {
    this.vocabulario.carregar();
    this.subclassificacoes.carregar();
  }

  protected escolherTipo(evento: Event): void {
    this.edicao.abandonarPendencias();
    this.store.escolherTipo((evento.target as HTMLSelectElement).value);
  }

  protected escolherSubclassificacao(evento: Event): void {
    this.edicao.abandonarPendencias();
    this.store.escolherSubclassificacao((evento.target as HTMLSelectElement).value);
  }

  protected alternarDesativados(evento: Event): void {
    this.edicao.abandonarPendencias();
    this.store.alternarDesativados((evento.target as HTMLInputElement).checked);
  }
}
