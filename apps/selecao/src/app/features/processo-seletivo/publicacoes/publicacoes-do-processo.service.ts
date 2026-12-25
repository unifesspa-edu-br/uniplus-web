import { itensDaConsulta } from './previstos-do-edital';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ProblemI18nService,
  coletarPaginas,
  isApiOk,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { TiposAtoApi, type TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  ProcessosSeletivosApi,
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
  type AtoDoProcessoDto,
  type CampoDivulgacaoDto,
  type ProcessoSeletivoDto,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';

import { LENDO, LeiturasEmOrdem, estaLendo, type Leitura } from '../leitura';
import { nomeDaFasePeloCodigo } from '../nome-da-fase';
import { hojeNoFusoInstitucional } from '@uniplus/shared-utils';
import { fasesDosDocumentos } from './documentos-das-fases';
import { atosQueAdmitemCorrecao } from './cadeia-de-correcao';
import { codigosQueCongelam, tiposDeDocumentoAvulso } from './tipos-de-ato-avulso';

/** O que a seção "Previstos no edital" precisa para mostrar os itens e a política a confirmar. */
export interface PrevistosLidos {
  readonly consulta: ProdutosPrevistosDoProcessoDto;
  readonly camposDeDivulgacao: readonly CampoDivulgacaoDto[];
  /** O nome de cada fase pelo código; a fase que o catálogo não nomeia aparece pelo código. */
  readonly nomeDaFase: (codigo: string) => string;
}

type RespostasDosPrevistos = Awaited<
  ReturnType<PublicacoesDoProcesso['consultarDadosDosPrevistos']>
>;

/**
 * O que a página Publicações do processo sabe: o processo, os atos já publicados e o catálogo de
 * tipos de ato. Provido pela página, e não pela raiz, porque descreve um processo só.
 *
 * Fica num serviço, e não na página, porque as seções dela leem os mesmos atos — a lista, o
 * formulário de correção — e uma publicação nova recarrega todas de uma vez.
 */
@Injectable()
export class PublicacoesDoProcesso {
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly documentosApi = inject(DocumentosEAtosDoProcessoApi);
  private readonly tiposApi = inject(TiposAtoApi);
  private readonly fasesApi = inject(TiposDeFaseApi);
  private readonly problemI18n = inject(ProblemI18nService);

  /** Distingue a leitura mais recente da que ficou para trás quando o processo muda. */
  private leituraAtual = 0;

  readonly processoId = signal<string | null>(null);
  readonly processo = signal<Leitura<ProcessoSeletivoDto>>(LENDO);
  readonly atos = signal<Leitura<readonly AtoDoProcessoDto[]>>(LENDO);
  /**
   * Uma leitura dos atos corre. A recarga mantém a lista (ou a falha) à vista até a nova chegar, e
   * este sinal é o que diz que há espera; cai na mesma tarefa em que `atos` recebe o desfecho.
   */
  private readonly relendoAtos = signal(false);
  private readonly ordemDosAtos = new LeiturasEmOrdem();
  private readonly ordemDosPrevistos = new LeiturasEmOrdem();
  readonly lendoAtos = computed(() => estaLendo(this.atos()) || this.relendoAtos());
  readonly tipos = signal<Leitura<readonly TipoAtoPublicadoDto[]>>(LENDO);
  readonly previstos = signal<Leitura<PrevistosLidos>>(LENDO);

  /**
   * O dia em que o catálogo foi lido, no fuso institucional. Fica junto dos dados e não no relógio
   * de cada avaliação: uma aba aberta através da meia-noite ofereceria a vigência do dia anterior.
   */
  private readonly diaDeReferencia = signal(hojeNoFusoInstitucional());

  readonly listaDeAtos = computed(() => {
    const leitura = this.atos();
    return leitura.estado === 'lido' ? leitura.dados : [];
  });

  private readonly listaDeTipos = computed(() => {
    const leitura = this.tipos();
    return leitura.estado === 'lido' ? leitura.dados : [];
  });

  /** Os atos que pertencem a um item do edital: o publicado e as correções dele. */
  private readonly atosDosItens = computed(() => {
    const leitura = this.previstos();
    if (leitura.estado !== 'lido') return new Set<string>();
    const itens = itensDaConsulta(leitura.dados.consulta);
    return new Set(
      itens
        .flatMap((item) => [item.ato, ...item.correcoes])
        .flatMap((ato) => (ato ? [ato.id] : [])),
    );
  });

  /** A fase dos documentos que os itens publicaram, nas fases em que a pessoa publica. */
  readonly fasesDosDocumentos = computed<ReadonlyMap<string, string>>(() => {
    const leitura = this.previstos();
    return leitura.estado === 'lido' ? fasesDosDocumentos(leitura.dados.consulta) : new Map();
  });

  /** Os tipos que o catálogo declara publicáveis como documento avulso e que vigoram hoje. */
  readonly tiposDeDocumentoAvulso = computed(() =>
    tiposDeDocumentoAvulso(this.listaDeTipos(), this.diaDeReferencia()),
  );

  /**
   * Os atos que a tela oferece para corrigir como documento avulso. Sem o catálogo não há como
   * saber quais congelam a configuração, e sem os itens previstos não há como saber quais atos são
   * de item: oferecer o edital para o servidor recusar seria pior que não oferecer. O ato de um item do edital fica de fora: ele se corrige pelo item, que pede a
   * confirmação da política de divulgação quando o item é resultado.
   */
  readonly atosCorrigiveis = computed(() =>
    this.tipos().estado === 'lido' && this.previstos().estado === 'lido'
      ? atosQueAdmitemCorrecao(this.listaDeAtos(), codigosQueCongelam(this.listaDeTipos())).filter(
          (ato) => !this.atosDosItens().has(ato.id),
        )
      : [],
  );

  /** Lê tudo o que a página mostra, para o processo indicado. */
  async abrir(id: string): Promise<void> {
    const leitura = ++this.leituraAtual;
    this.processoId.set(id);
    this.processo.set(LENDO);
    this.atos.set(LENDO);
    this.tipos.set(LENDO);
    this.previstos.set(LENDO);
    this.diaDeReferencia.set(hojeNoFusoInstitucional());
    await Promise.all([
      this.lerProcesso(id, leitura).then(() => this.lerPrevistosDoProcessoPublicado(id, leitura)),
      this.lerAtos(id),
      this.lerTipos(leitura),
    ]);
  }

  /** Relê os itens que o edital declara, por exemplo depois de publicar um. */
  async recarregarPrevistos(): Promise<void> {
    const processoId = this.processoId();
    if (processoId === null) return;
    if (this.previstos().estado === 'falha') this.previstos.set(LENDO);
    await this.lerPrevistos(processoId, this.leituraAtual);
  }

  /** Relê os atos do processo em tela, por exemplo depois de publicar um. */
  async recarregarAtos(): Promise<void> {
    const processoId = this.processoId();
    if (processoId === null) return;
    await this.lerAtos(processoId);
  }

  async recarregarTipos(): Promise<void> {
    this.tipos.set(LENDO);
    this.diaDeReferencia.set(hojeNoFusoInstitucional());
    await this.lerTipos(this.leituraAtual);
  }

  async recarregarProcesso(): Promise<void> {
    const processoId = this.processoId();
    if (processoId === null) return;
    this.processo.set(LENDO);
    await this.lerProcesso(processoId, this.leituraAtual);
    await this.lerPrevistosDoProcessoPublicado(processoId, this.leituraAtual);
  }

  private async lerProcesso(processoId: string, leitura: number): Promise<void> {
    const resultado = await firstValueFrom(this.api.obter(processoId));
    if (leitura !== this.leituraAtual) return;

    this.processo.set(
      isApiOk(resultado)
        ? { estado: 'lido', dados: resultado.data }
        : { estado: 'falha', mensagem: this.problemI18n.resolve(resultado.problem).title },
    );
  }

  /** O processo em rascunho ainda não tem edital vigente, e portanto nenhum item a publicar. */
  private async lerPrevistosDoProcessoPublicado(
    processoId: string,
    leitura: number,
  ): Promise<void> {
    const processo = this.processo();
    if (
      processo.estado !== 'lido' ||
      processo.dados.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO
    )
      return;
    await this.lerPrevistos(processoId, leitura);
  }

  private async lerPrevistos(processoId: string, leitura: number): Promise<void> {
    const aindaVale = this.ordemDosPrevistos.iniciar();
    const dados = await this.consultarDadosDosPrevistos(processoId);
    if (leitura !== this.leituraAtual || !aindaVale()) return;
    this.guardarPrevistos(dados);
  }

  private consultarDadosDosPrevistos(processoId: string) {
    return Promise.all([
      firstValueFrom(this.documentosApi.obterProdutosPrevistos(processoId)),
      firstValueFrom(this.documentosApi.listarCamposDivulgacao()),
      firstValueFrom(coletarPaginas((cursor) => this.fasesApi.listar({ cursor }))),
    ]);
  }

  private guardarPrevistos([consulta, campos, fases]: RespostasDosPrevistos): void {
    // Sem a consulta não há o que publicar. Os nomes das fases e dos campos da política só
    // traduzem códigos: faltando um deles, a seção continua útil, com o código no lugar.
    if (!isApiOk(consulta)) {
      this.previstos.set({
        estado: 'falha',
        mensagem: motivoDaRecusa(consulta.problem),
      });
      return;
    }
    this.previstos.set({
      estado: 'lido',
      dados: this.prepararPrevistos(consulta.data, campos, fases),
    });
  }

  private prepararPrevistos(
    consulta: ProdutosPrevistosDoProcessoDto,
    campos: RespostasDosPrevistos[1],
    fases: RespostasDosPrevistos[2],
  ): PrevistosLidos {
    return {
      consulta,
      camposDeDivulgacao: isApiOk(campos) ? campos.data : [],
      nomeDaFase: nomeDaFasePeloCodigo(isApiOk(fases) ? fases.data : []),
    };
  }

  private async lerAtos(processoId: string): Promise<void> {
    const aindaVale = this.ordemDosAtos.iniciar();
    this.relendoAtos.set(true);
    const resultado = await firstValueFrom(this.documentosApi.listarAtosDoProcesso(processoId));
    if (!aindaVale()) return;

    this.atos.set(
      isApiOk(resultado)
        ? { estado: 'lido', dados: resultado.data }
        : { estado: 'falha', mensagem: motivoDaRecusa(resultado.problem) },
    );
    this.relendoAtos.set(false);
  }

  private async lerTipos(leitura: number): Promise<void> {
    // A série completa: o ato já publicado cujo tipo teve a vigência encerrada ainda precisa
    // dizer se o tipo congela. Quais tipos podem ser escolhidos é definido por `tiposDeDocumentoAvulso`.
    const resultado = await firstValueFrom(
      coletarPaginas((cursor) => this.tiposApi.listar({ cursor, vigentes: false })),
    );
    if (leitura !== this.leituraAtual) return;

    this.tipos.set(
      isApiOk(resultado)
        ? { estado: 'lido', dados: resultado.data }
        : { estado: 'falha', mensagem: this.problemI18n.resolve(resultado.problem).title },
    );
  }
}
