import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  API_MAX_PAGE_SIZE,
  ApiResult,
  lookupCompleto,
  textoDaRecusaOuTitulo,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { AcoesSobreAssinantes } from './acoes-sobre-assinantes';
import { AssinantesStore } from './assinantes.store';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';
import { unidadesDeDestino } from './unidades-de-destino';

/** As recusas que dizem respeito à unidade escolhida: ficam no campo, com o diálogo aberto. */
const RECUSAS_DO_DESTINO: ReadonlySet<string> = new Set([
  'uniplus.configuracao.cadastro_de_assinantes.unidade_nao_ativa',
  'uniplus.configuracao.cadastro_de_assinantes.unidade_de_destino_igual_atual',
]);

/** A transferência de um assinante para outra unidade. */
@Injectable()
export class TransferenciaDeAssinante {
  private readonly api = inject(AssinantesApi);
  private readonly unidadesApi = inject(UnidadesApi);
  private readonly store = inject(AssinantesStore);
  private readonly escrita = inject(EscritaDosAssinantes);
  private readonly acoes = inject(AcoesSobreAssinantes);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly unidades = lookupCompleto(
    (cursor) => this.unidadesApi.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    inject(DestroyRef),
  );

  readonly assinante = signal<AssinanteDto | null>(null);
  readonly destino = signal('');
  readonly erro = signal<string | null>(null);
  readonly carregandoUnidades = this.unidades.pendente;
  readonly falhaDasUnidades = computed(() =>
    this.unidades.comErro() ? 'Não foi possível carregar as unidades.' : null,
  );
  readonly destinos = computed(() =>
    unidadesDeDestino(this.unidades.opcoes(), this.store.unidadeId()),
  );

  constructor() {
    effect(() => {
      this.store.unidadeId();
      untracked(() => this.assinante.set(null));
    });
  }

  abrir(assinante: AssinanteDto): void {
    if (this.escrita.gravando()) return;
    this.destino.set('');
    this.erro.set(null);
    this.assinante.set(assinante);
    this.recarregarUnidades();
  }

  fechar(): void {
    if (!this.escrita.escrevendo()) this.assinante.set(null);
  }

  recarregarUnidades(): void {
    this.unidades.recarregar();
  }

  escolher(unidadeId: string): void {
    this.destino.set(unidadeId);
    this.erro.set(null);
  }

  confirmar(): void {
    const unidadeId = this.store.unidadeId();
    const assinante = this.assinante();
    if (unidadeId === null || assinante === null || this.escrita.gravando()) return;
    if (!this.destino()) return this.erro.set('Selecione a unidade de destino.');
    const { id, versaoDoCadastro } = assinante;
    const envio = this.api.transferir(unidadeId, id, versaoDoCadastro, this.destino());
    this.escrita.executar(envio, (result) => this.concluir(result));
  }

  private concluir(result: ApiResult<AssinanteDto>): void {
    if (!result.ok && RECUSAS_DO_DESTINO.has(result.problem.code)) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      return this.recusarDestino(textoDaRecusaOuTitulo(result.problem, titulo));
    }
    this.assinante.set(null);
    this.acoes.concluir(result, 'Assinante transferido.');
  }

  /** Com o diálogo já fechado pela troca de unidade, a recusa só chega pelo aviso. */
  private recusarDestino(texto: string): void {
    if (this.assinante() !== null) return this.erro.set(texto);
    this.notifications.warning(this.escrita.aviso(texto));
  }
}
