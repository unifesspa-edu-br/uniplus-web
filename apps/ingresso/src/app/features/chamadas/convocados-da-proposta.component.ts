import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  INGRESSO_BASE_PATH,
  convocadosDaPropostaRequest,
  type ConvocadosDaPropostaDto,
  type CursoDaPropostaDto,
  type FaseDeChamadas,
} from '@uniplus/shared-data/ingresso';

import { convocadoNaTela } from './convocado-na-tela';
import {
  EstadoDaLeituraComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeitura,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { VinculosDaPropostaService } from './vinculos-da-proposta.service';
import { formatarDataBr } from '@uniplus/shared-utils';
import { vinculoNaoSeAplica } from './vinculo-nao-se-aplica';

/** As pessoas de um curso na lista proposta, para conferir antes de publicar. */
@Component({
  selector: 'ing-convocados-da-proposta',
  standalone: true,
  imports: [EstadoDaLeituraComponent, FalhaDeLeituraComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-proposta.component.html',
})
export class ConvocadosDaPropostaComponent {
  readonly endereco = input.required<FaseDeChamadas>();
  readonly numero = input.required<number>();
  readonly curso = input.required<CursoDaPropostaDto['curso']>();
  /** O resumo da proposta que os totais mostram. */
  readonly resumo = input.required<string>();
  readonly propostaMudou = output<void>();
  readonly fechar = output<void>();

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly vinculos = inject(VinculosDaPropostaService);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h3');

  private readonly recurso = useApiResource<ConvocadosDaPropostaDto>(() => {
    // Totais novos pedem a lista de novo, embora o resumo não vá no endereço.
    this.resumo();
    return convocadosDaPropostaRequest(this.basePath, this.endereco(), {
      numero: this.numero(),
      ofertaCursoId: this.curso().ofertaCursoId,
    });
  });
  private readonly registro = computed(() => {
    const endereco = this.endereco();
    return `${endereco.processoSeletivoId}|${endereco.faseId}|${this.numero()}|${this.curso()?.ofertaCursoId}`;
  });
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, this.titulo, {
    registro: this.registro,
  });
  /** Só a lista que bate com os totais aparece: a outra não é a que se vai publicar. */
  protected readonly lista = computed(() => {
    const lida = this.recurso.data();
    if (!lida || lida.resumoDaProposta !== this.resumo()) return null;
    const linhas = lida.convocados.map(convocadoNaTela);
    return {
      linhas,
      comIdentificacao: linhas.some(({ nome, cpf }) => nome !== null || cpf !== null),
      comFada: linhas.some(({ fada }) => fada !== null),
    };
  });
  protected readonly anuncio = computed(() => {
    const lista = this.lista();
    return lista ? `Lista lida: ${lista.linhas.length} convocados.` : '';
  });
  protected readonly leituraDosVinculos = computed(() =>
    this.vinculos.obter(this.resumo(), this.curso().ofertaCursoId),
  );
  protected readonly situacoes = computed(() => {
    const leitura = this.leituraDosVinculos();
    if (!leitura?.dados || leitura.dados.resumoDaProposta !== this.resumo()) return [];
    return leitura.dados.convocados;
  });
  protected readonly mostraVinculos = computed(
    () =>
      this.situacoes().some(({ vinculoAtivo }) => vinculoAtivo != null) &&
      !vinculoNaoSeAplica(this.situacoes()),
  );
  protected readonly horaDaConsulta = computed(() => {
    const hora = this.leituraDosVinculos()?.consultadaEm;
    return hora ? formatarDataBr(hora, 'hora').replace(':', 'h') : '';
  });
  protected readonly recusaDosVinculos = computed(() => {
    const leitura = this.leituraDosVinculos();
    return leitura?.estado === 'recusada' ? leitura.motivo : null;
  });
  protected readonly falhaDosVinculos = acompanharLeitura({
    falha: computed(() =>
      this.leituraDosVinculos()?.estado === 'falhou'
        ? 'Não foi possível carregar as situações de vínculo.'
        : null,
    ),
    pendente: computed(() => this.leituraDosVinculos()?.estado === 'lendo'),
    recarregar: () => this.tentarVinculos(),
    registro: this.registro,
    destino: this.titulo,
  });

  constructor() {
    this.avisarQuandoAListaMudar();
    this.levarOFocoAoCurso();
    this.lerVinculos();
    this.avisarQuandoVinculosMudarem();
    this.manterFocoNaLista();
  }

  protected rotuloDoVinculo(numero: string): string {
    return (
      this.situacoes().find((item) => item.numeroInscricao === numero)?.vinculoAtivo?.rotulo ??
      'Não informado'
    );
  }

  protected tentarVinculos(): void {
    this.vinculos.tentarNovamente(
      this.endereco(),
      this.numero(),
      this.curso().ofertaCursoId,
      this.resumo(),
    );
  }

  private lerVinculos(): void {
    effect(() => {
      const lista = this.lista();
      const endereco = this.endereco();
      const numero = this.numero();
      const curso = this.curso().ofertaCursoId;
      const resumo = this.resumo();
      if (lista) untracked(() => this.vinculos.ler(endereco, numero, curso, resumo));
    });
  }

  private avisarQuandoVinculosMudarem(): void {
    effect(() => {
      const leitura = this.leituraDosVinculos();
      if (leitura?.estado === 'lida' && leitura.dados.resumoDaProposta !== this.resumo()) {
        this.propostaMudou.emit();
      }
    });
  }

  /** Depende só da resposta: um resumo novo na tela não repete o aviso sobre a resposta antiga. */
  private avisarQuandoAListaMudar(): void {
    effect(() => {
      const lida = this.recurso.data();
      untracked(() => {
        if (lida && lida.resumoDaProposta !== this.resumo()) this.propostaMudou.emit();
      });
    });
  }

  private levarOFocoAoCurso(): void {
    effect(() => {
      this.curso();
      afterNextRender(() => this.titulo()?.focus(), { injector: this.injector });
    });
  }

  private manterFocoNaLista(): void {
    effect(() => {
      const leitura = this.leituraDosVinculos();
      const respondida = leitura?.estado === 'lida' || leitura?.estado === 'recusada';
      if (!respondida || this.mostraVinculos()) return;
      const botao = this.elemento.nativeElement.querySelector('#ing-consultar-vinculos');
      if (botao === document.activeElement) this.titulo()?.focus();
    });
  }
}
