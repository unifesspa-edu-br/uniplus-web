import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiFailure } from '@uniplus/shared-core/http';
import { type ConfirmacaoDoEmailDto, ConvocacoesApi } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDoEmailNoFormularioProvedor } from './confirmacao-do-email-no-formulario.provedor';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';
import { MANUAL_DA_CONTA_GMAIL } from './manual-da-conta-gmail';

const formulario = { processoSeletivoId: '1', convocacaoId: '2', formularioCodigo: 'A' };
const cabecalhos = new HttpHeaders();

describe('Confirmação do e-mail no formulário', () => {
  let provedor: ConfirmacaoDoEmailNoFormularioProvedor;
  let estado: ConfirmacaoDoEmail;
  let pedidos: Subject<ApiResult<ConfirmacaoDoEmailDto>>;
  let confirmacoes: Subject<ApiResult<ConfirmacaoDoEmailDto>>;
  let api: {
    pedirCodigoDeConfirmacaoDoEmail: ReturnType<typeof vi.fn>;
    confirmarEmail: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    pedidos = new Subject();
    confirmacoes = new Subject();
    api = {
      pedirCodigoDeConfirmacaoDoEmail: vi.fn(() => pedidos),
      confirmarEmail: vi.fn(() => confirmacoes),
    };
    TestBed.configureTestingModule({
      providers: [
        ConfirmacaoDoEmailNoFormularioProvedor,
        ConfirmacaoDoEmail,
        ContagemDaConfirmacaoDoEmail,
        { provide: ConvocacoesApi, useValue: api },
      ],
    });
    provedor = TestBed.inject(ConfirmacaoDoEmailNoFormularioProvedor);
    estado = TestBed.inject(ConfirmacaoDoEmail);
    provedor.identificacao.set(formulario);
    provedor.podeEditar.set(true);
  });

  it('usa a identificação e o endereço digitado ao pedir código', () => {
    provedor.enderecoAlterado('pessoa.teste@gmail.com');
    provedor.pedirCodigo();
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledWith(
      formulario,
      'pessoa.teste@gmail.com',
    );
  });

  it('compara o endereço digitado com o do último pedido sem maiúsculas e espaços externos', () => {
    estado.resposta.set({
      dadoCodigo: 'EMAIL_GOOGLE_BANCA',
      pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
      situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
      ultimoPedido: {
        endereco: 'teste@example.com',
        confirmado: false,
        venceEm: '',
        segundosParaVencer: 30,
        tentativasRestantes: 5,
      },
      enderecoSugerido: null,
      novoCodigoAPartirDe: null,
      segundosParaNovoCodigo: 0,
      alteravelAte: '',
    });
    provedor.enderecoAlterado('  TESTE@example.com  ');
    expect(provedor.enderecoDoPedidoCorresponde()).toBe(true);
    provedor.enderecoAlterado('outro@example.com');
    expect(provedor.enderecoDoPedidoCorresponde()).toBe(false);
    provedor.enderecoAlterado('teste@example.com');
    expect(provedor.enderecoDoPedidoCorresponde()).toBe(true);
  });

  it('envia o código vazio para a API', () => {
    provedor.confirmar('');
    expect(api.confirmarEmail).toHaveBeenCalledWith(formulario, '');
  });

  it('impede as ações durante qualquer pedido e enquanto não pode editar', () => {
    provedor.enderecoAlterado('pessoa.teste@gmail.com');
    provedor.podeEditar.set(false);
    expect(provedor.motivoParaNaoPedir()).not.toBe('');
    expect(provedor.motivoParaNaoConfirmar()).not.toBe('');
    provedor.pedirCodigo();
    provedor.confirmar('');
    expect(api.confirmarEmail).not.toHaveBeenCalled();
    expect(api.pedirCodigoDeConfirmacaoDoEmail).not.toHaveBeenCalled();
    provedor.podeEditar.set(true);
    provedor.confirmar('');
    expect(provedor.motivoParaNaoPedir()).not.toBe('');
    provedor.pedirCodigo();
    expect(api.pedirCodigoDeConfirmacaoDoEmail).not.toHaveBeenCalled();
    confirmacoes.complete();
    provedor.pedirCodigo();
    expect(provedor.motivoParaNaoConfirmar()).not.toBe('');
    provedor.confirmar('');
    expect(api.confirmarEmail).toHaveBeenCalledTimes(1);
  });

  it('impede pedido sem endereço ou identificação', () => {
    expect(provedor.motivoParaNaoPedir()).not.toBe('');
    provedor.pedirCodigo();
    provedor.enderecoAlterado('pessoa.teste@gmail.com');
    provedor.identificacao.set(null);
    provedor.pedirCodigo();
    provedor.confirmar('');
    expect(api.pedirCodigoDeConfirmacaoDoEmail).not.toHaveBeenCalled();
    expect(api.confirmarEmail).not.toHaveBeenCalled();
  });

  it('mantém o motivo quando o impedimento não é o prazo', () => {
    provedor.podeEditar.set(false);
    expect(provedor.motivoParaNaoPedir()).toBe('O formulário não pode ser alterado neste momento.');
    expect(provedor.motivoParaNaoConfirmar()).toBe(
      'O formulário não pode ser alterado neste momento.',
    );
  });

  it('mostra todas as causas em ordem e limpa a recusa ao editar o endereço', () => {
    provedor.enderecoAlterado('pessoa.teste@gmail.com');
    provedor.pedirCodigo();
    pedidos.next(
      apiFailure(
        {
          type: '',
          title: 'Recusado',
          status: 422,
          code: 'recusado',
          traceId: '',
          errors: [
            { code: 'um', message: 'Primeira' },
            { code: 'dois', message: 'Segunda' },
          ],
        },
        422,
        cabecalhos,
      ),
    );
    expect(provedor.recusasDoPedido()).toEqual(['Recusado', 'Primeira', 'Segunda']);
    provedor.enderecoAlterado('outra.teste@gmail.com');
    expect(provedor.recusasDoPedido()).toEqual([]);
  });

  it('mostra título e detalhe da recusa da confirmação', () => {
    provedor.confirmar('');
    confirmacoes.next(
      apiFailure(
        {
          type: '',
          title: 'Código recusado',
          detail: 'Confira o código.',
          status: 422,
          code: 'recusado',
          traceId: '',
        },
        422,
        cabecalhos,
      ),
    );
    expect(provedor.recusasDaConfirmacao()).toEqual(['Código recusado', 'Confira o código.']);
  });

  it('expõe o estado, a contagem e o manual', () => {
    const contagem = TestBed.inject(ContagemDaConfirmacaoDoEmail);
    contagem.receberEspera(30);
    expect(provedor.resposta()).toBe(estado.resposta());
    expect(provedor.confirmado()).toBe(estado.confirmado());
    expect(provedor.segundosParaNovoCodigo()).toBe(30);
    expect(provedor.segundosParaVencer()).toBe(contagem.segundosParaVencer());
    expect(provedor.anuncio()).toBe(contagem.anuncio());
    expect(provedor.manual()).toBe(MANUAL_DA_CONTA_GMAIL);
    provedor.podeEditar.set(false);
    expect(provedor.manual()).toBeNull();
  });
});
