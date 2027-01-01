import { AVISO_DO_ARQUIVO_RETIRADO } from './textos-das-exigencias';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { ExigenciasNovasDaRetificacaoComponent } from './exigencias-novas-da-retificacao.component';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { VersoesAnteriores } from './versoes-anteriores.service';
import { ListaDasExigenciasDaFaseComponent } from './lista-das-exigencias-da-fase.component';
import type { RecusaPorExigencia } from './recusas-por-exigencia';
import { RecusaDoCampoComponent, acompanharLeitura } from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-exigencias-da-retificacao',
  imports: [
    ListaDasExigenciasDaFaseComponent,
    ExigenciasNovasDaRetificacaoComponent,
    RecusaDoCampoComponent,
  ],
  templateUrl: './exigencias-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExigenciasDaRetificacaoComponent {
  protected readonly avisoDoArquivoRetirado = AVISO_DO_ARQUIVO_RETIRADO;
  protected readonly edicao = inject(RetificacaoEmEdicao);
  readonly recusas = input<readonly RecusaPorExigencia[]>([]);
  protected readonly recusasDaSecao = computed(() =>
    this.recusas()
      .filter((item) => !item.chaves.length)
      .map((item) => item.recusa),
  );
  protected readonly leitura = inject(LeituraDaVersaoVigente);
  protected readonly permissao = inject(PermissaoDeEnviarARetificacao);
  protected readonly versoes = inject(VersoesAnteriores);
  /** O botão fica na tela durante a nova leitura, para o foco do teclado não se perder. */
  protected readonly leituraDasVersoes = acompanharLeitura({
    falha: computed(() => {
      const versoes = this.versoes.estado();
      return versoes.estado === 'falha' ? versoes.mensagem : null;
    }),
    pendente: computed(() => this.versoes.estado().estado === 'lendo'),
    recarregar: () => void this.versoes.ler(),
    destino: () => document.getElementById('exigencias-da-retificacao-titulo'),
  });
  protected readonly catalogo = inject(CatalogoDeDocumentos);
  protected readonly aberta = signal(false);
  protected readonly retiradasAntes = computed(() => this.versoes.retiradasAntes().restauraveis);

  protected readonly identificacaoDoEditor = computed(() => ({
    base: this.edicao.base(),
    revisao: this.edicao.revisaoDaEdicao(),
  }));

  constructor() {
    effect(() => {
      if (this.recusas().length) untracked(() => this.abrirParaRecusa());
    });
    effect(() => {
      const aberta = this.aberta();
      const base = this.edicao.base();
      if (aberta && base) untracked(() => this.lerAoAbrir());
    });
  }

  private lerAoAbrir(): void {
    if (this.versoes.estado().estado === 'naoLido') void this.versoes.ler();
  }

  private abrirParaRecusa(): void {
    if (!this.aberta()) this.alternar();
  }

  protected alternar(): void {
    this.aberta.update((aberta) => !aberta);
  }
}
