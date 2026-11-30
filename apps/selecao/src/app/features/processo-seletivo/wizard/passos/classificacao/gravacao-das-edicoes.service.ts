import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { Injectable, inject, signal } from '@angular/core';
import { ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import type { ResultadoGravacaoComInconclusiva } from '../../shared/gravacao/resultado-da-gravacao';
import { DADO_DAS_EDICOES_DO_ENEM, comoOpcoesDasEdicoes } from './edicoes-do-enem';

@Injectable()
export class GravacaoDasEdicoes {
  private readonly gravacaoDoProcesso = inject(GravacaoDoProcesso, { optional: true });
  private pendentes: { edicoes: readonly string[]; maximo: number | null } | null = null;

  constructor() {
    this.gravacaoDoProcesso?.gravacaoConfirmadaNaRepeticao
      .pipe(takeUntilDestroyed())
      .subscribe(({ recurso }) => {
        if (recurso === 'opcoesDeclaradas' && this.pendentes) {
          this.limpar();
          this.registrarAceitas(this.pendentes.edicoes, this.pendentes.maximo);
        }
      });
  }

  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly i18n = inject(ProblemI18nService);
  readonly gravando = signal(false);
  readonly recusasDosAnos = signal<ReadonlyMap<number, readonly string[]>>(new Map());
  readonly recusasDoMaximo = signal<readonly string[]>([]);
  readonly recusasGerais = signal<readonly string[]>([]);
  readonly sucesso = signal(false);

  async gravar(): Promise<void> {
    const processoId = this.store.processoSeletivoId();
    if (this.gravando() || processoId === null || !this.store.classificacao.baseadaEmEnemGravada())
      return;
    this.gravando.set(true);
    this.limpar();
    try {
      await this.releitura.gravando(() => this.enviar(processoId));
    } finally {
      this.gravando.set(false);
    }
  }

  private async enviar(processoId: string): Promise<void> {
    const geracao = this.store.geracao();
    const { edicoesEnem, quantidadeMaximaDeEdicoesEnem } = this.store.draft().classificacao;
    if (!this.gravacaoDoProcesso?.gravacaoSemResposta())
      this.pendentes = { edicoes: [...edicoesEnem], maximo: quantidadeMaximaDeEdicoesEnem };
    const resposta = await this.cadastro.definirOpcoesDeclaradas(
      processoId,
      DADO_DAS_EDICOES_DO_ENEM,
      corpoDasEdicoes(edicoesEnem, quantidadeMaximaDeEdicoesEnem),
    );
    if (geracao !== this.store.geracao()) return;
    this.registrarResposta(resposta, edicoesEnem, quantidadeMaximaDeEdicoesEnem);
  }

  private registrarResposta(
    resposta: ResultadoGravacaoComInconclusiva,
    edicoes: readonly string[],
    maximo: number | null,
  ): void {
    this.releitura.descartarLeiturasEmCurso();
    if (resposta.ok) return this.registrarAceitas(edicoes, maximo);
    if (resposta.inconclusiva) this.store.classificacao.edicoesGravadas.set(null);
    this.distribuir(resposta.problem);
  }

  private registrarAceitas(edicoes: readonly string[], maximo: number | null): void {
    this.store.classificacao.edicoesGravadas.set(edicoes);
    this.store.classificacao.quantidadeMaximaDeEdicoesGravada.set(maximo);
    this.sucesso.set(true);
  }

  limpar(): void {
    this.sucesso.set(false);
    this.recusasDosAnos.set(new Map());
    this.recusasDoMaximo.set([]);
    this.recusasGerais.set([]);
  }

  private distribuir(problema: ProblemDetails): void {
    const erros = problema.errors ?? [];
    const { porAno, maximo, gerais } = separarRecusas(erros);
    this.recusasDosAnos.set(porAno);
    this.recusasDoMaximo.set(maximo);
    this.recusasGerais.set(
      erros.length ? gerais : [problema.detail ?? this.i18n.resolve(problema).title],
    );
  }
}

function separarRecusas(erros: NonNullable<ProblemDetails['errors']>) {
  const porAno = new Map<number, string[]>();
  const maximo: string[] = [];
  const gerais: string[] = [];
  for (const erro of erros) {
    const indice = /^opcoes\[(\d+)\]\.codigo$/i.exec(erro.field ?? '');
    if (indice) {
      const posicao = Number(indice[1]);
      porAno.set(posicao, [...(porAno.get(posicao) ?? []), erro.message]);
    } else if (/^quantidadeMaximaDeEscolhas$/i.test(erro.field ?? '')) maximo.push(erro.message);
    else gerais.push(erro.message);
  }
  return { porAno, maximo, gerais };
}

function corpoDasEdicoes(edicoes: readonly string[], maximo: number | null) {
  return { opcoes: comoOpcoesDasEdicoes(edicoes), quantidadeMaximaDeEscolhas: maximo };
}
