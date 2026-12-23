import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { type Subscription, catchError, firstValueFrom, of } from 'rxjs';
import {
  type DecisaoContestadaDto,
  type IdentificacaoDoRecurso,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';

import {
  type CargaDoRecurso,
  type DesfechoDaLeitura,
  FALHA_SEM_RESPOSTA,
  type FalhaDaLeitura,
  lerCargaDoRecurso,
  lerSituacaoGravada,
} from './carga-do-recurso';
import {
  decisoesJaContestadas,
  decisoesMarcadasDeInicio,
  decisoesMarcaveis,
} from './decisoes-do-recurso';
import { type PartidaDoRecurso, partidaDoRecurso } from './partida-do-recurso';
import { fimDoPrazoPorExtenso } from './prazo-do-recurso';
import {
  type ModoDoRecurso,
  type SituacaoLida,
  avisoDoImpedimento,
  avisoDoPrazoTerminado,
  modoDoRecurso,
  prazoTerminou,
  versaoGravada,
} from './situacao-do-recurso';

type EstadoDaLeitura = 'carregando' | 'falha' | 'pronto';

const SEM_DECISOES: readonly DecisaoContestadaDto[] = [];

/**
 * O recurso da pessoa num prazo, como a API o tem: o que ela pode fazer, as decisões, a última versão
 * enviada e o formulário. A partida do formulário fica como veio na abertura da página: o formulário
 * recomeça quando ela muda, e uma releitura apagaria o que a pessoa escreveu. Provida pela página.
 */
@Injectable()
export class LeituraDoRecurso {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly lerMunicipio = inject(LEITURA_DE_MUNICIPIO_POR_CODIGO);
  private cargaEmCurso: Subscription | null = null;

  private readonly identificacaoPedida = signal<IdentificacaoDoRecurso | null>(null);
  readonly identificacao = this.identificacaoPedida.asReadonly();
  private readonly situacao = signal<SituacaoLida | null>(null);
  private readonly partidaDaAbertura = signal<PartidaDoRecurso | null>(null);
  private readonly falhaDaCarga = signal<FalhaDaLeitura | null>(null);
  /** A API recusou um envio por estar fora do prazo, e a situação lida antes não sabia disso. */
  private readonly prazoRecusado = signal(false);

  /** O formulário e o preenchimento de partida; nulo quando a página abriu só para consulta. */
  readonly partida = this.partidaDaAbertura.asReadonly();
  readonly falha = this.falhaDaCarga.asReadonly();
  readonly estado = computed<EstadoDaLeitura>(() => {
    if (this.falhaDaCarga() !== null) return 'falha';
    return this.situacao() === null ? 'carregando' : 'pronto';
  });

  readonly modo = computed<ModoDoRecurso>(() => {
    const situacao = this.situacao();
    return situacao === null || this.prazoRecusado() ? 'soLeitura' : modoDoRecurso(situacao);
  });
  readonly resultado = computed(() => this.situacao()?.naLista.resultado ?? null);
  /** Até quando o recurso é aceito, como "até as 23h59 de 28/01/2027 (horário de Belém)". */
  readonly fimDoPrazo = computed(() => {
    const situacao = this.situacao();
    return situacao && fimDoPrazoPorExtenso(situacao.naLista.prazo.encerraEm);
  });
  /** A última versão enviada, que é a que vale; nula quando a pessoa ainda não recorreu. */
  readonly versaoGravada = computed(() => {
    const situacao = this.situacao();
    return situacao && versaoGravada(situacao);
  });
  readonly eTag = computed(() => this.situacao()?.gravado?.eTag ?? null);

  readonly prazoEncerrado = computed(() => {
    const situacao = this.situacao();
    return this.prazoRecusado() || (situacao !== null && prazoTerminou(situacao));
  });
  /** Por que a pessoa só pode consultar, e a versão que vale; nulo quando ela pode enviar. */
  readonly avisoDeSoLeitura = computed(() => {
    if (this.modo() !== 'soLeitura') return null;
    if (this.prazoEncerrado()) return avisoDoPrazoTerminado(this.versaoGravada());
    const impedimento = this.situacao()?.naLista.impedimento;
    return impedimento ? avisoDoImpedimento(impedimento, this.versaoGravada()) : null;
  });

  readonly decisoesContestaveis = computed(
    () => this.situacao()?.naLista.decisoesContestaveis ?? [],
  );
  /** As decisões do recurso gravado, como a API as devolveu. Sem ele lido, vale a marca da lista. */
  readonly contestadasNoGravado = computed<readonly DecisaoContestadaDto[]>(
    () =>
      this.situacao()?.gravado?.recurso.decisoes ??
      this.decisoesContestaveis().flatMap((d) => (d.contestada ? [d.decisao] : SEM_DECISOES)),
  );
  readonly decisoesJaContestadas = computed(() =>
    decisoesJaContestadas(this.decisoesContestaveis(), this.contestadasNoGravado()),
  );
  readonly decisoesMarcaveis = computed(() =>
    decisoesMarcaveis(this.decisoesContestaveis(), this.contestadasNoGravado(), this.modo()),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cargaEmCurso?.unsubscribe());
  }

  /** Abre o recurso do prazo do começo; o que havia na tela sai. */
  carregar(identificacao: IdentificacaoDoRecurso): void {
    this.cargaEmCurso?.unsubscribe();
    this.identificacaoPedida.set(identificacao);
    this.situacao.set(null);
    this.partidaDaAbertura.set(null);
    this.falhaDaCarga.set(null);
    this.prazoRecusado.set(false);
    this.cargaEmCurso = lerCargaDoRecurso(this.api, identificacao).subscribe({
      next: (desfecho) => this.concluirCarga(desfecho),
      error: () => this.falhaDaCarga.set(FALHA_SEM_RESPOSTA),
    });
  }

  /** Repete a leitura que falhou ao abrir. Com o recurso já na tela não faz nada. */
  tentarDeNovo(): void {
    const identificacao = this.identificacaoPedida();
    if (identificacao && this.falhaDaCarga() !== null) this.carregar(identificacao);
  }

  /**
   * Lê de novo o que está gravado, sem tocar na partida do formulário. Responde se deu certo; quando não
   * deu, a situação continua a de antes.
   */
  async relerGravado(): Promise<boolean> {
    const identificacao = this.identificacaoPedida();
    if (identificacao === null) return false;
    const leitura = lerSituacaoGravada(this.api, identificacao).pipe(catchError(() => of(null)));
    const desfecho = await firstValueFrom(leitura);
    if (!desfecho?.ok) return false;
    this.situacao.set(desfecho.dado);
    return true;
  }

  /** A API recusou o envio por estar fora do prazo: daqui em diante, só consulta. */
  encerrarPrazo(): void {
    this.prazoRecusado.set(true);
  }

  private concluirCarga(desfecho: DesfechoDaLeitura<CargaDoRecurso>): void {
    if (!desfecho.ok) return this.falhaDaCarga.set(desfecho.falha);
    const { naLista, gravado, formulario } = desfecho.dado;
    this.situacao.set({ naLista, gravado });
    if (formulario === null || this.modo() === 'soLeitura') return;
    const marcadas = decisoesMarcadasDeInicio(this.decisoesMarcaveis(), this.modo());
    const partida = partidaDoRecurso(formulario, gravado?.recurso ?? null, marcadas);
    this.nomes.carregar(partida.municipiosSemNome, this.lerMunicipio);
    this.partidaDaAbertura.set(partida);
  }
}
