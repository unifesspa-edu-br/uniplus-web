import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotasDoEnemApi, type LeiauteDoInepDto } from '@uniplus/shared-data/selecao';
import { catchError, EMPTY } from 'rxjs';
import {
  acompanharLeitura,
  DialogComponent,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { GravacaoDasEdicoes } from '../classificacao/gravacao-das-edicoes.service';
import {
  bloqueiosDasEdicoesDoEnem,
  IDS_DOS_MOTIVOS_DAS_EDICOES,
} from './razoes-das-edicoes-do-enem';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { focarAposRenderizar } from '../../shared/foco-apos-renderizar';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { MotivoDaIndisponibilidadeComponent } from '../../shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import {
  anoDaEdicao,
  comEdicao,
  edicoesPorGravar,
  rotuloDaEdicao,
} from '../classificacao/edicoes-do-enem';

/**
 * As edições do ENEM e a quantidade máxima que o processo aceita na inscrição.
 */
@Component({
  selector: 'sel-edicoes-do-enem',
  templateUrl: './edicoes-do-enem.component.html',
  imports: [DialogComponent, FalhaDeLeituraComponent, MotivoDaIndisponibilidadeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class EdicoesDoEnemComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  private readonly injector = inject(Injector);
  private readonly api = inject(NotasDoEnemApi);
  private readonly aoDestruir = inject(DestroyRef);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly catalogo = signal<
    { estado: 'carregando' | 'falha' } | { estado: 'lido'; dados: readonly LeiauteDoInepDto[] }
  >({ estado: 'carregando' });
  protected readonly acompanhamentoDoCatalogo = acompanharLeitura({
    falha: computed(() =>
      this.catalogo().estado === 'falha'
        ? 'Não foi possível carregar os leiautes de retorno.'
        : null,
    ),
    pendente: computed(() => this.catalogo().estado === 'carregando'),
    recarregar: () => this.carregarLeiautes(),
    destino: () => this.elemento.nativeElement.querySelector<HTMLElement>('#f-edicao-enem'),
  });
  protected readonly gravacao = inject(GravacaoDasEdicoes);
  private readonly parada = paradaDaEdicaoDoPasso();
  protected readonly idsDosMotivos = IDS_DOS_MOTIVOS_DAS_EDICOES;
  protected readonly classificacaoBaseadaEmEnemNaoGravada = computed(
    () => !this.store.classificacao.baseadaEmEnemGravada(),
  );
  protected readonly bloqueios = bloqueiosDasEdicoesDoEnem({
    edicaoParada: razaoDaEdicaoParada(this.parada.parada, this.parada.idDoMotivo),
    gravando: () => this.gravacao.gravando(),
    catalogoIndisponivel: () => this.catalogo().estado !== 'lido',
    classificacaoNaoGravada: this.classificacaoBaseadaEmEnemNaoGravada,
  });
  protected readonly textoDaAcaoEmAndamento = TEXTO_DA_ACAO_EM_ANDAMENTO;
  protected readonly confirmacaoVisivel = signal(false);

  /** O passo recusou a lista vazia: o campo do ano é marcado como inválido. */
  readonly invalido = input(false);

  protected readonly idDoCampo = 'f-edicao-enem';
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly rotuloDaEdicao = rotuloDaEdicao;
  protected readonly edicoes = computed(() => this.store.draft().classificacao.edicoesEnem);
  /** A lista difere da que o servidor tem; só para consulta não há gravação a avisar. */
  protected readonly edicoesPorGravar = computed(
    () =>
      this.store.edicaoPermitida() &&
      (edicoesPorGravar(this.store.draft(), this.store.classificacao.edicoesGravadas()) ||
        this.store.draft().classificacao.quantidadeMaximaDeEdicoesEnem !==
          this.store.classificacao.quantidadeMaximaDeEdicoesGravada()),
  );
  protected readonly anoDaNovaEdicao = signal('');
  protected readonly recusaDoAno = signal<string | null>(null);

  protected readonly campoInvalido = computed(() => this.recusaDoAno() !== null || this.invalido());

  constructor() {
    this.carregarLeiautes();
  }

  protected carregarLeiautes(): void {
    this.catalogo.set({ estado: 'carregando' });
    this.api
      .listarLeiautes('RETORNO')
      .pipe(
        takeUntilDestroyed(this.aoDestruir),
        catchError(() => this.falhaAoCarregar()),
      )
      .subscribe((resultado) => {
        this.catalogo.set(
          resultado.ok ? { estado: 'lido', dados: resultado.data } : { estado: 'falha' },
        );
      });
  }

  private falhaAoCarregar() {
    this.catalogo.set({ estado: 'falha' });
    return EMPTY;
  }

  protected alterarMaximo(valor: string): void {
    this.store.patchObjectSection('classificacao', {
      quantidadeMaximaDeEdicoesEnem: valor === '' ? null : Number(valor),
    });
    this.gravacao.limpar();
  }

  protected pedirConfirmacao(): void {
    if (this.bloqueios.gravar.bloqueado()) return;
    this.confirmacaoVisivel.set(true);
  }

  protected async confirmar(): Promise<void> {
    this.confirmacaoVisivel.set(false);
    if (this.bloqueios.gravar.bloqueado()) return;
    await this.gravacao.gravar();
    if (this.gravacao.recusasDosAnos().size) {
      const indice = this.gravacao.recusasDosAnos().keys().next().value;
      focarAposRenderizar(this.injector, `edicao-recusada-${indice}`);
    } else if (this.gravacao.recusasDoMaximo().length)
      focarAposRenderizar(this.injector, 'f-maximo-edicoes');
    else if (this.gravacao.recusasGerais().length)
      focarAposRenderizar(this.injector, 'edicoes-recusas-gerais');
  }

  protected acrescentar(): void {
    if (this.bloqueios.acrescentar.bloqueado()) return;
    const catalogo = this.catalogo();
    if (catalogo.estado !== 'lido') return;
    const lido = anoDaEdicao(this.anoDaNovaEdicao(), this.edicoes(), catalogo.dados);
    if ('recusa' in lido) {
      this.recusaDoAno.set(lido.recusa);
      return;
    }
    this.incluirEdicao(lido.ano);
  }

  private incluirEdicao(ano: string): void {
    this.store.patchObjectSection('classificacao', {
      edicoesEnem: comEdicao(this.edicoes(), ano),
    });
    this.anoDaNovaEdicao.set('');
    this.recusaDoAno.set(null);
    this.store.classificacao.recusaDasEdicoesDoEnem.set(null);
    this.gravacao.limpar();
  }

  protected remover(ano: string): void {
    if (this.bloqueios.campos.bloqueado()) return;
    this.store.patchObjectSection('classificacao', {
      edicoesEnem: this.edicoes().filter((e) => e !== ano),
    });
    this.store.classificacao.recusaDasEdicoesDoEnem.set(null);
    this.gravacao.limpar();
    focarAposRenderizar(this.injector, this.idDoCampo);
  }
}
