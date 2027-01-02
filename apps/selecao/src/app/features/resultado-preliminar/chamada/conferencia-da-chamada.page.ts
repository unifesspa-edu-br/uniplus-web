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
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { ehRecusaDefinitiva, useApiResource, type ApiFailure } from '@uniplus/shared-core/http';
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
import { ListaDaChamadaComponent } from './lista-da-chamada.component';
import { PessoasDoResultadoComponent } from './pessoas-do-resultado.component';
import { PoliticaDaChamadaComponent } from './politica-da-chamada.component';
import { PublicacaoDaConferenciaComponent } from './publicacao-da-conferencia.component';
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
    ListaDaChamadaComponent,
    ListaDeDadosComponent,
    PageHeaderComponent,
    PessoasDoResultadoComponent,
    PoliticaDaChamadaComponent,
    PublicacaoDaConferenciaComponent,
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
  private readonly lista = viewChild(ListaDaChamadaComponent);
  private readonly politicaLida = viewChild(PoliticaDaChamadaComponent);
  protected readonly divulgacao = computed(() => this.politicaLida()?.divulgacao() ?? null);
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
  private readonly registro = computed(() => {
    const chamada = this.chamada();
    return `${chamada.processoId}|${chamada.faseId}|${chamada.chamadaId}|${chamada.produtoId}`;
  });
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.area()?.nativeElement,
    { registro: this.registro },
  );
  protected readonly conferencia = this.ultimaConferencia();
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
  protected readonly fechando = computed(() => this.lista()?.fechando() ?? false);
  protected readonly motivoParaNaoConferir = computed(() => {
    if (this.lendo()) return 'conferencia-em-andamento';
    return this.fechando() ? 'resultado-documento-andamento' : null;
  });
  /** Só com a conferência lida agora se fecha a lista. */
  protected readonly esperaDaConferencia = computed(() => {
    if (this.lendo()) return 'conferencia-em-andamento';
    return this.leitura.situacao() === 'lida' ? null : 'conferencia-por-reler';
  });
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
    this.manterOFocoNaRecusa();
  }

  /** Só a pedido de quem confere. */
  protected conferirDeNovo(): void {
    if (this.lendo() || this.fechando()) return;
    this.pedidoDeNovo.set(true);
    this.lista()?.esquecerRecusa();
    this.recurso.reload();
  }

  protected relerDepoisDoPedido(): void {
    this.pedidoDeNovo.set(false);
    this.recurso.reler();
  }

  protected retirarSemAcesso(recusa: ApiFailure): void {
    this.recurso.aplicar(recusa);
  }

  /**
   * A última conferência lida desta conta e desta chamada: continua na tela enquanto é relida, e
   * quando a releitura falha. A recusa de acesso a retira.
   */
  private ultimaConferencia(): Signal<ConferenciaDoResultadoPreliminar | null> {
    return linkedSignal({
      source: () => ({
        dono: `${this.conta()}|${this.registro()}`,
        resposta: this.recurso.value(),
      }),
      computation: ({ dono, resposta }, anterior) => {
        if (resposta?.ok) return resposta.data;
        const manter = anterior?.source.dono === dono && !ehRecusaDefinitiva(resposta?.problem);
        return manter ? anterior.value : null;
      },
    });
  }

  /** O que a recusa retira leva o foco junto: ele vai para a área da conferência. */
  private manterOFocoNaRecusa(): void {
    let exibida = false;
    effect(() => {
      if (this.conferencia()) {
        exibida = true;
        return;
      }
      const situacao = this.leitura.situacao();
      if (!exibida || (situacao !== 'nao-encontrada' && situacao !== 'acesso-negado')) return;
      exibida = false;
      const area = this.area()?.nativeElement;
      const foco = document.activeElement;
      if (area && (foco === document.body || area.contains(foco))) area.focus();
    });
  }

  /** As pessoas só são relidas depois de a nova conferência dizer que a conta ainda as vê. */
  private relerAsPessoasComANovaConferencia(): void {
    effect(() => {
      const lida = this.leitura.situacao() === 'lida';
      const autorizada = !this.lendo() && lida && this.conferencia()?.contaPodeVerPessoas;
      if (autorizada && this.pedidoDeNovo()) untracked(() => this.pessoas()?.recomecar());
    });
  }
}
