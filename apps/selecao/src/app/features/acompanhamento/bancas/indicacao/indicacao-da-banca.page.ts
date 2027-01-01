import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasRequest,
  type AnalisesComBancasDto,
  type LocalDaFase,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
  type SituacaoDaLeitura,
} from '@uniplus/shared-ui/components';

import { parametrosDaAba, rotaDoAcompanhamento } from '../../processo/aba-do-processo';
import { distribuiPessoas } from '../distribuicao/analise-da-distribuicao.component';
import { EnviosDaIndicacao } from './envios-da-indicacao';
import { PessoasDaAnaliseComponent } from './pessoas-da-analise.component';
import { aceitaIndicacao } from './regras-da-indicacao';
import { TEXTO_DO_ENCAMINHAMENTO_PELO_SISTEMA } from './textos-da-indicacao';

interface Releitura {
  readonly fase: string;
  readonly analises: AnalisesComBancasDto | null;
  readonly situacao: SituacaoDaLeitura;
}

/**
 * As pessoas de uma análise, para a unidade que cuida das bancas: a situação de cada uma e, no modo
 * manual, a indicação da banca. A análise vem da rota.
 */
@Component({
  selector: 'sel-indicacao-da-banca-page',
  standalone: true,
  imports: [
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    PessoasDaAnaliseComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [EnviosDaIndicacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicacao-da-banca.page.html',
  styleUrl: './indicacao.css',
})
export class IndicacaoDaBancaPage {
  readonly id = input.required<string>();
  readonly faseId = input.required<string>();
  readonly analiseId = input.required<string>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly analises = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, { processoId: this.id(), faseId: this.faseId() }),
  );
  protected readonly leituraDasAnalises = acompanharLeituraDaTela(
    this.analises,
    () => this.host.nativeElement.querySelector('h1'),
    { registro: computed(() => `${this.id()}|${this.faseId()}`) },
  );
  /**
   * As últimas análises lidas ficam em tela enquanto a releitura está em curso ou falha, para não
   * se perder a seleção. Recusada a leitura, a pessoa deixou de poder vê-las.
   */
  private readonly lidas = linkedSignal<Releitura, AnalisesComBancasDto | null>({
    source: () => ({
      fase: `${this.id()}|${this.faseId()}`,
      analises: this.analises.data() ?? null,
      situacao: this.leituraDasAnalises.situacao(),
    }),
    computation: ({ fase, analises, situacao }, anterior) => {
      if (situacao === 'lida') return analises;
      if (situacao !== 'lendo' && situacao !== 'falha') return null;
      return anterior?.source.fase === fase ? anterior.value : null;
    },
  });
  protected readonly situacao = computed(() =>
    this.lidas() === null ? this.leituraDasAnalises.situacao() : 'lida',
  );
  protected readonly analise = computed(
    () =>
      this.lidas()
        ?.analises.filter(distribuiPessoas)
        .find((item) => item.bancaDeclaradaId === this.analiseId()) ?? null,
  );
  protected readonly aceita = computed(() => {
    const analise = this.analise();
    return analise !== null && aceitaIndicacao(analise.formaDeEncaminhamento);
  });
  protected readonly textoDoEncaminhamento = TEXTO_DO_ENCAMINHAMENTO_PELO_SISTEMA;
  protected readonly local = computed<LocalDaFase>(() => ({
    processoId: this.id(),
    faseId: this.faseId(),
  }));

  protected readonly rotaDoProcesso = computed(() => rotaDoAcompanhamento(this.id()));
  protected readonly abaDasBancas = parametrosDaAba('bancas');

  protected relerAnalises(): void {
    this.analises.reload();
  }
}
