import { comEscopoPeloCodigo } from '@uniplus/shared-data/configuracao';
import { rotulosDeModalidade } from '@uniplus/shared-inscricao/formulario';
import { Injectable, computed, inject } from '@angular/core';
import { type UiComboboxGroup } from '@uniplus/shared-ui/components';

import {
  type CondicaoGatilhoConfig,
  type ExigenciaDeDocumento,
} from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import {
  clausulasDoGatilho,
  dominiosDoGatilho,
  dadosDoGatilhoNaFase,
  dadosParaGatilho,
  recusasDeFaseDoGatilho,
  type DadoEscolhivel,
  type OfertaDoGatilho,
} from '../../../shared/gatilho-de-exigencia';
import { type NomesDaOrientacao } from '../../../shared/orientacao-da-recusa-do-dado';
import {
  camposDaRepeticao,
  fasesNoCronograma,
  type ProducaoDosDados,
} from '../../../shared/producao-dos-dados';
import { producaoDoRascunho } from '../../../shared/producao-do-rascunho';
import {
  comExigidoDeTodos,
  comModalidadesEscolhidas,
  exigidoDeTodos,
  modalidadesDaExigencia,
} from '../../../shared/exigencias/modalidades-da-exigencia';
import {
  comRepeticao,
  comRepeticaoEmTodasAsFases,
} from '../../../shared/exigencias/exigencias-documentais';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDeDados } from '../../cronograma/catalogos/catalogo-de-dados.service';
import { FaseEmEdicao } from '../fase-em-edicao';
import type { RepeticaoDoDocumento } from '../tipos-da-conferencia';
import { SEM_REPETICAO } from '../tipos-da-conferencia';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { repeticaoDoDocumentoNaFase } from './repeticao-do-documento-na-fase';
import { InclusaoNaRetificacao } from './inclusao-na-retificacao';

const SEM_ERROS: Readonly<Record<number, string>> = {};

/**
 * O gatilho de cada documento da fase aberta: de quem é cobrado, que dados do candidato a
 * condição pode citar e a repetição pelas ocorrências de um grupo dos formulários.
 *
 * Há documento que só se cobra de quem tem certo dado: o título de eleitor não se pede a
 * estrangeiro, a mulher nem a menor de dezoito; a quitação com o serviço militar só se pede a
 * homem maior de dezoito, e nem dele quando é indígena. A modalidade fica de fora das condições,
 * porque tem o seu próprio controle ao lado.
 */
@Injectable()
export class GatilhoDasExigenciasStore {
  private readonly inclusaoNaRetificacao = inject(InclusaoNaRetificacao, { optional: true });
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly catalogoDeDados = inject(CatalogoDeDados);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  private readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly faseDoRascunho = this.faseEmEdicao.faseDoRascunho;
  private readonly fasesDoCronograma = this.faseEmEdicao.fasesDoCronograma;

  /**
   * Os valores dos dados cujo domínio vem do próprio processo — as condições de atendimento e as
   * modalidades que ele oferta —, porque é o que ele oferta que vale, não um catálogo global.
   */
  readonly dominiosDoGatilho = computed(() =>
    dominiosDoGatilho(
      this.catalogoDeDados.dados(),
      this.store.draft().atendimento.condicoes.map((condicao) => condicao.codigo),
      this.store.modalidadesDoProcesso(),
    ),
  );

  /** Como a tela nomeia os valores desses dados: as modalidades como "código — nome". */
  readonly rotulosDoGatilho = computed(() =>
    rotulosDeModalidade(this.catalogoDeDados.dados(), this.exigencias.rotulosDasModalidades()),
  );

  /**
   * Todos os dados do catálogo que um gatilho sabe avaliar, sem a restrição de fase. É o
   * vocabulário com que a tela lê o público de uma exigência já declarada.
   *
   * A lista não se escreve aqui: acrescentar um dado é mudança de software — só serve o dado
   * que exista código sabendo resolver — e o catálogo é semeado por migration.
   */
  readonly dadosDoGatilho = computed<readonly DadoEscolhivel[]>(() =>
    dadosParaGatilho(
      this.catalogoDeDados.dados(),
      this.dominiosDoGatilho(),
      this.rotulosDoGatilho(),
    ),
  );

  readonly dadoPorCodigo = computed(
    () => new Map(this.dadosDoGatilho().map((dado) => [dado.codigo, dado])),
  );

  /** O que o rascunho diz sobre o formulário e a fase em que cada dado é conhecido. */
  readonly producaoDosDados = computed(() =>
    producaoDoRascunho(
      this.store.draft().formulario,
      fasesNoCronograma(this.fasesDoCronograma(), this.catalogoDeFases.fasePorId()),
      comEscopoPeloCodigo(this.catalogoDeDados.dados()),
      this.store.oferta.derivacoesDaOferta(),
    ),
  );

  /** Como a orientação nomeia o dado e a fase. */
  readonly nomesDaOrientacao = computed<NomesDaOrientacao>(() => {
    const nomeDoDado = new Map(
      this.catalogoDeDados.dados().map((dado) => [dado.codigo, dado.nome]),
    );
    return {
      dado: (codigo: string) => nomeDoDado.get(codigo) ?? codigo,
      fase: this.catalogoDeFases.nomeDaFase(),
    };
  });

  /**
   * O que o editor de cada documento da fase oferece e recusa: os dados que o gatilho pode citar
   * nesta fase — de qualquer formulário do processo, derivados e da classificação, já conhecidos
   * aqui — e, por condição, a recusa de fase com o que fazer para resolvê-la.
   */
  readonly gatilhoPorDocumento = computed(() => {
    const producao = this.producaoDosDados();
    const nomes = this.nomesDaOrientacao();

    return new Map(
      this.exigencias.declaracoesDaFase().map((documento) => {
        const identificador = documento.identificadorNoRascunho;
        return [identificador, this.gatilhoDoDocumento(identificador, producao, nomes)] as const;
      }),
    );
  });

  private readonly dadosDoFormulario = computed(() =>
    comEscopoPeloCodigo(this.catalogoDeDados.dados()),
  );

  private gatilhoDoDocumento(id: string, producao: ProducaoDosDados, nomes: NomesDaOrientacao) {
    const exigencia = this.exigencias.exigenciaDoDocumento(id);
    const grupo = this.exigencias.repeticaoDeclarada(id)?.grupo ?? null;
    const doGrupo = camposDaRepeticao(grupo, producao);
    const oferta = this.ofertaDoGatilho(exigencia, producao, doGrupo);
    const dados = dadosDoGatilhoNaFase(this.dadosDoFormulario(), exigencia, oferta);
    return {
      dados,
      erros: errosDasRecusas(recusasDeFaseDoGatilho(exigencia, producao, nomes, doGrupo)),
    };
  }

  private ofertaDoGatilho(
    exigencia: ExigenciaDeDocumento,
    producao: ProducaoDosDados,
    camposDaRepeticao: ReadonlySet<string>,
  ): OfertaDoGatilho {
    return {
      producao,
      dominiosDinamicos: this.dominiosDoGatilho(),
      rotulosDinamicos: this.rotulosDoGatilho(),
      citados: exigencia.condicoes.map((condicao) => condicao.dado),
      condicoes: exigencia.condicoes,
      camposDaRepeticao,
      somenteColetados: this.inclusaoNaRetificacao !== null,
    };
  }

  /**
   * A repetição de cada documento da fase pelas ocorrências de um grupo dos formulários
   * (ADR-0138, UNI-REQ-0069): a declarada ou a herdada do grupo de alternativas, os grupos que ela
   * pode escolher onde o documento é cobrado, os que não pode e por quê, e o que fazer quando a
   * escolhida deixou de valer — grupo removido, respondido depois da fase ou só na isenção.
   */
  readonly repeticaoPorDocumento = computed(
    () =>
      new Map(
        this.exigencias
          .declaracoesDaFase()
          .map((documento) => [
            documento.identificadorNoRascunho,
            repeticaoDoDocumentoNaFase(
              this.exigencias.exigenciaDoDocumento(documento.identificadorNoRascunho),
              this.exigencias.repeticaoDeclarada(documento.identificadorNoRascunho),
              this.producaoDosDados(),
              this.nomesDaOrientacao(),
            ),
          ]),
      ),
  );

  /** A repetição do documento na fase aberta, com o que o campo "Repetir por" oferece. */
  repeticaoDoDocumento(id: string): RepeticaoDoDocumento {
    return this.repeticaoPorDocumento().get(id) ?? SEM_REPETICAO;
  }

  /**
   * Declara pelas ocorrências de que grupo o documento se repete, ou nenhum. O documento que vale em
   * todas as fases continua valendo: a repetição é a mesma declaração em cada uma, como o gatilho.
   * As condições que citam campo do grupo anterior ficam, marcadas, até o operador decidir.
   */
  escolherRepeticao(id: string, valor: string): void {
    const fase = this.faseDoRascunho();
    if (fase === null) return;

    const grupo = valor === '' ? null : valor;
    const exigencias = this.store.draft().documentos;
    this.store.patchSection(
      'documentos',
      this.exigencias.valeEmTodasAsFases(id)
        ? comRepeticaoEmTodasAsFases(exigencias, this.exigencias.tipoDoDocumento(id), grupo)
        : comRepeticao(exigencias, id, grupo),
    );
  }

  /** Os dados que o gatilho do documento pode citar na fase aberta. */
  dadosDoGatilhoDoDocumento(id: string): readonly DadoEscolhivel[] {
    return this.gatilhoPorDocumento().get(id)?.dados ?? [];
  }

  /**
   * O que o editor diz quando não tem dado a oferecer: com o catálogo carregado, a falta é da
   * fase — nada do candidato é conhecido até ela —, e mandar recarregar a página não resolveria.
   */
  readonly textoSemDadosDoGatilho = computed(() =>
    this.catalogoDeDados.dados().length === 0
      ? 'O catálogo de dados do candidato não foi carregado. Recarregue a página para declarar condições.'
      : 'Nenhum dado do candidato é conhecido até esta fase para condicionar o documento.',
  );

  /** A recusa de fase de cada condição do gatilho do documento, com a orientação, pela posição. */
  errosDeFaseDoGatilho(id: string): Readonly<Record<number, string>> {
    return this.gatilhoPorDocumento().get(id)?.erros ?? SEM_ERROS;
  }

  /**
   * O que o operador perde ao dizer que o documento é de todo candidato: a restrição por
   * modalidade e as condições declaradas saem junto, porque uma exigência geral que carrega
   * gatilho é recusada pelo servidor.
   */
  avisoDeDescarteDoGatilho(id: string): string {
    if (this.ehExigidoDeTodos(id)) return '';

    const exigencia = this.exigencias.exigenciaDoDocumento(id);
    const temRestricaoDeModalidades = modalidadesDaExigencia(exigencia) !== null;
    const condicoes = clausulasDoGatilho(exigencia).length > 0;
    if (!temRestricaoDeModalidades && !condicoes) return '';

    if (temRestricaoDeModalidades && condicoes) {
      return 'Passar para "todo candidato" descarta a restrição às modalidades e as condições declaradas abaixo.';
    }
    return temRestricaoDeModalidades
      ? 'Passar para "todo candidato" descarta a restrição às modalidades.'
      : 'Passar para "todo candidato" descarta as condições declaradas abaixo.';
  }

  /**
   * O que a exigência alcança quando nenhuma condição foi declarada no editor: ou a restrição
   * por modalidade a sustenta, ou ela não é cobrada de ninguém. As duas situações têm a mesma
   * tela vazia, e dizer "de ninguém" nas duas fazia o operador desfazer a restrição que acabara
   * de declarar.
   */
  gatilhoSemCondicaoDiz(id: string): string {
    const modalidadesRestritas = modalidadesDaExigencia(this.exigencias.exigenciaDoDocumento(id));
    if (modalidadesRestritas === null) {
      return 'Sem condição declarada, este documento não é cobrado de ninguém.';
    }
    return 'Este documento é cobrado de quem concorre nas modalidades escolhidas acima. Acrescente condição para restringir mais.';
  }

  /** Se a exigência é cobrada de todo candidato — é DECLARADO, não deduzido do gatilho. */
  ehExigidoDeTodos(id: string): boolean {
    return exigidoDeTodos(this.exigencias.exigenciaDoDocumento(id));
  }

  /**
   * Declara de quem o documento é cobrado. Passar a "de todos" descarta o gatilho: o servidor
   * recusa a exigência geral que carrega condição, e guardá-la escondida a faria ressurgir na
   * próxima troca sem que ninguém a tivesse reescrito.
   */
  escolherExigidoDe(id: string, valor: string): void {
    this.exigencias.escreverGatilho(
      id,
      comExigidoDeTodos(this.exigencias.exigenciaDoDocumento(id), valor === 'todos'),
    );
  }

  /**
   * As condições que o editor devolve: a lista inteira, já renumerada. Trocar o gatilho
   * passa pelo mesmo caminho de qualquer outra edição da declaração desta fase.
   */
  escreverCondicoes(id: string, condicoes: readonly CondicaoGatilhoConfig[]): void {
    this.exigencias.escreverGatilho(id, { ...this.exigencias.exigenciaDoDocumento(id), condicoes });
  }

  /**
   * Modalidades que valem para o documento. Sem restrição, ele acompanha o que o quadro de
   * vagas oferta — derivado, não copiado: uma lista própria ficaria vazia no documento
   * recém-incluído e dependeria de alguém sincronizá-la.
   */
  modalidadesEfetivas(id: string): readonly string[] {
    const aceitas = this.exigencias.modalidades();
    const modalidadesRestritas = modalidadesDaExigencia(this.exigencias.exigenciaDoDocumento(id));
    if (modalidadesRestritas === null) return aceitas;

    const conjunto = new Set(aceitas);
    return modalidadesRestritas.filter((codigo) => conjunto.has(codigo));
  }

  /** As modalidades que o quadro de vagas oferta, como a lista de escolha as apresenta. */
  readonly modalidadesEscolhiveis = computed<readonly UiComboboxGroup[]>(() => {
    const codigos = this.exigencias.modalidades();
    if (codigos.length === 0) return [];
    const rotulos = this.exigencias.rotulosDasModalidades();
    return [
      {
        label: 'Modalidades do quadro de vagas',
        options: codigos.map((codigo) => ({ value: codigo, label: rotulos.get(codigo) ?? codigo })),
      },
    ];
  });

  /**
   * Substitui de uma vez a restrição de quem entrega o documento.
   *
   * Marcar todas as ofertadas volta ao padrão — o documento acompanha o quadro de vagas —
   * em vez de gravar uma lista que por acaso coincide com ele: a diferença aparece quando o
   * quadro muda depois, e o que acompanha o quadro acompanha a mudança.
   */
  definirModalidades(id: string, escolhidas: readonly string[]): void {
    this.exigencias.escreverGatilho(
      id,
      comModalidadesEscolhidas(
        this.exigencias.exigenciaDoDocumento(id),
        escolhidas,
        this.exigencias.modalidades(),
      ),
    );
  }
}

function errosDasRecusas(recusas: ReturnType<typeof recusasDeFaseDoGatilho>) {
  return Object.fromEntries(recusas.map(({ indice, orientacao }) => [indice, orientacao]));
}
