import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { ProblemI18nService, isApiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type ItemDoResultado,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';
import { itensDaConsulta, nomeDoProduto } from '../previstos-do-edital';

/** O item do edital que a tela do resultado confere, como a API o declara. */
@Injectable()
export class ItemDoResultadoLido {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leituras = new LeiturasEmOrdem();
  private alvo: ItemDoResultado | null = null;

  private readonly nomeLido = signal<string | null>(null);
  private readonly emLeitura = signal(false);
  private readonly falhaAoLer = signal<string | null>(null);

  readonly nome = this.nomeLido.asReadonly();
  readonly lendo = this.emLeitura.asReadonly();
  readonly falha = this.falhaAoLer.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leituras.descartar());
  }

  async abrir(alvo: ItemDoResultado): Promise<void> {
    this.alvo = alvo;
    this.nomeLido.set(null);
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
    this.emLeitura.set(false);
    if (!isApiOk(resposta)) {
      this.falhaAoLer.set(this.problemI18n.resolve(resposta.problem).title);
      return;
    }
    this.nomear(resposta.data, alvo.produtoId);
  }

  private nomear(consulta: ProdutosPrevistosDoProcessoDto, produtoId: string): void {
    const item = itensDaConsulta(consulta).find(({ id }) => id === produtoId);
    this.nomeLido.set(item ? nomeDoProduto(item) : null);
  }
}
