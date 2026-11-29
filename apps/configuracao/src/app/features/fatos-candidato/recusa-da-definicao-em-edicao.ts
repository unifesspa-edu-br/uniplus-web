import { Injector, type Signal, afterNextRender, signal } from '@angular/core';
import type { FormGroup } from '@angular/forms';
import {
  type CausaDeCampo,
  type ProblemDetails,
  type ProblemValidationError,
  separarCausas,
} from '@uniplus/shared-core/http';
import { focarPrimeiroCampoInvalido } from '../../shared/foco';
import { temCausasDeRecusa } from '../../shared/formulario';
import { citacoesDaRecusa, ehCitacao, type GrupoDeCitacoes } from './citacoes-do-fato';
import { campoDaRecusa, type EixosEditaveis } from './fato-candidato.regras';
import {
  ID_DAS_CITACOES,
  ID_DA_RECUSA_DA_DEFINICAO,
  ID_DO_FORMULARIO_DA_DEFINICAO,
} from './ids-do-fato';
import { ROTULOS_DOS_EIXOS, aplicarErrosNoFormulario } from './recusas-do-fato';

/** Os campos da proteção de dados: os únicos na tela quando a definição do fato não se edita. */
const CAMPOS_DA_PROTECAO: ReadonlySet<string> = new Set([
  'classificacaoProtecao',
  'finalidadeTratamento',
  'hipoteseLegal',
]);

/**
 * Os campos da definição na tela: na definição que se edita, os eixos que o tipo edita, a fase e a
 * proteção; na que não se edita (fato de sistema), só a proteção.
 */
export function camposDaDefinicaoNaTela(
  definicaoEditavel: Signal<boolean>,
  eixos: Signal<EixosEditaveis>,
): () => ReadonlySet<string> {
  return () => {
    if (!definicaoEditavel()) return CAMPOS_DA_PROTECAO;
    const editaveis = Object.entries(eixos()).filter(([, editavel]) => editavel);
    return new Set([...editaveis.map(([eixo]) => eixo), 'pontoResolucao', ...CAMPOS_DA_PROTECAO]);
  };
}

/** Para onde foi cada recusa da definição. */
export interface RecusaDaDefinicao {
  /** O que cita o fato e deixaria de valer, agrupado por tipo de citação. */
  readonly citacoes: readonly GrupoDeCitacoes[];
  /** A recusa de campo sem controle na tela (eixo que o tipo não edita, campo oculto), em prosa. */
  readonly semControle: string | null;
  /** Alguma recusa coube num campo do formulário. */
  readonly noCampo: boolean;
}

/**
 * A recusa da definição enquanto a pessoa a corrige: as citações que deixariam de valer e o alerta
 * do que não tem campo na tela. Não grava nada; quem grava é a edição do fato.
 */
export class RecusaDaDefinicaoEmEdicao {
  readonly citacoes = signal<readonly GrupoDeCitacoes[]>([]);
  readonly semControle = signal<string | null>(null);

  constructor(
    private readonly formulario: FormGroup,
    private readonly camposNaTela: () => ReadonlySet<string>,
    private readonly injector: Injector,
  ) {}

  /** Põe a recusa no campo, na lista de citações ou no alerta; devolve as sem campo, para a área geral. */
  aplicar(problem: ProblemDetails): readonly ProblemValidationError[] {
    // A falha do servidor (5xx) não marca campo nem lista citação: fica o texto genérico.
    if (!temCausasDeRecusa(problem)) {
      this.descartar();
      return [];
    }
    const recusa = distribuirRecusaDaDefinicao(problem, this.formulario, this.camposNaTela());
    this.citacoes.set(recusa.citacoes);
    this.semControle.set(recusa.semControle);
    this.focar(recusa);
    return separarCausas(problem.errors).gerais;
  }

  /** Tira as citações e o alerta: descreviam a definição que foi recusada. */
  descartar(): void {
    this.citacoes.set([]);
    this.semControle.set(null);
  }

  private focar(recusa: RecusaDaDefinicao): void {
    if (recusa.citacoes.length > 0) this.focarQuandoRenderizar(ID_DAS_CITACOES);
    else if (recusa.semControle !== null) this.focarQuandoRenderizar(ID_DA_RECUSA_DA_DEFINICAO);
    else if (recusa.noCampo) this.focarPrimeiroInvalido();
  }

  private focarQuandoRenderizar(id: string): void {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }

  private focarPrimeiroInvalido(): void {
    afterNextRender(
      () => {
        const raiz = document.getElementById(ID_DO_FORMULARIO_DA_DEFINICAO);
        if (raiz !== null) focarPrimeiroCampoInvalido(raiz);
      },
      { injector: this.injector },
    );
  }
}

/**
 * O campo recusado leva a mensagem junto do eixo; a citação que deixaria de valer vira a lista
 * agrupada; e o campo sem controle na tela vira o texto do alerta da definição.
 */
function distribuirRecusaDaDefinicao(
  problem: ProblemDetails,
  formulario: FormGroup,
  camposNaTela: ReadonlySet<string>,
): RecusaDaDefinicao {
  const erros = separarCausas(problem.errors).deCampo;
  const doCampo = erros.filter((erro) => !ehCitacao(erro.field));
  const coube = doCampo.filter((erro) => temControleNaTela(erro.field, formulario, camposNaTela));
  const ocultos = doCampo.filter((erro) => !coube.includes(erro));
  return {
    citacoes: citacoesDaRecusa(erros),
    semControle: textoDasRecusasSemControle(ocultos),
    noCampo: aplicarErrosNoFormulario(formulario, coube, problem).length < coube.length,
  };
}

function temControleNaTela(
  campoDaApi: string,
  formulario: FormGroup,
  camposNaTela: ReadonlySet<string>,
): boolean {
  const campo = campoDaRecusa(campoDaApi);
  return formulario.get(campo) !== null && camposNaTela.has(campo);
}

function textoDasRecusasSemControle(ocultos: readonly CausaDeCampo[]): string | null {
  if (ocultos.length === 0) return null;
  return [...new Set(ocultos.map(textoDaRecusaSemControle))].join(' ');
}

/** O eixo leva o nome que a tela dá a ele; o campo sem nome na tela fica só com a mensagem da API. */
function textoDaRecusaSemControle(erro: CausaDeCampo): string {
  const rotulo = ROTULOS_DOS_EIXOS[campoDaRecusa(erro.field)];
  return rotulo === undefined ? erro.message : `${rotulo}: ${erro.message}`;
}
