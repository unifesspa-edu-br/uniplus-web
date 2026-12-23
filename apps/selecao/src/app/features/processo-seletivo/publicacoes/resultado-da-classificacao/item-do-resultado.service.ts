import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { ProblemI18nService, isApiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type ItemDoResultado,
  type ProdutoPrevistoDto,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';
import {
  ehResultado,
  itensDaConsulta,
  nomeDoProduto,
  politicaDoItem,
  type PoliticaParaConfirmar,
} from '../previstos-do-edital';

interface ItemLido {
  readonly item: ProdutoPrevistoDto;
  /** A política de divulgação a confirmar; `null` quando o item não é resultado. */
  readonly politica: PoliticaParaConfirmar | null;
}

/** O item do edital que a tela do resultado publica, como a API o declara. */
@Injectable()
export class ItemDoResultadoLido {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leituras = new LeiturasEmOrdem();
  private alvo: ItemDoResultado | null = null;

  private readonly lido = signal<ItemLido | null>(null);
  private readonly emLeitura = signal(false);
  private readonly falhaAoLer = signal<string | null>(null);

  /** O último item lido; continua na tela, e no formulário aberto, enquanto se relê. */
  readonly item = computed(() => this.lido()?.item ?? null);
  readonly politica = computed(() => this.lido()?.politica ?? null);
  readonly nome = computed(() => {
    const item = this.item();
    return item === null ? null : nomeDoProduto(item);
  });
  readonly lendo = this.emLeitura.asReadonly();
  readonly falha = this.falhaAoLer.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leituras.descartar());
  }

  async abrir(alvo: ItemDoResultado): Promise<void> {
    this.alvo = alvo;
    this.lido.set(null);
    await this.reler();
  }

  async reler(): Promise<void> {
    const alvo = this.alvo;
    if (alvo === null) return;
    const aindaVale = this.leituras.iniciar();
    this.emLeitura.set(true);
    this.falhaAoLer.set(null);
    const resposta = await firstValueFrom(this.api.obterProdutosPrevistos(alvo.processoSeletivoId));
    if (!aindaVale()) return;
    if (!isApiOk(resposta)) {
      this.falhaAoLer.set(this.problemI18n.resolve(resposta.problem).title);
    } else {
      await this.receber(resposta.data, alvo.produtoId, aindaVale);
    }
    if (aindaVale()) this.emLeitura.set(false);
  }

  private async receber(
    consulta: ProdutosPrevistosDoProcessoDto,
    produtoId: string,
    aindaVale: () => boolean,
  ): Promise<void> {
    const item = itensDaConsulta(consulta).find(({ id }) => id === produtoId);
    if (item === undefined) return this.lido.set(null);
    const campos = ehResultado(item) ? await this.lerCampos() : [];
    if (!aindaVale()) return;
    const politica = politicaDoItem(item, consulta.politicaDeDivulgacao, campos);
    this.lido.set({ item, politica });
  }

  /** Sem os nomes, a política mostra os códigos dos campos. */
  private async lerCampos() {
    const resposta = await firstValueFrom(this.api.listarCamposDivulgacao());
    return isApiOk(resposta) ? resposta.data : [];
  }
}
