import { computed, inject, Injectable } from '@angular/core';

import type {
  ExigenciasDoRascunho,
  RegraDeComprovacao,
  ValidacaoDoPasso,
} from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import {
  documentosDe,
  gruposSemNormaResolvida,
  todasAsExigencias,
} from '../../../shared/exigencias/consulta-das-exigencias';
import { nomeDoTipoDeDocumento } from '../../../shared/exigencias/nome-do-tipo-de-documento';
import { CatalogoDeAtos } from '../catalogos/catalogo-de-atos.service';
import { CatalogoDeBancas } from '../catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../catalogos/catalogo-de-fases.service';
import { CatalogoDeDados } from '../catalogos/catalogo-de-dados.service';
import { CatalogoDeTiposDeEtapa } from '../catalogos/catalogo-de-tipos-de-etapa.service';
import { avisosDosGrupos, type GrupoDeclarado } from '../conferencia-das-exigencias-declaradas';
import { problemasDoCronograma } from '../cronograma-do-certame';
import { faseDoFormulario } from '../cronograma-form';
import { exigenciasDeclaradas, type CatalogosDasExigencias } from './exigencias-declaradas';
import { FormularioDoCronograma } from './formulario-do-cronograma.service';
import {
  TEXTOS_RELEITURA,
  ReleituraDosIdentificadores,
} from './releitura-dos-identificadores.service';

/** O que impede o passo de gravar, e o que apenas merece aviso. */
@Injectable()
export class ConferenciaDoCronograma {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly catalogoDeAtos = inject(CatalogoDeAtos);
  private readonly catalogoDeBancas = inject(CatalogoDeBancas);
  private readonly catalogoDeDocumentos = inject(CatalogoDeDocumentos);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly catalogoDeDados = inject(CatalogoDeDados);
  private readonly catalogoDeTiposDeEtapa = inject(CatalogoDeTiposDeEtapa);
  private readonly cronograma = inject(FormularioDoCronograma);
  private readonly releituraDosIdentificadores = inject(ReleituraDosIdentificadores);

  /**
   * Os grupos de exigências que o rascunho carrega. A tela não os edita — eles chegam da
   * configuração do processo —, mas a publicação cobra deles a norma quando decidem o
   * resultado, e é melhor dizer isso aqui do que no último passo.
   */
  private readonly gruposDeclarados = computed<readonly GrupoDeclarado[]>(() => {
    const exigencias = this.store.draft().documentos;
    const nomeDoDocumento = this.nomeadorDosDocumentos(exigencias);

    return gruposSemNormaResolvida(exigencias).map((grupo) => ({
      decideResultado: true,
      normaResolvida: false,
      documentos: grupo.documentos.map(nomeDoDocumento),
    }));
  });

  /** O grupo só traz o id do tipo; o nome gravado está nas exigências que o usam. */
  private nomeadorDosDocumentos(exigencias: ExigenciasDoRascunho): (id: string) => string {
    const tipos = this.catalogoDeDocumentos.tipoDocumentoPorId();
    const gravados = new Map<string, string>();
    for (const exigencia of todasAsExigencias(exigencias)) {
      if (exigencia.tipoDocumentoNome != null && !gravados.has(exigencia.tipoDocumentoId)) {
        gravados.set(exigencia.tipoDocumentoId, exigencia.tipoDocumentoNome);
      }
    }
    return (id) => nomeDoTipoDeDocumento(tipos.get(id)?.nome, gravados.get(id));
  }

  private readonly catalogosDasExigencias: CatalogosDasExigencias = {
    tiposDocumento: this.catalogoDeDocumentos.tiposDocumento,
    dados: this.catalogoDeDados.dados,
    fasePorId: this.catalogoDeFases.fasePorId,
    nomeDaFase: this.catalogoDeFases.nomeDaFase,
  };

  private readonly exigenciasDeclaradas = computed(() =>
    exigenciasDeclaradas(
      this.cronograma.fases.controls.map(faseDoFormulario),
      this.store,
      this.catalogosDasExigencias,
    ),
  );

  /** Os documentos exigidos cuja fase não está no cronograma, cada nome uma vez. */
  readonly documentosSemFase = computed(() => [
    ...new Set(
      this.exigenciasDeclaradas()
        .filter((exigencia) => !exigencia.faseViva)
        .map((exigencia) => exigencia.nome),
    ),
  ]);

  /** O que impede a gravação, como a validação do passo o relata. */
  readonly problemas = computed(() => {
    this.cronograma.versao();
    return problemasDoCronograma({
      fases: this.cronograma.fases.controls.map(faseDoFormulario),
      etapas: this.cronograma.etapasParaEnvio(),
      exigencias: this.exigenciasDeclaradas(),
      catalogos: this.catalogosDoCronograma(),
    });
  });

  private catalogosDoCronograma() {
    return {
      fasePorId: this.catalogoDeFases.fasePorId(),
      precedencias: this.catalogoDeFases.precedencias(),
      atoPorCodigo: this.catalogoDeAtos.atoPorCodigo(),
      edicoesDoEnem: this.store.draft().classificacao.edicoesEnem,
      nomeDaBanca: (tipoBancaId: string) =>
        this.catalogoDeBancas.bancaPorId().get(tipoBancaId)?.nome ?? tipoBancaId,
      tipoDaEtapa: (tipoEtapaOrigemId: string) =>
        this.catalogoDeTiposDeEtapa.tipoEtapaPorId().get(tipoEtapaOrigemId),
    };
  }

  /**
   * O que a publicação vai cobrar dos grupos, dito como aviso: eles não se editam aqui, e
   * bloquear a gravação por causa deles prenderia o passo sem saída.
   */
  readonly haDocumentoComFaseNaoEncontrada = computed(() =>
    documentosDe(this.store.draft().documentos.regrasDeComprovacao).some(
      (documento) => documento.faseIdLido != null,
    ),
  );

  readonly avisosDeGrupo = computed(() => avisosDosGrupos(this.gruposDeclarados()));

  /**
   * A conferência do passo, que também é o que a gravação consulta antes de
   * enviar qualquer coisa: recusar aqui é o que impede a segunda gravação de
   * recriar etapas que já existem, e é o que impede a revisão final de declarar
   * íntegro um cronograma que o servidor ainda não confirmou.
   */
  validar(): ValidacaoDoPasso {
    const pendente = this.releituraDosIdentificadores.pendente();
    if (pendente !== null) {
      return { valid: false, messages: [TEXTOS_RELEITURA[pendente]] };
    }

    const problemas = [
      ...this.problemas(),
      ...problemasDasQuantidades(this.store.draft().documentos.regrasDeComprovacao),
    ];
    return problemas.length === 0 ? { valid: true } : { valid: false, messages: [...problemas] };
  }
}

function problemasDasQuantidades(regras: readonly RegraDeComprovacao[]): string[] {
  return regras.flatMap((regra) => {
    const quantidade = regra.quantidadeMinima;
    const invalida =
      regra.forma === 'QUANTIDADE_MINIMA_DE_ITENS' &&
      quantidade !== null &&
      (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > (regra.itens?.length ?? 0));
    return [
      ...(invalida ? ['Corrija a quantidade mínima dos documentos combinados.'] : []),
      ...problemasDasQuantidades(regra.itens ?? []),
    ];
  });
}
