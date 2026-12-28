import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { ProblemI18nService, isApiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  DocumentoDoResultadoApi,
  ExigenciaDoCalculoCodigo,
  SituacaoDoDocumentoDoResultadoCodigo,
  type ImpedimentosDaPublicacaoDto,
  type ItemDoResultado,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { DocumentoGerado } from '../documento-gerado/documento-gerado.service';
import { LeiturasEmOrdem } from '../../leitura';

/** Repetir a conferência não muda a resposta: sem acesso, item inexistente ou que não se aplica. */
const RECUSAS_DEFINITIVAS: readonly number[] = [403, 404, 422];

export function geraDocumento(dados: ImpedimentosDaPublicacaoDto | null): boolean {
  return dados?.exigencia.codigo === ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO;
}

/**
 * A conferência do que impede publicar um item, e o que ela diz sobre o documento gerado. Quem
 * decide o que se pode fazer é a API; aqui só se lê.
 */
@Injectable()
export class SituacaoDoResultado {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly gerado = inject(DocumentoGerado);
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
  /** Uma conferência e um pedido de geração não correm juntos. */
  readonly ocupado = computed(() => this.gerado.pedindo() || this.emConferencia());

  /** Há um documento pedido que a tela ainda não leu. */
  readonly documentoPorLer = computed(
    () => this.gerado.documento() === null && (this.conferido()?.documento ?? null) !== null,
  );

  /** A conferência não vale mais: a geração foi recusada ou o documento mudou depois dela. */
  readonly conferenciaVencida = computed(() => {
    if (this.gerado.recusaDaGeracao() !== null) return true;
    const documento = this.gerado.documento();
    const conferencia = this.conferido();
    if (conferencia === null || documento === null) return false;
    if (documento.situacao.codigo === SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO) return false;
    const visto = conferencia.documento;
    return visto?.id !== documento.id || visto.situacao.codigo !== documento.situacao.codigo;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.conferencias.descartar());
  }

  async abrir(item: ItemDoResultado): Promise<void> {
    this.item = item;
    this.conferencias.descartar();
    this.gerado.abrir(item);
    this.conferido.set(null);
    this.emConferencia.set(false);
    await this.conferir();
  }

  /** A pessoa pede para conferir de novo: com uma conferência em curso, não há o que pedir. */
  async conferir(): Promise<void> {
    if (this.emConferencia()) return;
    await this.reconferir();
  }

  /** Depois de publicar ou de uma recusa: a conferência em curso é anterior ao fato e não vale. */
  async reconferir(): Promise<void> {
    const item = this.item;
    if (item === null || this.gerado.pedindo()) return;
    const aindaVale = this.comecarConferencia();
    const resposta = await firstValueFrom(this.api.consultarImpedimentos(item));
    if (!aindaVale()) return;
    this.emConferencia.set(false);
    if (!isApiOk(resposta)) return this.recusarConferencia(resposta.problem);
    this.receberConferencia(resposta.data);
    await this.gerado.ler();
  }

  async gerar(): Promise<void> {
    if (!this.emConferencia()) await this.gerado.gerar();
  }

  private comecarConferencia(): () => boolean {
    this.emConferencia.set(true);
    this.falhaAoConferir.set(null);
    this.recusaAoConferir.set(null);
    this.gerado.esquecerRecusa();
    return this.conferencias.iniciar();
  }

  private receberConferencia(dados: ImpedimentosDaPublicacaoDto): void {
    this.conferido.set(dados);
    this.gerado.seguir(dados.documento?.id ?? null);
  }

  private recusarConferencia(problema: ProblemDetails): void {
    const mensagem = this.problemI18n.resolve(problema).title;
    if (!RECUSAS_DEFINITIVAS.includes(problema.status)) return this.falhaAoConferir.set(mensagem);
    // Sem poder conferir, o que já estava na tela não serve de base para ação alguma.
    this.conferido.set(null);
    this.gerado.esquecer();
    this.recusaAoConferir.set(mensagem);
  }
}
