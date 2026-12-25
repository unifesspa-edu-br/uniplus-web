import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import {
  ProblemI18nService,
  comRecusaDePermissaoTratadaNaChamada,
} from '@uniplus/shared-core/http';
import {
  ComposicaoDasBancasApi,
  type ComposicaoDaBancaDto,
  type DesignacaoDaComposicaoDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';
import { SelectComponent, SpinnerComponent } from '@uniplus/shared-ui/components';
import { catchError, map, of, startWith, switchMap, type Observable } from 'rxjs';

import {
  PESSOA_SEM_NOME,
  estaDesignada,
  estaEmMontagem,
  integrantesEmOrdem,
} from '../situacao-da-composicao';
import { AJUDA_DE_TRAZER, FALTAM_OS_NOMES, SEM_QUEM_TRAZER } from './textos-do-cadastro';

/** Uma banca da análise de onde se pode trazer os integrantes. */
export interface OrigemDosIntegrantes {
  readonly bancaId: string;
  readonly nome: string;
}

type Leitura =
  | { readonly estado: 'sem-origem' | 'lendo'; readonly bancaId: string }
  | { readonly estado: 'falha'; readonly bancaId: string; readonly mensagem: string }
  | { readonly estado: 'lida'; readonly bancaId: string; readonly linhas: readonly string[] };

/**
 * O critério da API na cópia: quem está em montagem e quem foi designado e ainda não terminou. O
 * instante é o da consulta, do servidor: o relógio do computador pode estar errado.
 */
function vaiParaABancaNova(designacao: DesignacaoDaComposicaoDto, consultadaEm: string): boolean {
  if (estaEmMontagem(designacao)) return true;
  const { vigenteAte } = designacao;
  const terminou = vigenteAte !== null && Date.parse(vigenteAte) <= Date.parse(consultadaEm);
  return estaDesignada(designacao) && !terminou;
}

function linhasDe(composicao: ComposicaoDaBancaDto): readonly string[] {
  return integrantesEmOrdem(composicao)
    .filter((designacao) => vaiParaABancaNova(designacao, composicao.consultadaEm))
    .map(({ nome, funcao, titularidade }) =>
      [nome ?? PESSOA_SEM_NOME, funcao.rotulo, titularidade.rotulo].join(' — '),
    );
}

/** Escolhe de qual banca trazer os integrantes e mostra quem vem, antes de gravar. */
@Component({
  selector: 'sel-trazer-integrantes',
  imports: [ReactiveFormsModule, SelectComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trazer-integrantes.component.html',
})
export class TrazerIntegrantesComponent {
  /** A análise: o `bancaId` é o da banca que o edital declara. */
  readonly analise = input.required<LocalDaBanca>();
  readonly origens = input.required<readonly OrigemDosIntegrantes[]>();
  readonly controle = input.required<FormControl<string>>();
  /** A pessoa já tentou gravar. */
  readonly conferido = input.required<boolean>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly i18n = inject(ProblemI18nService);
  private readonly tentativa = signal(0);

  private readonly escolhida = toSignal(
    toObservable(this.controle).pipe(
      switchMap((controle) => controle.valueChanges.pipe(startWith(controle.value))),
    ),
    { initialValue: '' },
  );
  private readonly pedida = computed(() => ({
    bancaId: this.escolhida(),
    tentativa: this.tentativa(),
  }));
  protected readonly leitura = toSignal(
    toObservable(this.pedida).pipe(switchMap(({ bancaId }) => this.ler(bancaId))),
    { initialValue: { estado: 'sem-origem', bancaId: '' } as Leitura },
  );

  /** Falso enquanto os nomes da banca escolhida não estão na tela. */
  readonly pronto = computed(() => {
    const { estado, bancaId } = this.leitura();
    return this.escolhida() === '' || (estado === 'lida' && bancaId === this.escolhida());
  });

  protected readonly opcoes = computed(() => [
    { value: '', label: 'Nenhuma banca' },
    ...this.origens().map(({ bancaId, nome }) => ({ value: bancaId, label: nome })),
  ]);
  protected readonly erro = computed(() =>
    this.conferido() && !this.pronto() ? FALTAM_OS_NOMES : '',
  );
  protected readonly ajuda = AJUDA_DE_TRAZER;
  protected readonly textoSemQuemTrazer = SEM_QUEM_TRAZER;

  protected tentarDeNovo(): void {
    this.tentativa.update((tentativa) => tentativa + 1);
  }

  private ler(bancaId: string): Observable<Leitura> {
    if (bancaId === '') return of({ estado: 'sem-origem', bancaId });
    const local = { ...this.analise(), bancaId };
    const semResposta = () => this.falha(bancaId, this.i18n.semResposta().title);
    return this.api.obterComposicao(local, comRecusaDePermissaoTratadaNaChamada()).pipe(
      map((resultado): Leitura => {
        if (!resultado.ok) {
          return this.falha(bancaId, this.i18n.resolve(resultado.problem).title);
        }
        return { estado: 'lida', bancaId, linhas: linhasDe(resultado.data) };
      }),
      catchError(() => of(semResposta())),
      startWith<Leitura>({ estado: 'lendo', bancaId }),
    );
  }

  private falha(bancaId: string, mensagem: string): Leitura {
    return { estado: 'falha', bancaId, mensagem };
  }
}
