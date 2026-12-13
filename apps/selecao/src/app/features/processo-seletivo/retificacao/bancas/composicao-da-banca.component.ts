import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { coletarPaginas, isApiOk } from '@uniplus/shared-core/http';
import { ModalidadesApi, type ModalidadeDto } from '@uniplus/shared-data/configuracao';
import type {
  DocumentoDaConfiguracaoBanca,
  FormaDeAtribuicaoAosAvaliadores,
} from '@uniplus/shared-data/selecao';
import { focarAposRenderizar } from '../../wizard/shared/foco-apos-renderizar';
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
  imports: [RecusasDoCampoComponent],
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
  protected readonly modalidades = signal<readonly ModalidadeDto[]>([]);
  protected readonly falha = signal(false);
  protected readonly erroLimite = signal('');
  private readonly injetor = inject(Injector);
  private readonly destruicao = inject(DestroyRef);

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.falha.set(false);
    const api = this.obterApi();
    if (!api) {
      this.falha.set(true);
      return;
    }
    coletarPaginas((cursor) => api.listar({ cursor }))
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe({
        next: (resultado) =>
          isApiOk(resultado) ? this.modalidades.set(resultado.data) : this.falha.set(true),
        error: () => this.falha.set(true),
      });
  }

  private obterApi(): ModalidadesApi | null {
    try {
      return this.injetor.get(ModalidadesApi);
    } catch {
      return null;
    }
  }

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
    this.editar((banca) =>
      trocarParaExato(banca, regra?.integrantes ?? regra?.faixaDeIntegrantes?.minimo ?? 1),
    );
  }

  protected exato(valor: string): void {
    if (/^\d+$/.test(valor) && Number.isSafeInteger(Number(valor)))
      this.editar((banca) => trocarParaExato(banca, Number(valor)));
  }

  protected faixa(campo: 'minimo' | 'maximo', valor: string): void {
    if (!/^\d+$/.test(valor) || !Number.isSafeInteger(Number(valor))) return;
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
    if (!resultado.motivo)
      this.editar((banca) => definirLimiteDeCadastrosPorAvaliador(banca, numero).banca);
  }

  protected atribuicao(valor: string): void {
    const forma = valor as FormaDeAtribuicaoAosAvaliadores | '';
    this.editar((banca) => definirFormaDeAtribuicaoAosAvaliadores(banca, forma || undefined));
  }

  protected modalidade(codigo: string, marcada: boolean): void {
    if (this.desabilitada()) return;
    const atuais = this.banca().modalidadesDaConvocacao ?? [];
    const novas = marcada ? [...atuais, codigo] : atuais.filter((atual) => atual !== codigo);
    this.editar((banca) => definirModalidadesDaConvocacao(banca, novas.length ? novas : undefined));
    const sufixo = marcada ? 'modalidade-escolhida' : 'modalidade';
    focarAposRenderizar(this.injetor, `${this.idBase()}-${sufixo}-${codigo}`);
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
