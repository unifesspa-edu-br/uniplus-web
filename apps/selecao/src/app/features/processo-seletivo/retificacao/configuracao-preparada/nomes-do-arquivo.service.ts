import { Injectable, computed, effect, inject } from '@angular/core';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDeUnidadesDoCadastro } from '../../wizard/passos/cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { rotulosDasModalidades } from '../../wizard/shared/preenchimento-das-vagas/rotulos-das-modalidades';
import { nomeDaBanca } from '../bancas/nome-da-banca';
import { RotulosDoCatalogo } from '../bancas/rotulos-do-catalogo';
import {
  nomeCompletoDaExigencia,
  nomeDaExigencia,
  nomeDoDocumento,
} from '../exigencias/nome-da-exigencia';
import { chavesDoPonteiro } from '../exigencias/recusas-por-exigencia';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import type { NomesDosCadastros } from './situacao-no-arquivo';
import { nomeDaParteDoArquivo } from './nome-da-parte-do-arquivo';
import { OpcoesDoResumo } from './opcoes-do-resumo.service';

type Fases = readonly { readonly chave: string }[];

/** Os cadastros que dão nome ao que o arquivo identifica só pelo código. */
@Injectable()
export class NomesDoArquivo {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly rotulos = inject(RotulosDoCatalogo);
  private readonly bancas = inject(CatalogoDeBancas);
  private readonly documentos = inject(CatalogoDeDocumentos);
  private readonly opcoes = inject(OpcoesDoResumo);
  private readonly unidades = inject(CatalogoDeUnidadesDoCadastro);
  private readonly catalogos = [
    inject(CatalogoDeFases),
    this.bancas,
    this.documentos,
    inject(CatalogoDasOpcoesDoRecurso),
    this.opcoes,
    this.unidades,
  ];
  readonly carregando = computed(() => this.catalogos.some((catalogo) => catalogo.carregando()));
  readonly erro = computed(
    () => this.catalogos.map((catalogo) => catalogo.erro()).find((erro) => erro !== null) ?? null,
  );
  readonly dosCadastros = computed<NomesDosCadastros>(() => {
    const { fases } = this.edicao.contextoDoNomeDasExigencias();
    return {
      exigencia: (item) => this.nomeDaExigencia(item, fases),
      banca: (item) => nomeDaBanca(item, this.bancas.bancas(), this.rotulos.mapa()),
      regra: (regra) => this.opcoes.nomeDaRegra(regra),
      unidade: (codigo) => this.nomeDaUnidade(codigo),
      rotulos: new Map([...this.rotulos.mapa(), ...Object.entries(this.modalidades())]),
    };
  });

  constructor() {
    effect(() => this.rotulos.adicionar(this.opcoes.opcoes()));
  }

  private nomeDaUnidade(codigo: string): string {
    return this.unidades.unidades().find((unidade) => unidade.codigo === codigo)?.nome ?? codigo;
  }

  private nomeDaExigencia(item: DocumentoDaConfiguracaoExigencia, fases: Fases): string {
    const contexto = this.edicao.contextoDoNomeDasExigencias();
    const partes = nomeDaExigencia(item, this.documentos.tiposDocumento(), contexto);
    return faseInexistente(item, fases)
      ? `${nomeDoDocumento(partes)} — a fase indicada não existe no arquivo`
      : nomeCompletoDaExigencia(partes);
  }

  /** O documento exigido da recusa, quando ele cita uma fase que o arquivo não traz. */
  nomeDoDocumentoSemFase(ponteiro: string, documento: DocumentoDaConfiguracao): string | null {
    const [chave] = chavesDoPonteiro(ponteiro, documento);
    const exigencias = documento.documentosExigidos?.exigencias ?? [];
    const exigencia = exigencias.find((item) => item.chave === chave);
    const fases = documento.cronograma?.fases ?? [];
    if (!exigencia || !faseInexistente(exigencia, fases)) return null;
    return `Documento exigido: ${this.nomeDaExigencia(exigencia, fases)}`;
  }

  /** O arquivo traz só o código das modalidades: o nome vem da versão publicada. */
  readonly modalidades = computed(() => {
    const ofertas = this.edicao.base()?.documento.distribuicaoVagas ?? [];
    const publicadas = ofertas.flatMap(({ modalidades }) => modalidades ?? []);
    return rotulosDasModalidades(
      publicadas.map(({ codigo, nome }) => ({ codigo, nome: nome ?? '' })),
    );
  });

  /** Sem nome conhecido, mostra o caminho recebido da API, para a pessoa achar o ponto no arquivo. */
  nomeDaParte(ponteiro: string, documento: DocumentoDaConfiguracao): string {
    const nome = nomeDaParteDoArquivo(ponteiro, documento, this.dosCadastros().banca);
    return nome ?? `Parte da configuração (${ponteiro})`;
  }

  carregar(): void {
    this.catalogos.forEach((catalogo) => catalogo.carregar());
  }
}

function faseInexistente({ faseChave }: DocumentoDaConfiguracaoExigencia, fases: Fases): boolean {
  return !!faseChave && !fases.some(({ chave }) => chave === faseChave);
}
