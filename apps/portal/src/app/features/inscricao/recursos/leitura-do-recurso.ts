import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { catchError, firstValueFrom, of, type Subscription } from 'rxjs';
import {
  type DecisaoContestadaDto,
  type FormularioDoRecursoDto,
  type IdentificacaoDoRecurso,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';
import {
  type CargaDoRecurso,
  type DesfechoDaLeitura,
  type FalhaDaLeitura,
  FALHA_SEM_RESPOSTA,
  lerCargaDoRecurso,
  relerCargaDoRecurso,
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
  avisoDoQueVale,
  modoDoRecurso,
  prazoTerminou,
  versaoGravada,
} from './situacao-do-recurso';

@Injectable()
export class LeituraDoRecurso {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly lerMunicipio = inject(LEITURA_DE_MUNICIPIO_POR_CODIGO);
  private cargaEmCurso: Subscription | null = null;
  private readonly identificacaoPedida = signal<IdentificacaoDoRecurso | null>(null);
  private readonly situacao = signal<SituacaoLida | null>(null);
  private readonly partidaDaAbertura = signal<PartidaDoRecurso | null>(null);
  private readonly formularioDoRecurso = signal<FormularioDoRecursoDto | null>(null);
  private readonly falhaDaCarga = signal<FalhaDaLeitura | null>(null);
  private readonly prazoRecusado = signal(false);
  readonly identificacao = this.identificacaoPedida.asReadonly();
  readonly partida = this.partidaDaAbertura.asReadonly();
  readonly documentos = this.formularioDoRecurso.asReadonly();
  readonly falha = this.falhaDaCarga.asReadonly();
  readonly estado = computed(() =>
    this.falha() ? 'falha' : this.situacao() ? 'pronto' : 'carregando',
  );
  readonly modo = computed<ModoDoRecurso>(() => {
    const situacao = this.situacao();
    return situacao === null || this.prazoRecusado() ? 'soLeitura' : modoDoRecurso(situacao);
  });
  readonly resultado = computed(() => this.situacao()?.naLista.resultado ?? null);
  readonly fimDoPrazo = computed(() => {
    const situacao = this.situacao();
    return situacao && fimDoPrazoPorExtenso(situacao.naLista.prazo.encerraEm);
  });
  readonly versaoGravada = computed(() => {
    const situacao = this.situacao();
    return situacao && versaoGravada(situacao);
  });
  readonly eTag = computed(() => this.situacao()?.gravado?.eTag ?? null);
  readonly prazoEncerrado = computed(() => {
    const situacao = this.situacao();
    return this.prazoRecusado() || (situacao !== null && prazoTerminou(situacao));
  });
  readonly avisoDeSoLeitura = computed(() => {
    if (this.modo() !== 'soLeitura') return null;
    if (this.prazoRecusado()) return avisoDoQueVale(this.versaoGravada());
    if (this.prazoEncerrado()) return avisoDoPrazoTerminado(this.versaoGravada());
    const impedimento = this.situacao()?.naLista.impedimento;
    return impedimento ? avisoDoImpedimento(impedimento, this.versaoGravada()) : null;
  });
  readonly decisoesContestaveis = computed(
    () => this.situacao()?.naLista.decisoesContestaveis ?? [],
  );
  readonly contestadasNoGravado = computed<readonly DecisaoContestadaDto[]>(
    () =>
      this.situacao()?.gravado?.recurso.decisoes ??
      this.decisoesContestaveis()
        .filter((d) => d.contestada)
        .map((d) => d.decisao),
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

  carregar(identificacao: IdentificacaoDoRecurso): void {
    this.cargaEmCurso?.unsubscribe();
    this.identificacaoPedida.set(identificacao);
    this.situacao.set(null);
    this.partidaDaAbertura.set(null);
    this.formularioDoRecurso.set(null);
    this.falhaDaCarga.set(null);
    this.prazoRecusado.set(false);
    this.cargaEmCurso = lerCargaDoRecurso(this.api, identificacao).subscribe({
      next: (desfecho) => this.concluirCarga(desfecho),
      error: () => this.falhaDaCarga.set(FALHA_SEM_RESPOSTA),
    });
  }

  tentarDeNovo(): void {
    const identificacao = this.identificacaoPedida();
    if (identificacao && this.falhaDaCarga() !== null) this.carregar(identificacao);
  }

  async relerGravado(): Promise<boolean> {
    const identificacao = this.identificacaoPedida();
    if (identificacao === null) return false;
    const leitura = relerCargaDoRecurso(this.api, identificacao).pipe(catchError(() => of(null)));
    const desfecho = await firstValueFrom(leitura);
    if (!desfecho?.situacao.ok || (desfecho.formulario && !desfecho.formulario.ok)) return false;
    this.situacao.set(desfecho.situacao.dado);
    this.formularioDoRecurso.set(desfecho.formulario?.data ?? null);
    return true;
  }

  encerrarPrazo(): void {
    this.prazoRecusado.set(true);
  }

  private concluirCarga(desfecho: DesfechoDaLeitura<CargaDoRecurso>): void {
    if (!desfecho.ok) return this.falhaDaCarga.set(desfecho.falha);
    const { naLista, gravado, formulario } = desfecho.dado;
    this.situacao.set({ naLista, gravado });
    if (formulario === null || this.modo() === 'soLeitura') return;
    const marcadas = decisoesMarcadasDeInicio(this.decisoesMarcaveis(), this.modo());
    this.formularioDoRecurso.set(formulario);
    const partida = partidaDoRecurso(formulario.formulario, gravado?.recurso ?? null, marcadas);
    this.nomes.carregar(partida.municipiosSemNome, this.lerMunicipio);
    this.partidaDaAbertura.set(partida);
  }
}
