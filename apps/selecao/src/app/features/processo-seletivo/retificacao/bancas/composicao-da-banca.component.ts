import { lerInteiro } from '../../wizard/shared/ler-inteiro';
import { entradasInvalidasDoComponente } from '../entradas-invalidas-do-componente';
import { destinoDaRecusaDaBanca } from './destino-da-recusa-da-banca';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  DocumentoDaConfiguracaoBanca,
  FormaDeAtribuicaoAosAvaliadores,
} from '@uniplus/shared-data/selecao';
import { ModalidadesDaConvocacaoComponent } from './modalidades-da-convocacao.component';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import {
  definirFormaDeAtribuicaoAosAvaliadores,
  definirLimiteDeCadastrosPorAvaliador,
  definirModalidadesDaConvocacao,
  definirVicePresidente,
  trocarParaExato,
  trocarParaFaixa,
} from '../../wizard/documento/edicoes/composicao-da-banca.edicao';

type Banca = DocumentoDaConfiguracaoBanca;
type Edicao = (banca: Banca) => Banca;

@Component({
  selector: 'sel-composicao-da-banca',
  imports: [RecusasDoCampoComponent, ModalidadesDaConvocacaoComponent],
  templateUrl: './composicao-da-banca.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComposicaoDaBancaComponent {
  readonly banca = input.required<Banca>();
  readonly idBase = input.required<string>();
  readonly idIntegrantes = input<string>();
  readonly desabilitada = input(false);
  readonly recusas = input<readonly RecusaOrdenada[]>([]);
  readonly alterada = output<Edicao>();
  private readonly edicao = inject(RetificacaoEmEdicao, { optional: true });
  private readonly entradas = entradasInvalidasDoComponente(this.edicao?.entradasInvalidas);
  protected readonly erroExato = signal('');
  protected readonly erroLimite = signal('');
  protected readonly errosDaFaixa = signal({ minimo: '', maximo: '' });

  constructor() {
    effect(() => {
      if (this.banca().regraDeDeliberacao?.faixaDeIntegrantes) this.limparExato();
      else this.limparFaixa();
    });
  }

  protected editar(edicao: Edicao): void {
    if (!this.desabilitada()) this.alterada.emit(edicao);
  }

  protected escolherFaixa(): void {
    if (this.desabilitada()) return;
    const regra = this.banca().regraDeDeliberacao;
    const valor = regra?.integrantes ?? 1;
    this.limparExato();
    this.editar((banca) =>
      trocarParaFaixa(banca, regra?.faixaDeIntegrantes ?? { minimo: valor, maximo: valor }),
    );
  }

  protected escolherExato(): void {
    if (this.desabilitada()) return;
    const regra = this.banca().regraDeDeliberacao;
    this.limparFaixa();
    this.editar((banca) =>
      trocarParaExato(banca, regra?.integrantes ?? regra?.faixaDeIntegrantes?.minimo ?? 1),
    );
  }

  protected exato(valor: string): void {
    if (this.desabilitada()) return;
    const numero = lerInteiro(valor);
    const mensagem = Number.isNaN(numero) ? 'Informe um número inteiro válido.' : '';
    this.erroExato.set(mensagem);
    this.registrar('exato', mensagem);
    if (!mensagem) this.editar((banca) => trocarParaExato(banca, numero));
  }

  protected faixa(campo: 'minimo' | 'maximo', valor: string): void {
    if (this.desabilitada()) return;
    const numero = lerInteiro(valor);
    const mensagem = Number.isNaN(numero) ? 'Informe um número inteiro válido.' : '';
    this.errosDaFaixa.update((erros) => ({ ...erros, [campo]: mensagem }));
    this.registrar(campo, mensagem);
    if (mensagem) return;
    const faixa = this.banca().regraDeDeliberacao?.faixaDeIntegrantes ?? { minimo: 1, maximo: 1 };
    this.editar((banca) => trocarParaFaixa(banca, { ...faixa, [campo]: numero }));
  }

  protected vice(valor: boolean): void {
    this.editar((banca) => definirVicePresidente(banca, valor));
  }

  protected limite(valor: string): void {
    if (this.desabilitada()) return;
    const numero = valor === '' ? undefined : lerInteiro(valor);
    const resultado = definirLimiteDeCadastrosPorAvaliador(this.banca(), numero);
    this.erroLimite.set(resultado.motivo ?? '');
    this.registrar('limite', resultado.motivo ?? '');
    if (!resultado.motivo)
      this.editar((banca) => definirLimiteDeCadastrosPorAvaliador(banca, numero).banca);
  }

  private registrar(campo: string, mensagem: string): void {
    const id =
      campo === 'exato'
        ? (this.idIntegrantes() ?? `${this.idBase()}-exato`)
        : `${this.idBase()}-${campo}`;
    if (mensagem) this.entradas.marcar(id, mensagem);
    else this.entradas.limpar(id);
  }

  private limparExato(): void {
    this.registrar('exato', '');
    this.erroExato.set('');
  }

  private limparFaixa(): void {
    this.registrar('minimo', '');
    this.registrar('maximo', '');
    this.errosDaFaixa.set({ minimo: '', maximo: '' });
  }

  protected atribuicao(valor: string): void {
    const forma = valor as FormaDeAtribuicaoAosAvaliadores | '';
    this.editar((banca) => definirFormaDeAtribuicaoAosAvaliadores(banca, forma || undefined));
  }

  protected modalidadesAlteradas(valores: readonly string[]): void {
    this.editar((banca) =>
      definirModalidadesDaConvocacao(banca, valores.length ? valores : undefined),
    );
  }

  protected recusasDoCampo(
    campo: 'composicao' | 'limite' | 'modalidades',
  ): readonly RecusaOrdenada[] {
    return this.recusas().filter(
      (recusa) =>
        destinoDaRecusaDaBanca(recusa.codigo) === campo ||
        (campo === 'limite' && recusa.campo.includes('limiteDeCadastrosPorAvaliador')) ||
        (campo === 'modalidades' && recusa.campo.includes('modalidadesDaConvocacao')),
    );
  }
}
