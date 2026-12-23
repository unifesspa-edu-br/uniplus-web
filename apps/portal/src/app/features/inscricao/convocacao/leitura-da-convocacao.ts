import { ErrorHandler, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type Observable,
  Subject,
  catchError,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  ehFalhaDoCliente,
} from '@uniplus/shared-core/http';
import {
  type ConvocacaoDaInscricaoDto,
  ConvocacoesApi,
  type FormularioDaConvocacaoDto,
  type IdentificacaoDoFormularioDaConvocacao,
} from '@uniplus/shared-data/selecao';
import type { ValorJson } from '@uniplus/shared-inscricao/formulario';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';

import type { CargaDosFormularios } from '../formulario/acompanhamento-do-dia';
import {
  type FormularioCarregado,
  formularioCarregado,
} from '../formulario/formularios-da-inscricao';
import { type SituacaoDoEnvio, situacaoDoEnvio } from './situacao-do-envio';
import { tituloDoFormulario } from './titulo-do-formulario';

/** Um formulário da convocação como chegou do servidor, e o que se tira dele. */
export interface ConvocacaoCarregada {
  readonly convocacao: ConvocacaoDaInscricaoDto;
  readonly titulo: string;
  readonly situacao: SituacaoDoEnvio;
  readonly formulario: FormularioCarregado;
  /** O que o formulário usa sem perguntar, como a modalidade; vem pronto da API. */
  readonly dadosConhecidos: Readonly<Record<string, ValorJson>>;
}

export type EstadoDaLeitura =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'pronto'; readonly carga: ConvocacaoCarregada }
  /** A convocação ou o formulário não existe para esta pessoa: repetir a leitura não muda a resposta. */
  | { readonly tipo: 'inexistente'; readonly mensagem: string }
  | { readonly tipo: 'falha'; readonly mensagem: string };

/**
 * Lê o formulário de uma convocação e a convocação a que ele pertence, sem gravar nada. O curso, a
 * modalidade e o número da chamada só vêm na lista, por isso as duas leituras andam juntas: sem eles,
 * quem tem duas convocações não saberia qual está preenchendo. Uma nova leitura cancela a anterior.
 * Provida pela página.
 */
@Injectable()
export class LeituraDaConvocacao implements CargaDosFormularios {
  private readonly api = inject(ConvocacoesApi);
  private readonly problemas = inject(ProblemI18nService);
  private readonly usuario = inject(UserContextService);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly lerMunicipio = inject(LEITURA_DE_MUNICIPIO_POR_CODIGO);
  private readonly erros = inject(ErrorHandler);
  private readonly pedidos = new Subject<IdentificacaoDoFormularioDaConvocacao>();
  private readonly atual = signal<EstadoDaLeitura>({ tipo: 'carregando' });

  readonly estado = this.atual.asReadonly();
  readonly carregada = computed(() => {
    const estado = this.atual();
    return estado.tipo === 'pronto' ? estado.carga : null;
  });
  readonly formularios = computed(() => {
    const carga = this.carregada();
    return carga ? [carga.formulario] : [];
  });

  constructor() {
    this.pedidos
      .pipe(
        switchMap((pedido) => this.ler(pedido)),
        takeUntilDestroyed(),
      )
      .subscribe((estado) => this.atual.set(estado));
  }

  abrir(pedido: IdentificacaoDoFormularioDaConvocacao): void {
    this.pedidos.next(pedido);
  }

  private ler(pedido: IdentificacaoDoFormularioDaConvocacao): Observable<EstadoDaLeitura> {
    return forkJoin([
      this.api.obterFormulario(pedido),
      this.api.listar(pedido.processoSeletivoId),
    ]).pipe(
      map(([aberto, lista]) => this.estadoDe(pedido.convocacaoId, aberto, lista)),
      catchError(() => of(this.respostaIlegivel())),
      startWith<EstadoDaLeitura>({ tipo: 'carregando' }),
    );
  }

  private estadoDe(
    convocacaoId: string,
    aberto: ApiResult<FormularioDaConvocacaoDto>,
    lista: ApiResult<readonly ConvocacaoDaInscricaoDto[]>,
  ): EstadoDaLeitura {
    if (!aberto.ok) return this.recusa(aberto.problem);
    if (!lista.ok) return this.recusa(lista.problem);
    const convocacao = lista.data.find((c) => c.id === convocacaoId);
    if (!convocacao) return this.respostaIlegivel();
    return { tipo: 'pronto', carga: this.montar(convocacao, aberto.data) };
  }

  private recusa(problema: ProblemDetails): EstadoDaLeitura {
    const inexistente =
      problema.status === STATUS_HTTP.NAO_ENCONTRADO && !ehFalhaDoCliente(problema);
    const mensagem = this.problemas.resolve(problema).title;
    return { tipo: inexistente ? 'inexistente' : 'falha', mensagem };
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(): EstadoDaLeitura {
    this.erros.handleError(new Error('Não foi possível montar o formulário da convocação.'));
    return { tipo: 'falha', mensagem: this.problemas.semResposta().title };
  }

  private montar(
    convocacao: ConvocacaoDaInscricaoDto,
    aberto: FormularioDaConvocacaoDto,
  ): ConvocacaoCarregada {
    const formulario = formularioCarregado(aberto.formulario, aberto, this.usuario.user());
    const situacao = situacaoDoEnvio(aberto.resumo);
    if (situacao.mostraFormulario) {
      this.nomes.carregar(formulario.municipiosSemNome, this.lerMunicipio);
    }
    const titulo = tituloDoFormulario(aberto.resumo);
    const dadosConhecidos = aberto.dadosConhecidos as ConvocacaoCarregada['dadosConhecidos'];
    return { convocacao, titulo, situacao, formulario, dadosConhecidos };
  }
}
