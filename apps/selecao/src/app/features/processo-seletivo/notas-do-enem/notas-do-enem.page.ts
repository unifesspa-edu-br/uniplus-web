import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  acompanharLeitura,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { podeResolverConflitoDoInep } from '../../../acesso/capacidades-na-banca';
import { rotaDoAcompanhamento } from '../../acompanhamento/processo/aba-do-processo';
import { EnvioAoInepComponent } from './envio-ao-inep.component';
import { FimDaImportacaoComponent } from './fim-da-importacao/fim-da-importacao.component';
import { ImportacaoDeNotasComponent } from './importacao-de-notas.component';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';

/**
 * Notas do ENEM do processo: o envio dos CPFs dos inscritos ao INEP e a importação do arquivo de
 * retorno, cada um num card com a própria edição do ENEM. A etapa é a única do processo que recebe
 * a nota do ENEM, então só a edição é escolhida.
 *
 * Só orquestra. O que vale para cada envio e cada importação é decidido pelo servidor, contra o
 * edital divulgado; a página lê o que ele devolve e mostra as recusas dele.
 */
@Component({
  selector: 'sel-notas-do-enem',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    EnvioAoInepComponent,
    FalhaDeLeituraComponent,
    FimDaImportacaoComponent,
    IndicadorDaLeituraDirective,
    ImportacaoDeNotasComponent,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  providers: [NotasDoEnemDoProcesso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notas-do-enem.page.html',
  styleUrls: ['./compartilhado.css', './notas-do-enem.page.css'],
})
export class NotasDoEnemPage {
  private readonly rota = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly notas = inject(NotasDoEnemDoProcesso);
  protected readonly podeResolverConflitoDoInep = podeResolverConflitoDoInep;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly leituraDoProcesso = acompanharLeitura({
    falha: computed(() => {
      const processo = this.notas.processo();
      return processo.estado === 'falha' ? processo.mensagem : null;
    }),
    pendente: computed(() => this.notas.processo().estado === 'lendo'),
    recarregar: () => void this.notas.recarregarProcesso(),
    registro: this.notas.processoId,
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  /** A etapa cuja importação se confirma; nula para quem não consulta o retorno. */
  protected readonly etapaDaImportacao = computed(() => {
    const processoSeletivoId = this.notas.processoId();
    const escopo = this.notas.escopoPronto();
    if (processoSeletivoId === null || escopo === null) return null;
    if (!this.notas.capacidades().consultarRetornoDoInep) return null;
    return { processoSeletivoId, etapaId: escopo.etapa.id };
  });

  constructor() {
    this.rota.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      const id = parametros.get('id');
      if (id === null) return;
      void this.notas.abrir(id);
    });
  }
}
