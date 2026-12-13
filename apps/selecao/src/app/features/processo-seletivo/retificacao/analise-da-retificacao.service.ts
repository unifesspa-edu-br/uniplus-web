import { Injectable, inject, signal } from '@angular/core';
import { isApiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  RetificacaoDoProcessoApi,
  type AnaliseDaRetificacaoRequest,
  type AnaliseDaRetificacaoResponse,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';
import type { RecusasLocaisDaConferencia } from './falha-local-da-retificacao';

@Injectable({ providedIn: 'root' })
export class AnaliseDaRetificacao {
  private readonly api = inject(RetificacaoDoProcessoApi);
  private readonly impressao = signal<string | null>(null);
  private geracao = 0;
  readonly conferindo = signal(false);
  readonly resultado = signal<AnaliseDaRetificacaoResponse | null>(null);
  readonly problema = signal<ProblemDetails | null>(null);
  readonly semAlteracoes = signal(false);

  valida(id: string, corpo: AnaliseDaRetificacaoRequest, etag: string): boolean {
    const resultado = this.resultado();
    return (
      !!resultado &&
      resultado.errors.length === 0 &&
      resultado.partesAlteradas.length > 0 &&
      this.corresponde(id, corpo, etag)
    );
  }

  corresponde(id: string, corpo: AnaliseDaRetificacaoRequest, etag: string): boolean {
    return this.impressao() === JSON.stringify([id, corpo, etag]);
  }

  async conferir(id: string, corpo: AnaliseDaRetificacaoRequest, etag: string): Promise<void> {
    const geracao = ++this.geracao;
    const copia = structuredClone(corpo);
    this.impressao.set(JSON.stringify([id, copia, etag]));
    this.iniciar();
    try {
      const resposta = await firstValueFrom(this.api.analisar(id, copia, etag));
      if (geracao !== this.geracao) return;
      if (isApiOk(resposta)) this.registrar(resposta.data);
      else this.problema.set(resposta.problem);
    } finally {
      if (geracao === this.geracao) this.conferindo.set(false);
    }
  }

  private iniciar(): void {
    this.resultado.set(null);
    this.problema.set(null);
    this.semAlteracoes.set(false);
    this.conferindo.set(true);
  }

  private registrar(resultado: AnaliseDaRetificacaoResponse): void {
    this.resultado.set(resultado);
    this.semAlteracoes.set(!resultado.errors.length && !resultado.partesAlteradas.length);
  }
}

export function problemaDaAnalise(problema: ProblemDetails): ProblemDetails {
  const codigo = problema.code;
  if (problema.status === 422 && problema.errors?.length) return problema;
  if (falhaGeografica(problema)) return problemaDaConferenciaGeografica(problema);
  let mensagem = 'Não foi possível conferir a retificação. Tente de novo.';
  if (codigo.endsWith('.transicao_invalida'))
    mensagem = 'A situação do processo não permite enviar retificação.';
  else if (problema.status === 403)
    mensagem = 'Você não tem acesso para conferir esta retificação.';
  else if (problema.status === 404) mensagem = 'Processo seletivo não encontrado.';
  else if (problema.status === 412)
    mensagem = 'A versão mudou. Carregue a versão atual para continuar.';
  return { ...problema, title: mensagem, detail: mensagem };
}

export function falhaGeografica(problema: ProblemDetails | null): boolean {
  return problema?.code.endsWith('.geo_indisponivel') ?? false;
}

function problemaDaConferenciaGeografica(problema: ProblemDetails): ProblemDetails {
  return {
    ...problema,
    title: problema.title.trim() || 'Não foi possível conferir a retificação. Tente de novo.',
  };
}

export function problemaDasRecusas(
  resultado: AnaliseDaRetificacaoResponse,
): RecusasLocaisDaConferencia {
  return {
    type: 'about:blank',
    title: 'Confira os dados da retificação',
    status: 422,
    origem: 'web',
    tipo: 'recusas_da_conferencia',
    traceId: '',
    errors: resultado.errors.map(normalizarRecusa),
  };
}

function normalizarRecusa(erro: AnaliseDaRetificacaoResponse['errors'][number]) {
  const { field, identificadores, ...demais } = erro;
  return {
    ...demais,
    ...(field == null ? {} : { field }),
    ...(identificadores == null ? {} : { identificadores }),
  };
}
