import { Injectable, InjectionToken, inject } from '@angular/core';

import type { ExigenciaDeDocumento } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { descreverArquivo } from '../../../shared/documentos-exigidos';
import {
  exigenciasCobradas,
  situacaoDoEnvio,
  type EnvioPossivel,
  type ExigenciaCobrada,
  type SituacaoDoEnvio,
} from '../../../shared/exigencias/envio-em-outra-exigencia';
import { formularioDaExigencia } from '../../../shared/exigencias/formulario-da-exigencia';
import { NOME_DO_DOCUMENTO_FORA_DO_CADASTRO } from '../../../shared/exigencias/nome-do-tipo-de-documento';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { FaseEmEdicao } from '../fase-em-edicao';
import { declaracaoDaExigencia } from './declaracoes-da-fase';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';

/** As exigências entre as quais o arquivo de uma pode ser compartilhado. */
export interface ExigenciasDoEnvio {
  readonly dependente: ExigenciaCobrada;
  readonly lista: readonly ExigenciaCobrada[];
  readonly nomeDe: (item: ExigenciaCobrada) => string;
}

/**
 * De onde a inclusão da retificação lê as exigências: o documento da configuração, que tem as já
 * publicadas além das incluídas. Sem ela, são as do rascunho.
 */
export const ORIGEM_DAS_EXIGENCIAS_DO_ENVIO = new InjectionToken<
  (identificador: string) => ExigenciasDoEnvio | null
>('Origem das exigências do envio');

export interface ArquivoDeOutraExigencia {
  readonly nome: string;
  readonly descricao: string;
}

@Injectable()
export class EnvioDaExigenciaNaFase {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly fase = inject(FaseEmEdicao);
  private readonly tiposDeFase = inject(CatalogoDeFases);
  private readonly origem = inject(ORIGEM_DAS_EXIGENCIAS_DO_ENVIO, { optional: true });

  private lidas(id: string): ExigenciasDoEnvio | null {
    return this.origem ? this.origem(id) : this.doRascunho(id);
  }

  private doRascunho(id: string): ExigenciasDoEnvio | null {
    const declarada = declaracaoDaExigencia(this.exigencias.declaracoesDaFase(), id);
    const lista = exigenciasCobradas(this.store.draft().documentos);
    const dependente = lista.find(
      (item) => item.identificadorNoRascunho === declarada?.identificadorNoRascunho,
    );
    if (dependente === undefined) return null;
    const nomes = this.exigencias.nomesDasExigencias();
    const nomeDe = (item: ExigenciaCobrada) =>
      nomes.get(item.identificadorNoRascunho) ?? NOME_DO_DOCUMENTO_FORA_DO_CADASTRO;
    return { dependente, lista, nomeDe };
  }

  private envio({ dependente, lista }: ExigenciasDoEnvio): EnvioPossivel {
    const codigos = this.fase.codigosDaFaseAberta();
    return {
      dependente,
      lista,
      coletaInscricao: this.coletaInscricao(),
      formularioDe: (documento) => formularioEfetivo(documento, codigos),
    };
  }

  private coletaInscricao(): boolean {
    const codigo = this.fase.faseDoRascunho()?.codigo;
    return this.tiposDeFase.fases().some((tipo) => tipo.codigo === codigo && tipo.coletaInscricao);
  }

  situacao(id: string): { situacao: SituacaoDoEnvio; nomeDe: ExigenciasDoEnvio['nomeDe'] } | null {
    const lidas = this.lidas(id);
    if (lidas === null) return null;
    const valor = this.exigencias.exigenciaDoDocumento(id).exigenciaDeEnvioChave;
    return { situacao: situacaoDoEnvio(this.envio(lidas), valor), nomeDe: lidas.nomeDe };
  }

  /** O que a exigência compartilha, em uma frase; vazio quando o envio é só dela. */
  resumo(id: string): string {
    const atual = this.situacao(id);
    if (atual === null) return '';
    const { valor, indicada, dependentes } = atual.situacao;
    if (valor !== '') {
      const nome = indicada === null ? 'outra exigência' : atual.nomeDe(indicada);
      return `Usa o arquivo enviado em ${nome}`;
    }
    if (dependentes.length === 0) return '';
    return `O arquivo enviado nesta vale também para ${enumerados(dependentes.map(atual.nomeDe))}`;
  }

  /** A exigência de quem vale o formato, o tamanho e a quantidade: a indicada, ou a própria. */
  exigenciaDoArquivo(id: string): ExigenciaDeDocumento {
    return (
      this.situacao(id)?.situacao.indicada?.documento ?? this.exigencias.exigenciaDoDocumento(id)
    );
  }

  /** O arquivo aceito quando ele vem de outra exigência; `null` no envio próprio. */
  arquivoDeOutra(id: string): ArquivoDeOutraExigencia | null {
    const atual = this.situacao(id);
    const indicada = atual?.situacao.indicada;
    if (!atual || !indicada) return null;
    const { formatosPermitidos, tamanhoMaximoBytes } = indicada.documento;
    const arquivo = descreverArquivo(formatosPermitidos, tamanhoMaximoBytes);
    const quantidade =
      indicada.apresentacoes > 1 ? `, ${indicada.apresentacoes} apresentações` : '';
    return { nome: atual.nomeDe(indicada), descricao: arquivo + quantidade };
  }
}

function formularioEfetivo(
  documento: ExigenciaDeDocumento,
  codigos: readonly string[],
): string | null {
  const formulario = formularioDaExigencia(documento.formularioCodigo, codigos);
  return formulario.situacao === 'DEFINIDO' ? formulario.codigo : null;
}

function enumerados(nomes: readonly string[]): string {
  return new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(nomes);
}
