import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { ProblemI18nService, isApiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  DocumentoDoResultadoApi,
  type ImpedimentosDaPublicacaoDto,
  type ItemDoResultado,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';

/** Repetir a conferência não muda a resposta: sem acesso, item inexistente ou que não se aplica. */
const RECUSAS_DEFINITIVAS: readonly number[] = [403, 404, 422];

/** A conferência do que impede publicar um item. Quem decide o que impede é a API. */
@Injectable()
export class SituacaoDoResultado {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly conferencias = new LeiturasEmOrdem();
  private item: ItemDoResultado | null = null;

  private readonly conferido = signal<ImpedimentosDaPublicacaoDto | null>(null);
  private readonly emConferencia = signal(false);
  private readonly falhaAoConferir = signal<string | null>(null);
  private readonly recusaAoConferir = signal<string | null>(null);

  /** A última conferência lida; continua na tela enquanto se confere de novo. */
  readonly impedimentos = this.conferido.asReadonly();
  readonly conferindo = this.emConferencia.asReadonly();
  readonly falhaDaConferencia = this.falhaAoConferir.asReadonly();
  readonly recusaDaConferencia = this.recusaAoConferir.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.conferencias.descartar());
  }

  async abrir(item: ItemDoResultado): Promise<void> {
    this.item = item;
    this.conferencias.descartar();
    this.conferido.set(null);
    this.emConferencia.set(false);
    await this.conferir();
  }

  /** Com uma conferência em curso, não há o que pedir. */
  async conferir(): Promise<void> {
    const item = this.item;
    if (item === null || this.emConferencia()) return;
    const aindaVale = this.comecarConferencia();
    const resposta = await firstValueFrom(this.api.consultarImpedimentos(item));
    if (!aindaVale()) return;
    this.emConferencia.set(false);
    if (isApiOk(resposta)) this.conferido.set(resposta.data);
    else this.recusarConferencia(resposta.problem);
  }

  private comecarConferencia(): () => boolean {
    this.emConferencia.set(true);
    this.falhaAoConferir.set(null);
    this.recusaAoConferir.set(null);
    return this.conferencias.iniciar();
  }

  private recusarConferencia(problema: ProblemDetails): void {
    const mensagem = this.problemI18n.resolve(problema).title;
    if (!RECUSAS_DEFINITIVAS.includes(problema.status)) return this.falhaAoConferir.set(mensagem);
    // Sem poder conferir, o que já estava na tela não vale mais.
    this.conferido.set(null);
    this.recusaAoConferir.set(mensagem);
  }
}
