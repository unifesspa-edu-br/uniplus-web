import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
  effect,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  conferenciaDoResultadoPreliminarRequest,
  type ChamadaDoResultado,
  type ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import {
  DadoDirective,
  EstadoDaLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { acompanharTrilha, lerNomeDoProcesso } from '../../classificacao/trilha-da-classificacao';
import { nivelDoResultadoPreliminar } from '../trilha-do-resultado';
import { BancasDoResultadoComponent } from './bancas-do-resultado.component';
import { EnvioDosDocumentosComponent } from './envio-dos-documentos.component';
import { OQueImpedePublicarComponent } from './o-que-impede-publicar.component';
import { PessoasDoResultadoComponent } from './pessoas-do-resultado.component';
import { PoliticaDaChamadaComponent } from './politica-da-chamada.component';
import { resumoDaConferencia } from './resumo-da-conferencia';

/** O que se confere antes de publicar o resultado preliminar de uma chamada. */
@Component({
  selector: 'sel-conferencia-da-chamada',
  standalone: true,
  imports: [
    BancasDoResultadoComponent,
    DadoDirective,
    EnvioDosDocumentosComponent,
    EstadoDaLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListaDeDadosComponent,
    OQueImpedePublicarComponent,
    PageHeaderComponent,
    PessoasDoResultadoComponent,
    PoliticaDaChamadaComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conferencia-da-chamada.page.html',
  styleUrl: './conferencia-da-chamada.page.css',
})
export class ConferenciaDaChamadaPage {
  readonly id = input.required<string>();
  readonly faseId = input.required<string>();
  readonly chamadaId = input.required<string>();
  readonly produtoId = input.required<string>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');
  private readonly pessoas = viewChild(PessoasDoResultadoComponent);
  private readonly usuario = inject(UserContextService);
  /** Com a conta, para o que uma não vê não ficar na tela quando entra outra. */
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));
  protected readonly chamada = computed<ChamadaDoResultado>(() => ({
    processoId: this.id(),
    faseId: this.faseId(),
    chamadaId: this.chamadaId(),
    produtoId: this.produtoId(),
  }));

  private readonly recurso = useApiResource<ConferenciaDoResultadoPreliminar>(() =>
    this.conta() === null
      ? undefined
      : conferenciaDoResultadoPreliminarRequest(this.basePath, this.chamada()),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.area()?.nativeElement,
    {
      registro: computed(() => {
        const chamada = this.chamada();
        return `${chamada.processoId}|${chamada.faseId}|${chamada.chamadaId}|${chamada.produtoId}`;
      }),
    },
  );
  protected readonly conferencia = computed(() => {
    const resposta = this.recurso.value();
    return resposta?.ok ? resposta.data : null;
  });
  protected readonly resumo = computed(() => {
    const conferencia = this.conferencia();
    return conferencia ? resumoDaConferencia(conferencia) : [];
  });
  protected readonly descricao = computed(() => {
    const conferencia = this.conferencia();
    if (!conferencia) return '';
    const { faseNome, chamadaNumero, ciclo } = conferencia;
    return `${faseNome} · ${chamadaNumero}ª chamada · ciclo ${ciclo}`;
  });

  protected readonly lendo = this.recurso.isLoading;
  /** A pessoa pediu para conferir de novo, nesta chamada. */
  private readonly pedidoDeNovo = linkedSignal({ source: this.chamada, computation: () => false });
  protected readonly anuncio = computed(() => {
    if (!this.pedidoDeNovo()) return '';
    if (this.lendo()) return 'Conferindo de novo…';
    return this.leitura.situacao() === 'lida' ? 'Conferência atualizada.' : '';
  });

  constructor() {
    acompanharTrilha(lerNomeDoProcesso(this.id), () => [
      nivelDoResultadoPreliminar(this.id()),
      { label: 'Conferência da chamada' },
    ]);
    this.relerAsPessoasComANovaConferencia();
  }

  /** Só a pedido de quem confere. */
  protected conferirDeNovo(): void {
    if (this.lendo()) return;
    this.pedidoDeNovo.set(true);
    this.recurso.reload();
  }

  /** As pessoas só são relidas depois de a nova conferência dizer que a conta ainda as vê. */
  private relerAsPessoasComANovaConferencia(): void {
    effect(() => {
      const autorizada = !this.lendo() && this.conferencia()?.contaPodeVerPessoas;
      if (autorizada && this.pedidoDeNovo()) untracked(() => this.pessoas()?.recomecar());
    });
  }
}
