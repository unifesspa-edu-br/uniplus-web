import { HttpHeaders } from '@angular/common/http';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiFailure } from '@uniplus/shared-core/http';

import { CenarioDaListaDeInscricoes, INSCRICOES } from './inscricao-lista.page.testing';

const CANCELAR = 'Cancelar inscrição';
const POSICAO_DA_INSCRICAO_ENVIADA = 1;

describe('Motivo do cancelamento durante o envio', () => {
  let cenario: CenarioDaListaDeInscricoes;
  let resposta: Subject<ApiResult<void>>;
  const cancelar = vi.fn((_processoId: string, _motivo: string | null) => resposta);

  beforeEach(async () => {
    resposta = new Subject<ApiResult<void>>();
    cancelar.mockClear();
    cenario = CenarioDaListaDeInscricoes.preparar();
    cenario.listagem.cancelar = cancelar;
    await cenario.carregar(INSCRICOES);
    cenario.abrirDialogoDoItem(POSICAO_DA_INSCRICAO_ENVIADA, CANCELAR);
  });
  afterEach(() => cenario.restaurar());

  function campoDoMotivo(): HTMLTextAreaElement {
    const campo = cenario.dialogo()?.querySelector('textarea');
    if (!campo) throw new Error('Campo do motivo ausente');
    return campo;
  }

  function digitar(texto: string): void {
    const campo = campoDoMotivo();
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    cenario.fixture.detectChanges();
  }

  function confirmar(): void {
    cenario.clicarNoDialogo(CANCELAR);
    cenario.fixture.detectChanges();
  }

  it('deixa o campo editável antes de confirmar', () => {
    expect(campoDoMotivo().matches(':disabled')).toBe(false);
  });

  it('torna o campo indisponível enquanto o envio está em andamento', () => {
    digitar('Primeiro motivo');
    confirmar();

    expect(campoDoMotivo().matches(':disabled')).toBe(true);
  });

  it('mostra o mesmo motivo que foi enviado', () => {
    digitar('Primeiro motivo');
    confirmar();

    expect(cancelar).toHaveBeenCalledOnce();
    expect(cancelar).toHaveBeenCalledWith('p2', 'Primeiro motivo');
    expect(campoDoMotivo().value).toBe('Primeiro motivo');
    expect(campoDoMotivo().matches(':disabled')).toBe(true);
  });

  it('mantém o foco no botão de confirmar durante o envio', () => {
    const botao = cenario.botao(CANCELAR, cenario.dialogo());
    botao?.focus();
    confirmar();

    expect(document.activeElement).toBe(botao);
  });

  it('libera o campo, mantém o texto e mostra o erro quando o envio falha', async () => {
    digitar('Primeiro motivo');
    confirmar();

    resposta.next(
      apiFailure(
        {
          type: 'about:blank',
          title: 'Não foi possível cancelar a inscrição.',
          detail: 'O envio falhou.',
          status: 503,
          code: 'x',
          traceId: '',
        },
        503,
        new HttpHeaders(),
      ),
    );
    await cenario.assentar();

    expect(campoDoMotivo().matches(':disabled')).toBe(false);
    expect(campoDoMotivo().value).toBe('Primeiro motivo');
    expect(cenario.dialogo()?.querySelector('.alert')?.textContent).toContain(
      'Não foi possível cancelar a inscrição.',
    );
  });
});
