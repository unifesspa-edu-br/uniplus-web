import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { type ApiResult, comRecusaDePermissaoTratadaNaChamada } from '@uniplus/shared-core/http';
import { type RecursoDaInscricaoDto, RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';

import { caminhoDosRecursos } from './caminhos-do-recurso';
import { type AcaoDoPrazo, prazoNaLista } from './prazo-na-lista';
import { avisoDoPrazoTerminado, prazoTerminou, versaoGravada } from './situacao-do-recurso';

interface PrazoNaInscricao {
  readonly id: string;
  readonly resultado: string;
  /** Até quando o recurso é aceito, ou por que ele não é. */
  readonly texto: string;
  /** Qual versão vale e quando foi enviada; nulo quando o texto do prazo terminado já diz. */
  readonly envio: string | null;
  readonly acao: AcaoDoPrazo | undefined;
  readonly terminou: boolean;
  /** O instante em que o prazo ainda aberto termina; nulo quando não há o que esperar. */
  readonly terminaEm: string | null;
}

interface ConsultaDoPrazo {
  readonly prazos: readonly PrazoNaInscricao[];
  readonly falhou: boolean;
}

const UM_MINUTO = 60 * 1000;
const UM_DIA = 24 * 60 * UM_MINUTO;
const SEM_INSCRICAO_ATIVA = 'uniplus.selecao.inscricao.nao_encontrada';
const NADA_A_MOSTRAR: ConsultaDoPrazo = { prazos: [], falhou: false };
const CONSULTA_NAO_FEITA: ConsultaDoPrazo = { prazos: [], falhou: true };

function prazoNaInscricao(processoId: string, recurso: RecursoDaInscricaoDto): PrazoNaInscricao {
  const lido = prazoNaLista(processoId, recurso);
  const { id, fimDoPrazo, impedimento, enviado, acoes } = lido;
  // Dois prazos podem ter o resultado de mesmo nome: é a publicação que os distingue.
  const resultado = `${lido.resultado} publicado em ${lido.publicadoEm}`;
  const situacao = { naLista: recurso, gravado: null };
  const terminou = prazoTerminou(situacao);
  const texto = terminou
    ? avisoDoPrazoTerminado(versaoGravada(situacao))
    : (impedimento ?? `Prazo do recurso: ${fimDoPrazo}.`);
  const envio = terminou ? null : enviado;
  const terminaEm = terminou || impedimento ? null : recurso.prazo.encerraEm;
  const acao = acoes.find((a) => a.principal);
  return { id, resultado, texto, envio, terminou, terminaEm, acao };
}

/**
 * Quanto esperar pelo fim do primeiro prazo aberto; o que está longe é conferido um dia por vez. Passado
 * o fim no relógio do computador sem a API encerrar o prazo, tenta de novo dali a um minuto.
 */
function esperaAteOFim(prazos: readonly PrazoNaInscricao[]): number | null {
  const esperas = prazos
    .flatMap(({ terminaEm }) => (terminaEm ? [Date.parse(terminaEm) - Date.now()] : []))
    .map((espera) => (espera > 0 ? espera : UM_MINUTO));
  return esperas.length ? Math.min(UM_DIA, ...esperas) : null;
}

function anuncioDaConsulta(consulta: ConsultaDoPrazo, inscricao: string): string {
  const { falhou, prazos } = consulta;
  if (falhou) return `Não foi possível consultar o prazo de recurso da ${inscricao}.`;
  if (prazos.length === 0) return '';
  const encerrados = prazos.filter(({ terminou }) => terminou).map(({ resultado }) => resultado);
  return encerrados.length
    ? `Prazo de recurso terminado na ${inscricao}: ${encerrados.join(', ')}.`
    : `Há informação sobre recurso na ${inscricao}.`;
}

function consultaDoPrazo(
  processoId: string,
  resposta: ApiResult<readonly RecursoDaInscricaoDto[]>,
): ConsultaDoPrazo {
  if (!resposta.ok) {
    // Só a falta de inscrição ativa fica calada: toda outra falha, a da permissão também, é avisada.
    return resposta.problem.code === SEM_INSCRICAO_ATIVA ? NADA_A_MOSTRAR : CONSULTA_NAO_FEITA;
  }
  const prazos = resposta.data.map((recurso) => prazoNaInscricao(processoId, recurso));
  return { prazos, falhou: false };
}

/** O acesso ao recurso de uma inscrição enviada, mostrado junto dela na lista de inscrições. */
@Component({
  selector: 'ptl-recurso-na-inscricao',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recurso-na-inscricao.component.html',
  styleUrl: './recurso-na-inscricao.component.css',
})
export class RecursoNaInscricaoComponent {
  private readonly api = inject(RecursosDaInscricaoApi);

  readonly processoId = input.required<string>();
  readonly nomeDaInscricao = input.required<string>();

  protected readonly caminhoDosRecursos = computed(() => caminhoDosRecursos(this.processoId()));
  protected readonly consulta = rxResource({
    params: () => this.processoId(),
    stream: ({ params }) => this.consultar(params),
  });

  constructor() {
    // Com a lista aberta até o fim do prazo, pergunta de novo: é a API que diz que ele terminou.
    effect((aoLimpar) => {
      const espera = esperaAteOFim(this.consulta.value()?.prazos ?? []);
      if (espera === null) return;
      const relogio = setTimeout(() => this.consulta.reload(), espera);
      aoLimpar(() => clearTimeout(relogio));
    });
  }

  /** Curto, para quem usa leitor de tela saber que a resposta chegou depois da lista. */
  protected readonly anuncio = computed(() => {
    const lida = this.consulta.value();
    return lida ? anuncioDaConsulta(lida, `inscrição em ${this.nomeDaInscricao()}`) : '';
  });

  private consultar(processoId: string) {
    // A consulta só apoia a lista: a recusa dela não pode levar a pessoa à página de acesso negado.
    return this.api.listar(processoId, comRecusaDePermissaoTratadaNaChamada()).pipe(
      map((resposta) => consultaDoPrazo(processoId, resposta)),
      catchError(() => of(CONSULTA_NAO_FEITA)),
    );
  }
}
