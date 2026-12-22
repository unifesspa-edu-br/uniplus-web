import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { textoDoServidorPodeSerExibido, type ProblemDetails } from '@uniplus/shared-core/http';
import type { DocumentoAPublicarDto } from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { classificarDocumentos } from '../wizard/shared/hidratacao';
import { AnexoEditalComponent } from '../wizard/shared/anexo-edital/anexo-edital.component';
import { AnexosDoEditalComponent } from '../wizard/shared/anexos-do-edital/anexos-do-edital.component';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { recusasParaOsAnexos } from '../wizard/passos/revisao/recusas-no-campo';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { AtoDaPublicacaoComponent } from '../wizard/passos/revisao/secoes/ato-da-publicacao.component';
import { AcaoDePublicarRascunhoComponent } from './acao-de-publicar-rascunho.component';
import { RecusasDaPublicacaoComponent } from '../wizard/passos/revisao/secoes/recusas-da-publicacao.component';
import { LeituraDoAtoPublicado } from '../wizard/shared/leitura-do-ato-publicado';

type Estado =
  | { tipo: 'carregando' | 'permitido' | 'sem_permissao' | 'falha' }
  | { tipo: 'recusado'; problema: ProblemDetails; status: number };

@Component({
  selector: 'sel-publicacao-do-rascunho',
  imports: [
    FalhaDaApiComponent,
    AnexoEditalComponent,
    AnexosDoEditalComponent,
    AtoDaPublicacaoComponent,
    RecusasDaPublicacaoComponent,
    AcaoDePublicarRascunhoComponent,
  ],
  templateUrl: './publicacao-do-rascunho.component.html',
  providers: [LeituraDoAtoPublicado],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicacaoDoRascunhoComponent {
  protected readonly textoDoServidorPodeSerExibido = textoDoServidorPodeSerExibido;
  readonly motivoDoImpedimento = input<string | null>(null);
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly permissoes = inject(PermissoesService);
  private readonly envio = inject(EnvioDoEdital);
  private readonly injetor = inject(Injector);
  protected readonly publicacao = computed(() => this.injetor.get(PublicacaoDoProcesso));
  protected readonly recusas = inject(RecusasDaPublicacao);
  protected readonly estado = signal<Estado>({ tipo: 'carregando' });
  protected readonly podePublicar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosPublicar),
  );
  protected readonly recusasParaOsAnexos = recusasParaOsAnexos(this.recusas);

  constructor() {
    effect(() => {
      const id = this.store.processoSeletivoId();
      if (id && this.podePublicar()) untracked(() => void this.carregar(id));
    });
  }

  protected tentarNovamente(): void {
    const id = this.store.processoSeletivoId();
    if (id) void this.carregar(id);
  }

  private async carregar(id: string): Promise<void> {
    this.estado.set({ tipo: 'carregando' });
    try {
      const resposta = await this.envio.listarDocumentos(id);
      if (this.store.processoSeletivoId() !== id) return;
      if (!resposta.ok) {
        this.estado.set({ tipo: 'recusado', problema: resposta.problem, status: resposta.status });
        return;
      }
      this.aplicarDocumentos(resposta.data);
    } catch {
      this.estado.set({ tipo: 'falha' });
    }
  }

  private aplicarDocumentos(documentos: readonly DocumentoAPublicarDto[]): void {
    const { vinculo, escolha } = classificarDocumentos(documentos);
    this.store.projetarSecao('identificacao', { uploads: vinculo ? [vinculo] : [] });
    this.store.documentosParaEscolha.set(escolha);
    this.estado.set({ tipo: 'permitido' });
  }
}
