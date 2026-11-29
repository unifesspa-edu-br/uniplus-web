import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal, type WritableSignal } from '@angular/core';
import { type ApiResult, ProblemI18nService, withVendorMime } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

export interface OpcaoDaRegra {
  readonly codigo: string;
  readonly rotulo: string;
}

type EstadoDaLista =
  | { readonly situacao: 'carregando'; readonly opcoes: readonly OpcaoDaRegra[] }
  | {
      readonly situacao: 'indisponivel';
      readonly opcoes: readonly OpcaoDaRegra[];
      readonly mensagem: string;
    }
  | { readonly situacao: 'pronta'; readonly opcoes: readonly OpcaoDaRegra[] };

function estadoDaResposta(
  resposta: ApiResult<readonly OpcaoDaRegra[]>,
  textos: ProblemI18nService,
): EstadoDaLista {
  return resposta.ok
    ? { situacao: 'pronta', opcoes: resposta.data }
    : { situacao: 'indisponivel', opcoes: [], mensagem: textos.mensagemDaFalha(resposta) };
}

@Injectable({ providedIn: 'root' })
export class VocabulariosDaRegra {
  private readonly http = inject(HttpClient);
  private readonly textos = inject(ProblemI18nService);
  private readonly base = inject(SELECAO_BASE_PATH);
  private readonly registros: {
    caminho: string;
    recurso: string;
    estado: WritableSignal<EstadoDaLista>;
  }[] = [];
  readonly modos = this.ler('modos-deliberacao', 'modo-deliberacao');
  readonly criterios = this.ler('criterios-votacao', 'criterio-votacao');
  readonly desempates = this.ler('desempates-votacao', 'desempate-votacao');
  readonly encerramentos = this.ler('encerramentos-votacao', 'encerramento-votacao');
  readonly resultados = this.ler('resultados-sem-unanimidade', 'resultado-sem-unanimidade');
  readonly pronta = computed(() => this.listas().every((lista) => lista.situacao === 'pronta'));
  readonly indisponivel = computed(() =>
    this.listas().some((lista) => lista.situacao === 'indisponivel'),
  );

  readonly mensagem = computed(() => {
    const falha = this.listas().find((lista) => lista.situacao === 'indisponivel');
    return falha?.situacao === 'indisponivel' ? falha.mensagem : null;
  });

  recarregarIndisponiveis(): void {
    for (const lista of this.registros) {
      if (lista.estado().situacao === 'indisponivel') this.carregar(lista);
    }
  }

  opcao(campo: string, codigo: string): OpcaoDaRegra | undefined {
    const listas: Record<string, readonly OpcaoDaRegra[]> = {
      modo: this.modos().opcoes,
      criterio: this.criterios().opcoes,
      desempate: this.desempates().opcoes,
      encerramento: this.encerramentos().opcoes,
      semUnanimidade: this.resultados().opcoes,
    };
    return listas[campo]?.find((opcao) => opcao.codigo === codigo);
  }

  private listas(): readonly EstadoDaLista[] {
    return [
      this.modos(),
      this.criterios(),
      this.desempates(),
      this.encerramentos(),
      this.resultados(),
    ];
  }

  private ler(caminho: string, recurso: string) {
    const estado = signal<EstadoDaLista>({ situacao: 'carregando', opcoes: [] });
    const lista = { caminho, recurso, estado };
    this.registros.push(lista);
    this.carregar(lista);
    return estado.asReadonly();
  }

  private estadoDaFalha(erro: unknown): EstadoDaLista {
    return { situacao: 'indisponivel', opcoes: [], mensagem: this.textos.mensagemDaFalha(erro) };
  }

  private carregar(lista: {
    caminho: string;
    recurso: string;
    estado: WritableSignal<EstadoDaLista>;
  }): void {
    lista.estado.set({ situacao: 'carregando', opcoes: [] });
    this.http
      .get<
        ApiResult<readonly OpcaoDaRegra[]>
      >(`${this.base}/api/selecao/vocabularios/${lista.caminho}`, { context: withVendorMime(lista.recurso, 1) })
      .subscribe({
        next: (resposta) => lista.estado.set(estadoDaResposta(resposta, this.textos)),
        error: (erro: unknown) => lista.estado.set(this.estadoDaFalha(erro)),
      });
  }
}
