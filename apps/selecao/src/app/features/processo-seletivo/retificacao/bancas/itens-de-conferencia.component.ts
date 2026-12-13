import { entradasInvalidasDoComponente } from '../entradas-invalidas-do-componente';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import type { ReservasDeChaves } from '../../wizard/documento/chaves-tomadas';
import {
  alterarItemDeConferencia,
  incluirItemDeConferencia,
  reordenarItemDeConferencia,
  retirarItemDeConferencia,
} from '../../wizard/documento/edicoes/conferencia.edicao';
import { focarAposRenderizar } from '../../wizard/shared/foco-apos-renderizar';
import { ModalidadesDaConvocacaoComponent } from './modalidades-da-convocacao.component';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { identidadeDoItem } from './recusas-dos-itens-de-conferencia';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';

type Banca = DocumentoDaConfiguracaoBanca;
type Edicao = (banca: Banca) => Banca;

@Component({
  selector: 'sel-itens-de-conferencia',
  imports: [ModalidadesDaConvocacaoComponent, RecusasDoCampoComponent],
  templateUrl: './itens-de-conferencia.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItensDeConferenciaComponent {
  readonly banca = input.required<Banca>();
  readonly documento = input.required<DocumentoDaConfiguracao>();
  readonly reservas = input<ReservasDeChaves | null>();
  readonly idBase = input.required<string>();
  readonly desabilitada = input(false);
  readonly recusasPorItem = input<ReadonlyMap<string, readonly RecusaOrdenada[]>>(new Map());
  readonly alterada = output<Edicao>();
  protected readonly novoTexto = signal('');
  protected readonly mensagem = signal('');
  private readonly injetor = inject(Injector);
  private readonly edicao = inject(RetificacaoEmEdicao, { optional: true });
  private readonly entradas = entradasInvalidasDoComponente(this.edicao?.entradasInvalidas);

  protected recusasDoItem(chave: string): readonly RecusaOrdenada[] {
    return this.recusasPorItem().get(identidadeDoItem(this.banca().chave, chave)) ?? [];
  }

  protected incluir(): void {
    if (this.desabilitada()) return;
    const texto = this.novoTexto().trim();
    if (!texto) {
      this.mensagem.set('Informe o texto do item.');
      this.entradas.marcar(`${this.idBase()}-novo`, this.mensagem());
      return;
    }
    const documento = this.documento();
    const reservas = this.reservas() ?? { original: documento, criadas: [] };
    this.alterada.emit((banca) => incluirItemDeConferencia(documento, banca, texto, reservas));
    this.novoTexto.set('');
    this.mensagem.set('');
    this.entradas.limpar(`${this.idBase()}-novo`);
  }

  protected texto(chave: string, texto: string): void {
    this.editar((banca) => alterarItemDeConferencia(banca, chave, { texto }));
  }

  protected modalidades(chave: string, valores: readonly string[]): void {
    this.editar((banca) =>
      alterarItemDeConferencia(banca, chave, {
        modalidadesDaConvocacao: valores.length ? [...valores] : undefined,
      }),
    );
  }

  protected retirar(chave: string): void {
    this.editar((banca) => retirarItemDeConferencia(banca, chave));
  }

  protected mover(chave: string, posicao: number): void {
    if (this.desabilitada()) return;
    this.editar((banca) => reordenarItemDeConferencia(banca, chave, posicao));
    focarAposRenderizar(this.injetor, `${this.idBase()}-texto-${chave}`);
  }

  protected definirNovoTexto(texto: string): void {
    if (this.desabilitada()) return;
    this.novoTexto.set(texto);
    if (texto.trim()) {
      this.mensagem.set('');
      this.entradas.limpar(`${this.idBase()}-novo`);
    }
  }

  private editar(edicao: Edicao): void {
    if (!this.desabilitada()) this.alterada.emit(edicao);
  }
}
