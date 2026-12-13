import {
  DOCUMENTO_SEM_NOME_INFORMADO,
  nomeCompletoDaExigencia,
  nomeDaExigencia,
} from './nome-da-exigencia';
import { AVISO_DO_ARQUIVO_RETIRADO } from './textos-das-exigencias';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { mudancasDasExigencias } from './mudancas-das-exigencias';

@Component({
  selector: 'sel-resumo-das-exigencias-alteradas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div aria-live="polite" aria-atomic="true">
      <p><strong>Documentos exigidos</strong></p>
      @if (itens().length) {
        <ul class="u-list">
          @for (item of itens(); track item.estado + item.chave) {
            <li class="quebra-palavra-longa">{{ item.estado }}: {{ item.documento }}</li>
          }
        </ul>
        @if (haRetiradas()) {
          <p>
            {{ avisoDoArquivoRetirado }}
          </p>
        }
      } @else {
        <p>Nenhum documento exigido muda.</p>
      }
    </div>
  `,
})
export class ResumoDasExigenciasAlteradasComponent {
  protected readonly avisoDoArquivoRetirado = AVISO_DO_ARQUIVO_RETIRADO;
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly catalogo = inject(CatalogoDeDocumentos);
  private readonly mudancas = computed(() => {
    const base = this.edicao.base();
    return base
      ? mudancasDasExigencias(base.documento, this.edicao.alteracoesDasExigencias())
      : null;
  });
  protected readonly haRetiradas = computed(() => !!this.mudancas()?.retiradas.length);
  protected readonly itens = computed(() => {
    const mudancas = this.mudancas();
    if (!mudancas) return [];
    return [
      ...mudancas.incluidas.map((item) => this.descrever(item, 'Incluído')),
      ...mudancas.retiradas.map((item) => this.descrever(item, 'Retirado')),
      ...mudancas.restauradas.map((item) => this.descrever(item, 'Restaurado')),
    ];
  });
  private descrever(item: import('./mudancas-das-exigencias').MudancaDaExigencia, estado: string) {
    return {
      chave: item.chave,
      estado,
      documento: this.nomeDoDocumento(item),
    };
  }
  private nomeDoDocumento(item: import('./mudancas-das-exigencias').MudancaDaExigencia): string {
    const contexto = this.edicao.contextoDoNomeDasExigencias();
    const exigencia = contexto.exigencias.find(({ chave }) => chave === item.chave);
    return exigencia
      ? nomeCompletoDaExigencia(
          nomeDaExigencia(exigencia, this.catalogo.tiposDocumento(), contexto),
        )
      : DOCUMENTO_SEM_NOME_INFORMADO;
  }
}
