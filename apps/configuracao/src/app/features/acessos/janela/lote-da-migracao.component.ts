import { ResultadoDaMigracao } from '@uniplus/shared-data/autorizacao';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { ItemDaJanelaDto, JanelaDeMigracaoDto } from '@uniplus/shared-data/autorizacao';
import { AlertComponent, SpinnerComponent } from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { EscritaDoPerfil } from '../versoes/escrita-do-perfil';
import { EscolhaDaDecisaoComponent } from './escolha-da-decisao.component';
import { ExclusaoDialogComponent } from './exclusao-dialog.component';
import { focarQuandoAparecer } from './foco-do-erro';
import { semDecisao, type ItensDaJanela } from './itens-da-janela';
import { LoteDaMigracao } from './lote-da-migracao';
import { orientacaoDaPropria, type OrientacaoDaPropria } from './rotulos-da-janela';
import { TabelaDaJanelaComponent } from './tabela-da-janela.component';

const ID_DO_ERRO = 'cfg-lote-erro';

/** O lote da gestão de acessos: migrar ou recusar cada concessão da versão anterior e enviar a lista inteira. */
@Component({
  selector: 'cfg-lote-da-migracao',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    AlertComponent,
    EscolhaDaDecisaoComponent,
    ExclusaoDialogComponent,
    SpinnerComponent,
    TabelaDaJanelaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lote-da-migracao.component.html',
})
export class LoteDaMigracaoComponent {
  protected readonly ResultadoDaMigracao = ResultadoDaMigracao;
  readonly janela = input.required<JanelaDeMigracaoDto>();
  readonly itens = input.required<ItensDaJanela>();
  readonly nomeDoEscopo = input.required<(item: ItemDaJanelaDto) => string>();
  /** A pessoa tem a permissão da gestão de acessos. */
  readonly podeDecidir = input.required<boolean>();

  protected readonly lote = inject(LoteDaMigracao);
  protected readonly gravando = inject(EscritaDoPerfil).gravando;
  protected readonly idDoErro = ID_DO_ERRO;
  protected readonly faltam = computed(() =>
    semDecisao(this.itens().aguardandoDecisao, this.lote.decisoes()),
  );
  /** As concessões do leitor, agrupadas pela orientação de quem as decide. */
  protected readonly proprias = computed(() => {
    const grupos = new Map<OrientacaoDaPropria, ItemDaJanelaDto[]>();
    for (const item of this.itens().proprias) {
      const orientacao = orientacaoDaPropria(item.situacao.codigo);
      grupos.set(orientacao, [...(grupos.get(orientacao) ?? []), item]);
    }
    return [...grupos].map(([orientacao, itens]) => ({ orientacao, itens }));
  });
  /** O lote tem o que enviar: decisões de outras pessoas ou, só, concessões suas a reter. */
  protected readonly enviavel = computed(
    () => this.itens().aguardandoDecisao.length > 0 || this.itens().proprias.length > 0,
  );
  protected readonly decidiveis = computed(
    () => this.podeDecidir() && !this.janela().decisoesEnviadas && this.enviavel(),
  );

  constructor() {
    focarQuandoAparecer(this.lote.erro, ID_DO_ERRO);
  }

  protected enviar(): void {
    this.lote.pedirEnvio(this.janela().perfilId, this.itens().aguardandoDecisao);
  }

  protected confirmarExclusao(): void {
    void this.lote.confirmarExclusao(this.janela().perfilId, this.itens().aguardandoDecisao);
  }
}
