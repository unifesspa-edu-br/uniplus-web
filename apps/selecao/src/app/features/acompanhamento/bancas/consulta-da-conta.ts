import type { HttpContext, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import {
  CLIENT_PROBLEM_CODES,
  CODIGO_ACEITE_DO_TERMO_PENDENTE,
  MENSAGEM_SEM_RESPOSTA,
  comRecusaDePermissaoTratadaNaChamada,
  type ApiFailure,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import type { ContaEncontradaDto } from '@uniplus/shared-data/selecao';

import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';

const STATUS_DO_LIMITE_DE_CONSULTAS = 429;
const SEGUNDOS_POR_MINUTO = 60;

/** A recusa de uma consulta que nem chegou a ter resposta, como a falha de rede. */
const PROBLEMA_SEM_RESPOSTA: ProblemDetails = {
  type: 'about:blank',
  title: MENSAGEM_SEM_RESPOSTA,
  status: 0,
  code: CLIENT_PROBLEM_CODES.NETWORK_ERROR,
  traceId: '',
};

/** Os segundos que o servidor manda esperar, ou `null` quando faltam ou não são um número inteiro. */
function segundosDeEspera(cabecalhos: HttpHeaders): number | null {
  const texto = cabecalhos.get('Retry-After')?.trim() ?? '';
  const segundos = /^\d+$/.test(texto) ? Number(texto) : 0;
  return segundos > 0 ? segundos : null;
}

/** Quanto esperar para consultar de novo, em minutos inteiros (no mínimo um); vazio sem prazo conhecido. */
export function textoDaEspera(segundos: number | null): string {
  if (segundos === null) return '';
  const minutos = Math.max(1, Math.ceil(segundos / SEGUNDOS_POR_MINUTO));
  const unidade = minutos === 1 ? 'minuto' : 'minutos';
  return `Tente de novo em cerca de ${minutos} ${unidade}.`;
}

/**
 * A consulta da conta de uma pessoa pelo CPF: uma de cada vez por diálogo. Consultar não muda
 * nada no servidor, então não há chave de idempotência nem resultado incerto: a pessoa só consulta
 * de novo. O CPF fica só na memória do diálogo. Cada consulta e cada `limpar()` abrem uma nova
 * geração, e a resposta de uma geração anterior é descartada, para a conta de um CPF antigo nunca
 * valer para o CPF que está no campo agora. A recusa por falta de permissão (403) fica na tela; só
 * a de aceite pendente do termo de confidencialidade, que a página de acesso negado não mostra,
 * também pede o aceite pelo `pedirAceite` de quem cria a consulta.
 */
export class ConsultaDaConta {
  private geracao = 0;

  constructor(private readonly pedirAceite: () => void) {}

  readonly consultando = signal(false);
  readonly conta = signal<ContaEncontradaDto | null>(null);
  readonly recusa = signal<RecusaDoComando | null>(null);
  /** Segundos que o servidor mandou esperar quando o limite de consultas foi atingido. */
  readonly espera = signal<number | null>(null);

  /** Devolve `false` quando a resposta foi descartada por uma consulta ou limpeza mais nova. */
  async consultar(
    chamar: (contexto: HttpContext) => Observable<ApiResult<ContaEncontradaDto>>,
  ): Promise<boolean> {
    const minha = this.abrirGeracao();
    this.consultando.set(true);
    const resposta = await this.enviar(chamar);
    if (minha !== this.geracao) return false;
    this.consultando.set(false);
    this.guardar(resposta);
    return true;
  }

  /** Esquece a conta, a recusa e a espera, e descarta a resposta de uma consulta ainda em curso. */
  limpar(): void {
    this.abrirGeracao();
    this.consultando.set(false);
  }

  restaurar(conta: ContaEncontradaDto): void {
    this.limpar();
    this.conta.set(conta);
  }

  private abrirGeracao(): number {
    this.conta.set(null);
    this.recusa.set(null);
    this.espera.set(null);
    return ++this.geracao;
  }

  private async enviar(
    chamar: (contexto: HttpContext) => Observable<ApiResult<ContaEncontradaDto>>,
  ): Promise<ApiResult<ContaEncontradaDto> | null> {
    try {
      return await firstValueFrom(chamar(comRecusaDePermissaoTratadaNaChamada()));
    } catch {
      return null;
    }
  }

  private guardar(resposta: ApiResult<ContaEncontradaDto> | null): void {
    if (resposta === null) {
      this.recusa.set({ problema: PROBLEMA_SEM_RESPOSTA, incerta: false });
    } else if (resposta.ok) {
      this.conta.set(resposta.data);
    } else {
      this.guardarRecusa(resposta);
    }
  }

  private guardarRecusa(resposta: ApiFailure): void {
    this.recusa.set({ problema: resposta.problem, incerta: false });
    if (resposta.problem.code === CODIGO_ACEITE_DO_TERMO_PENDENTE) this.pedirAceite();
    if (resposta.status === STATUS_DO_LIMITE_DE_CONSULTAS) {
      this.espera.set(segundosDeEspera(resposta.headers));
    }
  }
}
