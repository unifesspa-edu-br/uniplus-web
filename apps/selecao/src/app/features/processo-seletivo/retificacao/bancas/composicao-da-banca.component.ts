import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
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
  protected readonly erroLimite = signal('');
  protected readonly errosDaFaixa = signal({ minimo: '', maximo: '' });

  protected editar(edicao: Edicao): void {
    if (!this.desabilitada()) this.alterada.emit(edicao);
  }

  protected escolherFaixa(): void {
    const regra = this.banca().regraDeDeliberacao;
    const valor = regra?.integrantes ?? 1;
    this.editar((banca) =>
      trocarParaFaixa(banca, regra?.faixaDeIntegrantes ?? { minimo: valor, maximo: valor }),
    );
  }

  protected escolherExato(): void {
    const regra = this.banca().regraDeDeliberacao;
    this.limparFaixa();
    this.editar((banca) =>
      trocarParaExato(banca, regra?.integrantes ?? regra?.faixaDeIntegrantes?.minimo ?? 1),
    );
  }

  protected exato(valor: string): void {
    if (/^\d+$/.test(valor) && Number.isSafeInteger(Number(valor)))
      this.editar((banca) => trocarParaExato(banca, Number(valor)));
  }

  protected faixa(campo: 'minimo' | 'maximo', valor: string): void {
    if (this.desabilitada()) return;
    const mensagem =
      /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor))
        ? ''
        : 'Informe um número inteiro válido.';
    this.errosDaFaixa.update((erros) => ({ ...erros, [campo]: mensagem }));
    this.registrar(campo, mensagem);
    if (mensagem) return;
    const faixa = this.banca().regraDeDeliberacao?.faixaDeIntegrantes ?? { minimo: 1, maximo: 1 };
    this.editar((banca) => trocarParaFaixa(banca, { ...faixa, [campo]: Number(valor) }));
  }

  protected vice(valor: boolean): void {
    this.editar((banca) => definirVicePresidente(banca, valor));
  }

  protected limite(valor: string): void {
    if (this.desabilitada()) return;
    const numero = valor === '' ? undefined : /^\d+$/.test(valor) ? Number(valor) : NaN;
    const resultado = definirLimiteDeCadastrosPorAvaliador(this.banca(), numero);
    this.erroLimite.set(resultado.motivo ?? '');
    this.registrar('limite', resultado.motivo ?? '');
    if (!resultado.motivo)
      this.editar((banca) => definirLimiteDeCadastrosPorAvaliador(banca, numero).banca);
  }

  private registrar(campo: string, mensagem: string): void {
    const entradas = this.edicao?.entradasInvalidas;
    const id = `${this.idBase()}-${campo}`;
    if (mensagem) entradas?.marcar(id, mensagem);
    else entradas?.limpar(id);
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

  protected recusasDoCampo(campo: 'composicao' | 'limite'): readonly RecusaOrdenada[] {
    return this.recusas().filter((recusa) =>
      campo === 'limite'
        ? recusa.codigo === 'banca.limite_de_cadastros_invalido' ||
          recusa.campo.includes('limiteDeCadastrosPorAvaliador')
        : [
            'banca.faixa_de_integrantes_invalida',
            'banca.integrantes_exatos_com_faixa',
            'banca.faixa_exige_ato_individual_sem_votacao',
          ].includes(recusa.codigo),
    );
  }
}
