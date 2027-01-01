import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { CausasNoDocumentoComponent } from '../../recusas-do-documento/causas-no-documento.component';
import {
  AnaliseDaRetificacao,
  problemaDaAnalise,
  problemaDasRecusas,
} from '../analise-da-retificacao.service';
import { AssinantesDasFasesComponent } from './assinantes-das-fases.component';
import type { FalhaDaPublicacao } from '../falha-local-da-retificacao';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { problemaComCampoDeCiclo } from '../recusa-de-ciclo-novo';
import { ReleituraDaRetificacao } from '../releitura-da-retificacao.service';
import { NomesDoArquivo } from './nomes-do-arquivo.service';
import { partesQueMudam } from './partes-que-mudam';
import { ORIENTACAO_PARA_CORRIGIR_O_ARQUIVO, temRecusaDoArquivo } from './recusa-do-arquivo';

const PODE_CONTINUAR = 'Você pode continuar o preenchimento: o envio confere tudo de novo.';
const CONFERINDO = `Conferindo a configuração do arquivo… ${PODE_CONTINUAR}`;
const DADOS_MUDARAM =
  'Os ciclos de recurso ou o período de inscrição mudaram depois da conferência.';
const SEM_RECUSAS =
  'A configuração do arquivo foi conferida e não tem recusas. O edital, o ato e os anexos são conferidos no envio.';
const SEM_MUDANCAS = 'O arquivo é igual à versão publicada.';
const SEM_RESPOSTA = `Não foi possível conferir o arquivo. ${PODE_CONTINUAR}`;
const SEM_NOVA_TENTATIVA = [403, 404, 412];

/** Confere o arquivo assim que ele entra em uso. O resultado orienta e nunca impede o envio. */
@Component({
  selector: 'sel-conferencia-do-arquivo',
  standalone: true,
  imports: [CausasNoDocumentoComponent, AlertComponent, AssinantesDasFasesComponent],
  // A análise do envio guarda o resultado dela em outra instância.
  providers: [AnaliseDaRetificacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conferencia-do-arquivo.component.html',
  styles: `
    .conferencia-do-arquivo {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-2);
    }
  `,
})
export class ConferenciaDoArquivoComponent {
  protected readonly publicacao = inject(PublicacaoDaRetificacao);
  protected readonly releitura = inject(ReleituraDaRetificacao);
  private readonly analise = inject(AnaliseDaRetificacao);
  private readonly nomes = inject(NomesDoArquivo);
  protected readonly temRecusaDoArquivo = temRecusaDoArquivo;
  protected readonly orientacaoParaCorrigirOArquivo = ORIENTACAO_PARA_CORRIGIR_O_ARQUIVO;
  private readonly corpo = computed(() => this.publicacao.corpoDaConferenciaDoArquivo());
  protected readonly emUso = computed(() => !!this.corpo());
  private readonly atual = computed(() => {
    const base = this.publicacao.edicao.base();
    const corpo = this.corpo();
    return !!base && !!corpo && this.analise.corresponde(base.id, corpo, base.etag);
  });
  protected readonly resultado = computed(() => (this.atual() ? this.analise.resultado() : null));
  private readonly problema = computed(() => {
    const problema = this.atual() ? this.analise.problema() : null;
    return problema && problemaDaAnalise(problema);
  });
  protected readonly versaoMudou = computed(() => this.problema()?.status === 412);
  protected readonly recusas = computed<FalhaDaPublicacao | null>(() => {
    const resultado = this.resultado();
    const falha = resultado?.errors.length ? problemaDasRecusas(resultado) : this.problema();
    return falha?.errors?.length ? problemaComCampoDeCiclo(falha) : null;
  });
  private readonly mudaAlgo = computed(() => !!this.resultado()?.partesAlteradas.length);
  /** A API diz se algo muda; os nomes das partes vêm da comparação que as listas da tela mostram. */
  protected readonly partesAlteradas = computed(() => {
    const publicado = this.publicacao.edicao.base()?.documento;
    const arquivo = this.publicacao.edicao.documentoParaMostrar();
    if (!this.mudaAlgo() || !publicado || !arquivo) return '';
    return partesQueMudam(publicado, arquivo, this.nomes.dosCadastros()).join(', ');
  });
  protected readonly podeRepetir = computed(() => {
    if (!this.emUso() || this.analise.conferindo() || this.resultado() || this.recusas())
      return false;
    const problema = this.problema();
    return !problema || valeTentarDeNovo(problema);
  });
  protected readonly situacao = computed(() => {
    if (!this.emUso()) return '';
    if (this.analise.conferindo()) return CONFERINDO;
    if (!this.atual()) return DADOS_MUDARAM;
    const recusas = this.recusas()?.errors?.length;
    if (recusas) return `Pontos a resolver encontrados na conferência: ${recusas}.`;
    const problema = this.problema();
    if (problema) return textoDaFalha(problema);
    if (!this.resultado()) return SEM_RESPOSTA;
    return this.mudaAlgo() ? SEM_RECUSAS : SEM_MUDANCAS;
  });

  constructor() {
    effect(() => {
      this.publicacao.edicao.documento();
      untracked(() => this.conferir());
    });
  }

  protected conferir(): void {
    const base = this.publicacao.edicao.base();
    const corpo = this.corpo();
    if (base && corpo) void this.analise.conferir(base.id, corpo, base.etag);
  }
}

function textoDaFalha(problema: ProblemDetails): string {
  return valeTentarDeNovo(problema) ? `${problema.title} ${PODE_CONTINUAR}` : problema.title;
}

function valeTentarDeNovo({ status, code }: ProblemDetails): boolean {
  return !SEM_NOVA_TENTATIVA.includes(status) && !code?.endsWith('.transicao_invalida');
}
