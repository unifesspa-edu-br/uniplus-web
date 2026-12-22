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
import { nomeDoTipoDeDocumento } from '../../../shared/exigencias/nome-do-tipo-de-documento';
import { CatalogoDeDocumentos } from '../../cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { FaseEmEdicao } from '../fase-em-edicao';
import { declaracaoDaExigencia } from './declaracoes-da-fase';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';

/** Uma exigência que não está no rascunho e pode receber o arquivo de uma que está. */
export interface ExigenciaForaDoRascunho {
  readonly item: ExigenciaCobrada;
  readonly nome: string;
}

/** As exigências entre as quais o arquivo de uma pode ser compartilhado. */
export interface ExigenciasDoEnvio {
  readonly dependente: ExigenciaCobrada;
  readonly lista: readonly ExigenciaCobrada[];
  readonly nomeDe: (item: ExigenciaCobrada) => string;
}

/**
 * As exigências já publicadas, que a inclusão da retificação também pode indicar. Sem elas, a
 * escolha é entre as do rascunho, pela chave; com elas, as do rascunho ainda não têm chave e são
 * indicadas pelo identificador da regra.
 */
export const EXIGENCIAS_JA_PUBLICADAS = new InjectionToken<
  () => readonly ExigenciaForaDoRascunho[]
>('Exigências já publicadas');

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
  private readonly documentos = inject(CatalogoDeDocumentos);
  private readonly publicadas = inject(EXIGENCIAS_JA_PUBLICADAS, { optional: true });

  private lidas(id: string): ExigenciasDoEnvio | null {
    const declarada = declaracaoDaExigencia(this.exigencias.declaracoesDaFase(), id);
    const doRascunho = this.doRascunho();
    const dependente = doRascunho.find(
      (item) => item.identificadorNoRascunho === declarada?.identificadorNoRascunho,
    );
    if (dependente === undefined) return null;
    const publicadas = this.publicadas?.() ?? [];
    const lista = [...publicadas.map(({ item }) => item), ...doRascunho];
    return { dependente, lista, nomeDe: this.nomeador(publicadas) };
  }

  private doRascunho(): readonly ExigenciaCobrada[] {
    const rascunho = this.store.draft().documentos;
    return this.publicadas
      ? exigenciasCobradas(rascunho, (regra) => regra.identificadorNoRascunho)
      : exigenciasCobradas(rascunho);
  }

  /** O nome de qualquer exigência do rascunho: a de outra fase leva o nome da fase. */
  nomeNoRascunho(item: ExigenciaCobrada): string {
    const daFase = this.exigencias.nomesDasExigencias().get(item.identificadorNoRascunho);
    if (daFase !== undefined) return daFase;
    const { tipoDocumentoId, tipoDocumentoNome, faseCodigo } = item.documento;
    const tipo = nomeDoTipoDeDocumento(
      this.documentos.tipoDocumentoPorId().get(tipoDocumentoId)?.nome,
      tipoDocumentoNome,
    );
    const fase = this.fase.fasesNoSeletor().find(({ codigo }) => codigo === faseCodigo);
    return `${tipo} da fase ${fase?.nome ?? faseCodigo}`;
  }

  private nomeador(publicadas: readonly ExigenciaForaDoRascunho[]) {
    const dePublicada = new Map(
      publicadas.map(({ item, nome }) => [item.identificadorNoRascunho, nome]),
    );
    return (item: ExigenciaCobrada) =>
      dePublicada.get(item.identificadorNoRascunho) ?? this.nomeNoRascunho(item);
  }

  private envio({ dependente, lista }: ExigenciasDoEnvio): EnvioPossivel {
    return {
      dependente,
      lista,
      coletaInscricao: this.coletaInscricao(),
      formularioDe: (documento) => this.formularioDe(documento),
    };
  }

  /** O de outra fase é o que ela declarou: os formulários daqui são só os da fase aberta. */
  private formularioDe(documento: ExigenciaDeDocumento): string | null {
    if (documento.faseCodigo !== this.fase.faseDoRascunho()?.codigo) {
      return documento.formularioCodigo;
    }
    return formularioEfetivo(documento, this.fase.codigosDaFaseAberta());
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
