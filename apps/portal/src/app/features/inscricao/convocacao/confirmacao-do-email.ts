import { HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, takeUntil } from 'rxjs';
import { type ApiResult, apiFailure } from '@uniplus/shared-core/http';
import {
  type ConfirmacaoDoEmailDto,
  ConvocacoesApi,
  type IdentificacaoDoFormularioDaConvocacao,
} from '@uniplus/shared-data/selecao';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';

@Injectable()
export class ConfirmacaoDoEmail {
  private readonly api = inject(ConvocacoesApi);
  private readonly destruicao = inject(DestroyRef);
  private readonly contagem = inject(ContagemDaConfirmacaoDoEmail);
  private respostasDoFormulario = 0;
  private readonly reinicios = new Subject<void>();
  readonly enderecoDigitado = signal('');
  readonly enderecoGravado = signal('');
  readonly resposta = signal<ConfirmacaoDoEmailDto | null>(null);
  readonly recusaDoPedido = signal<ApiResult<ConfirmacaoDoEmailDto> | null>(null);
  readonly recusaDaConfirmacao = signal<ApiResult<ConfirmacaoDoEmailDto> | null>(null);
  readonly pedindoCodigo = signal(false);
  readonly confirmando = signal(false);
  readonly confirmado = computed(() => {
    const digitado = normalizar(this.enderecoDigitado());
    const resposta = this.resposta();
    const pedido = resposta?.ultimoPedido;
    return (
      !!digitado &&
      ((digitado === normalizar(this.enderecoGravado()) &&
        resposta?.situacao.codigo === 'CONFIRMADO') ||
        (!!pedido?.confirmado && digitado === normalizar(pedido.endereco)))
    );
  });

  receberFormulario(endereco: string, resposta: ConfirmacaoDoEmailDto | null): void {
    this.enderecoGravado.set(endereco);
    if (!this.enderecoDigitado())
      this.enderecoDigitado.set(endereco || resposta?.enderecoSugerido || '');
    this.respostasDoFormulario++;
    if (resposta) this.adotar(resposta);
    else this.resposta.set(null);
  }

  recomecar(): void {
    this.reinicios.next();
    this.contagem.limpar();
    this.enderecoDigitado.set('');
    this.enderecoGravado.set('');
    this.resposta.set(null);
    this.recusaDoPedido.set(null);
    this.recusaDaConfirmacao.set(null);
    this.pedindoCodigo.set(false);
    this.confirmando.set(false);
    this.respostasDoFormulario = 0;
  }

  pedirCodigo(formulario: IdentificacaoDoFormularioDaConvocacao): void {
    if (this.pedindoCodigo()) return;
    this.pedindoCodigo.set(true);
    this.recusaDoPedido.set(null);
    const respostasDoFormulario = this.respostasDoFormulario;
    this.api
      .pedirCodigoDeConfirmacaoDoEmail(formulario, this.enderecoDigitado())
      .pipe(
        takeUntilDestroyed(this.destruicao),
        takeUntil(this.reinicios),
        catchError(() => this.falhaDoPedido()),
        finalize(() => this.pedindoCodigo.set(false)),
      )
      .subscribe((resultado) => this.receberPedido(resultado, respostasDoFormulario));
  }

  confirmar(formulario: IdentificacaoDoFormularioDaConvocacao, codigo: string): void {
    if (this.confirmando()) return;
    this.confirmando.set(true);
    this.recusaDaConfirmacao.set(null);
    const respostasDoFormulario = this.respostasDoFormulario;
    this.api
      .confirmarEmail(formulario, codigo)
      .pipe(
        takeUntilDestroyed(this.destruicao),
        takeUntil(this.reinicios),
        catchError(() => this.falhaDaConfirmacao()),
        finalize(() => this.confirmando.set(false)),
      )
      .subscribe((resultado) => this.receberConfirmacao(resultado, respostasDoFormulario));
  }

  private receberPedido(
    resultado: ApiResult<ConfirmacaoDoEmailDto>,
    respostasDoFormulario: number,
  ): void {
    if (resultado.ok) {
      this.recusaDaConfirmacao.set(null);
      return this.adotarPost(resultado.data, respostasDoFormulario);
    }
    this.recusaDoPedido.set(resultado);
    const espera = resultado.headers.get('Retry-After');
    if (resultado.status === 429 && espera && /^\d+$/.test(espera)) {
      this.contagem.receberEspera(Number(espera));
    }
  }

  private receberConfirmacao(
    resultado: ApiResult<ConfirmacaoDoEmailDto>,
    respostasDoFormulario: number,
  ): void {
    if (resultado.ok) return this.adotarPost(resultado.data, respostasDoFormulario);
    this.recusaDaConfirmacao.set(resultado);
  }

  private adotarPost(resposta: ConfirmacaoDoEmailDto, respostasDoFormulario: number): void {
    const atual = this.resposta();
    const situacao =
      respostasDoFormulario !== this.respostasDoFormulario && atual
        ? atual.situacao
        : resposta.situacao;
    this.adotar({ ...resposta, situacao });
  }

  private adotar(resposta: ConfirmacaoDoEmailDto): void {
    const atual = this.resposta();
    const anterior = atual?.ultimoPedido;
    const recebido = resposta.ultimoPedido;
    const ultimoPedido = combinarPedidos(anterior, recebido);
    this.resposta.set({ ...resposta, ultimoPedido });
    if (!anterior || (recebido && Date.parse(recebido.venceEm) > Date.parse(anterior.venceEm))) {
      this.contagem.receber({ ...resposta, ultimoPedido });
    }
  }

  private falhaDoPedido(): typeof EMPTY {
    this.recusaDoPedido.set(falha());
    return EMPTY;
  }

  private falhaDaConfirmacao(): typeof EMPTY {
    this.recusaDaConfirmacao.set(falha());
    return EMPTY;
  }
}

function combinarPedidos(
  anterior: ConfirmacaoDoEmailDto['ultimoPedido'] | undefined,
  recebido: ConfirmacaoDoEmailDto['ultimoPedido'],
): ConfirmacaoDoEmailDto['ultimoPedido'] {
  if (!anterior) return recebido;
  if (!recebido || Date.parse(anterior.venceEm) > Date.parse(recebido.venceEm)) return anterior;
  if (Date.parse(anterior.venceEm) < Date.parse(recebido.venceEm)) return recebido;
  return {
    ...anterior,
    confirmado: anterior.confirmado || recebido.confirmado,
    tentativasRestantes: Math.min(anterior.tentativasRestantes, recebido.tentativasRestantes),
  };
}

function normalizar(endereco: string): string {
  return endereco.trim().toLowerCase();
}

function falha(): ApiResult<ConfirmacaoDoEmailDto> {
  return apiFailure(
    {
      type: '',
      title: 'Não foi possível concluir a operação.',
      status: 0,
      code: 'uniplus.client.network_error',
      traceId: '',
    },
    0,
    new HttpHeaders(),
  );
}
