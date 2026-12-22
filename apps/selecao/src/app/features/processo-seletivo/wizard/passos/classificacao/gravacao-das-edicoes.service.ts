import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Injectable, inject, signal } from '@angular/core';
import {
  distribuirCausas,
  ehFalhaDoServidor,
  motivoDaRecusa,
  ProblemI18nService,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import type { ErroDoPasso, ValidacaoDoPasso } from '../../processo-seletivo.models';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { gravarNoPasso, RESPOSTA_DESCARTADA } from '../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { resumoDaGravacaoRecusada } from '../../shared/recusas/texto-da-recusa-no-resumo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import type { ResultadoGravacaoComInconclusiva } from '../../shared/gravacao/resultado-da-gravacao';
import { DADO_DAS_EDICOES_DO_ENEM, comoOpcoesDasEdicoes, rotuloDaEdicao } from './edicoes-do-enem';

@Injectable()
export class GravacaoDasEdicoes {
  private readonly gravacaoDoProcesso = inject(GravacaoDoProcesso, { optional: true });
  private pendentes: { edicoes: readonly string[]; maximo: number | null } | null = null;
  private recusaNaCaixa: ErroDoPasso | null = null;

  constructor() {
    this.acompanharRepeticaoAceita();
    this.acompanharRepeticaoRecusada();
  }

  private acompanharRepeticaoAceita(): void {
    this.gravacaoDoProcesso?.gravacaoConfirmadaNaRepeticao
      .pipe(takeUntilDestroyed())
      .subscribe(({ recurso }) => {
        if (recurso === 'opcoesDosDados' && this.pendentes) {
          this.limpar();
          this.registrarAceitas(this.pendentes.edicoes, this.pendentes.maximo);
        }
      });
  }

  /** A recusa da repetição destas edições sai da caixa na próxima edição, como a do envio. */
  private acompanharRepeticaoRecusada(): void {
    this.gravacaoDoProcesso?.gravacaoRecusadaNaRepeticao
      .pipe(takeUntilDestroyed())
      .subscribe(({ recurso }) => {
        if (recurso === 'opcoesDosDados') this.recusaNaCaixa = this.store.erroDoPasso();
      });
  }

  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly i18n = inject(ProblemI18nService);
  private readonly mostrarRecusaDoPasso = inject(MOSTRAR_RECUSA_DO_PASSO);
  readonly gravando = signal(false);
  readonly recusasDosAnos = signal<ReadonlyMap<number, readonly string[]>>(new Map());
  readonly recusasDoMaximo = signal<readonly string[]>([]);
  readonly sucesso = signal(false);

  async gravar(): Promise<void> {
    const processoId = this.store.processoSeletivoId();
    if (this.gravando() || processoId === null || !this.store.classificacao.baseadaEmEnemGravada())
      return;
    this.gravando.set(true);
    this.limpar();
    const geracao = this.store.geracao();
    const envio = gravarNoPasso(this.store, () =>
      this.releitura.gravando(() =>
        this.enviar(processoId).catch((erro: unknown) => this.falha(erro, geracao)),
      ),
    );
    this.apresentar(await envio.finally(() => this.gravando.set(false)));
  }

  private async enviar(processoId: string): Promise<ValidacaoDoPasso> {
    const geracao = this.store.geracao();
    const { edicoesEnem, quantidadeMaximaDeEdicoesEnem: maximo } = this.store.draft().classificacao;
    if (!this.gravacaoDoProcesso?.gravacaoSemResposta())
      this.pendentes = { edicoes: [...edicoesEnem], maximo };
    const resposta = await this.cadastro.definirOpcoesDeclaradas(
      processoId,
      DADO_DAS_EDICOES_DO_ENEM,
      { opcoes: comoOpcoesDasEdicoes(edicoesEnem), quantidadeMaximaDeEscolhas: maximo },
    );
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    return this.registrarResposta(resposta, edicoesEnem, maximo);
  }

  private registrarResposta(
    resposta: ResultadoGravacaoComInconclusiva,
    edicoes: readonly string[],
    maximo: number | null,
  ): ValidacaoDoPasso {
    this.releitura.descartarLeiturasEmCurso();
    if (resposta.ok) {
      this.registrarAceitas(edicoes, maximo);
      return { valid: true };
    }
    if (resposta.inconclusiva) this.store.classificacao.edicoesGravadas.set(null);
    return this.recusar(resposta.problem, edicoes);
  }

  private registrarAceitas(edicoes: readonly string[], maximo: number | null): void {
    this.store.classificacao.edicoesGravadas.set(edicoes);
    this.store.classificacao.quantidadeMaximaDeEdicoesGravada.set(maximo);
    this.sucesso.set(true);
  }

  /** Sem resposta, não se sabe o que o servidor gravou: nada é dado como gravado. */
  private falha(erro: unknown, geracao: number): ValidacaoDoPasso {
    if (geracao === this.store.geracao()) {
      this.releitura.descartarLeiturasEmCurso();
      this.store.classificacao.edicoesGravadas.set(null);
    }
    return { valid: false, messages: [this.i18n.mensagemDaFalha(erro)] };
  }

  /** As causas de uma falha do servidor não são do que a pessoa informou: nenhuma é mostrada. */
  private recusar(problema: ProblemDetails, edicoes: readonly string[]): ValidacaoDoPasso {
    const causas = ehFalhaDoServidor(problema.status) ? [] : (problema.errors ?? []);
    this.marcarCampos(causas);
    const mensagens = resumoDaGravacaoRecusada(
      { ...problema, errors: causas },
      { doCodigo: null, motivo: () => motivoDaRecusa(problema) },
      (campo) => lugarDaCausa(campo, edicoes),
      'causas recebidas',
    );
    return recusaDoServidor(problema, mensagens);
  }

  private marcarCampos(causas: readonly ProblemValidationError[]): void {
    const anos = new Map<number, readonly string[]>();
    const maximo: string[] = [];
    for (const [campo, lista] of distribuirCausas(causas, campoNaTela).porCampo) {
      const textos = lista.map((causa) => causa.message);
      if (campo === 'maximo') maximo.push(...textos);
      else anos.set(campo, textos);
    }
    this.recusasDosAnos.set(anos);
    this.recusasDoMaximo.set(maximo);
  }

  private apresentar(resultado: ValidacaoDoPasso): void {
    if (resultado.valid || resultado.messages?.length === 0) return;
    this.mostrarRecusaDoPasso(resultado);
    this.recusaNaCaixa = this.store.erroDoPasso();
  }

  /** Tira da caixa só a recusa destas edições: a de outra gravação continua à vista. */
  limpar(): void {
    this.sucesso.set(false);
    this.recusasDosAnos.set(new Map());
    this.recusasDoMaximo.set([]);
    if (this.store.erroDoPasso() === this.recusaNaCaixa) this.store.definirErroDoPasso(null);
  }
}

/** O campo da tela que mostra a causa junto de si: a posição da edição na lista ou o máximo. */
function campoNaTela(campo: string): number | 'maximo' | null {
  const edicao = /^opcoes\[(\d+)\]\.codigo$/i.exec(campo);
  if (edicao) return Number(edicao[1]);
  return /^quantidadeMaximaDeEscolhas$/i.test(campo) ? 'maximo' : null;
}

/** O nome com que a caixa apresenta o campo da causa, sobre a lista que foi enviada. */
function lugarDaCausa(campo: string, edicoes: readonly string[]): string | undefined {
  const posicao = /^opcoes\[(\d+)\](\.|$)/i.exec(campo);
  if (posicao) {
    const ano = edicoes[Number(posicao[1])];
    return ano === undefined ? undefined : rotuloDaEdicao(ano);
  }
  if (/^quantidadeMaximaDeEscolhas$/i.test(campo)) return 'Quantidade máxima de edições';
  return /^opcoes$/i.test(campo) ? 'Edições do ENEM aceitas' : undefined;
}
