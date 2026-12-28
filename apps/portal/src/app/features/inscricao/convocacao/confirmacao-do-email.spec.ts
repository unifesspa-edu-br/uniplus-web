import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiFailure, apiOk } from '@uniplus/shared-core/http';
import { type ConfirmacaoDoEmailDto, ConvocacoesApi } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';

const formulario = { processoSeletivoId: '1', convocacaoId: '2', formularioCodigo: 'A' };
const resposta: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'CONFIRMADO', rotulo: 'Confirmado' },
  ultimoPedido: null,
  enderecoSugerido: 'pessoa.teste@gmail.com',
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '2027-01-31T21:00:00Z',
};
const cabecalhos = new HttpHeaders();
const pedido = {
  endereco: 'pessoa.teste@gmail.com',
  confirmado: false,
  venceEm: '2027-01-01T00:00:00Z',
  segundosParaVencer: 120,
  tentativasRestantes: 5,
};

describe('Confirmação do e-mail', () => {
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
        ConfirmacaoDoEmail,
        ContagemDaConfirmacaoDoEmail,
        { provide: ConvocacoesApi, useValue: api },
      ],
    });
    estado = TestBed.inject(ConfirmacaoDoEmail);
  });

  it('sugere apenas no campo vazio e não confirma uma sugestão', () => {
    estado.receberFormulario('', resposta);
    expect(estado.enderecoDigitado()).toBe(resposta.enderecoSugerido);
    expect(estado.confirmado()).toBe(false);
    estado.enderecoDigitado.set('outra.teste@gmail.com');
    estado.receberFormulario('', resposta);
    expect(estado.enderecoDigitado()).toBe('outra.teste@gmail.com');
  });

  it('não confirma endereço editado ao receber resposta anterior', () => {
    estado.receberFormulario('pessoa.teste@gmail.com', resposta);
    estado.confirmar(formulario, '12345678');
    estado.enderecoDigitado.set('outra.teste@gmail.com');
    confirmacoes.next(apiOk(resposta, 200, cabecalhos));
    expect(estado.confirmado()).toBe(false);
    expect(estado.enderecoDigitado()).toBe('outra.teste@gmail.com');
  });

  it('compara o endereço gravado sem espaços nas pontas e sem distinguir maiúsculas', () => {
    estado.receberFormulario('pessoa.teste@gmail.com', resposta);
    estado.enderecoDigitado.set(' PESSOA.TESTE@GMAIL.COM ');
    expect(estado.confirmado()).toBe(true);
  });

  it('confirma o endereço do último pedido mesmo sem gravá-lo e deixa de confirmar ao editar', () => {
    estado.receberFormulario('pessoa.teste@gmail.com', resposta);
    estado.enderecoDigitado.set(' OUTRA.TESTE@GMAIL.COM ');
    estado.confirmar(formulario, '12345678');
    confirmacoes.next(
      apiOk(
        {
          ...resposta,
          situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
          ultimoPedido: {
            endereco: 'outra.teste@gmail.com',
            confirmado: true,
            venceEm: '2027-01-01T00:00:00Z',
            segundosParaVencer: 0,
            tentativasRestantes: 5,
          },
        },
        200,
        cabecalhos,
      ),
    );
    expect(estado.confirmado()).toBe(true);
    estado.enderecoDigitado.set('terceira.teste@gmail.com');
    expect(estado.confirmado()).toBe(false);
  });

  it('apaga a recusa da confirmação quando um novo código é pedido com sucesso', () => {
    const problema = {
      type: '',
      title: 'O código venceu',
      status: 422,
      code: 'vencido',
      traceId: '',
    };
    estado.confirmar(formulario, '12345678');
    confirmacoes.next(apiFailure(problema, 422, cabecalhos));
    expect(estado.recusaDaConfirmacao()?.ok).toBe(false);
    estado.pedirCodigo(formulario);
    expect(estado.recusaDaConfirmacao()?.ok).toBe(false);
    pedidos.next(apiOk(resposta, 200, cabecalhos));
    expect(estado.recusaDaConfirmacao()).toBeNull();
  });

  it('não repete pedidos simultâneos e permite nova tentativa ao terminar', () => {
    estado.pedirCodigo(formulario);
    estado.pedirCodigo(formulario);
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(1);
    pedidos.complete();
    estado.pedirCodigo(formulario);
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(2);
  });

  it('conserva todas as recusas na ordem da API', () => {
    const errors = [
      { code: 'um', message: 'Primeira' },
      { code: 'dois', message: 'Segunda' },
    ];
    const problema = {
      type: '',
      title: 'Recusado',
      status: 422,
      code: 'recusado',
      traceId: '',
      errors,
    };
    estado.pedirCodigo(formulario);
    pedidos.next(apiFailure(problema, 422, cabecalhos));
    const resultado = estado.recusaDoPedido();
    expect(resultado && !resultado.ok && resultado.problem.errors).toEqual(errors);
  });

  it('conserva o endereço e permite tentar após falha de rede', () => {
    api.pedirCodigoDeConfirmacaoDoEmail.mockReturnValueOnce(throwError(() => new Error()));
    estado.enderecoDigitado.set('pessoa.teste@gmail.com');
    estado.pedirCodigo(formulario);
    expect(estado.enderecoDigitado()).toBe('pessoa.teste@gmail.com');
    expect(estado.recusaDoPedido()?.ok).toBe(false);
    estado.pedirCodigo(formulario);
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(2);
  });

  it('ignora sucesso anterior a uma resposta mais recente', () => {
    estado.pedirCodigo(formulario);
    estado.receberFormulario('', {
      ...resposta,
      situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
    });
    pedidos.next(apiOk(resposta, 200, cabecalhos));
    expect(estado.resposta()?.situacao.codigo).toBe('NAO_INFORMADO');
  });

  it('mantém o pedido recebido após o salvamento e a situação do formulário', () => {
    estado.pedirCodigo(formulario);
    estado.receberFormulario('pessoa.teste@gmail.com', {
      ...resposta,
      situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
    });
    pedidos.next(apiOk({ ...resposta, ultimoPedido: pedido }, 200, cabecalhos));
    expect(estado.resposta()?.ultimoPedido).toEqual(pedido);
    expect(estado.resposta()?.situacao.codigo).toBe('NAO_INFORMADO');
    expect(TestBed.inject(ContagemDaConfirmacaoDoEmail).segundosParaVencer()).toBe(120);
  });

  it('mantém o pedido e a contagem quando um salvamento anterior responde depois', () => {
    estado.pedirCodigo(formulario);
    pedidos.next(apiOk({ ...resposta, ultimoPedido: pedido }, 200, cabecalhos));
    estado.receberFormulario('pessoa.teste@gmail.com', { ...resposta, ultimoPedido: null });
    expect(estado.resposta()?.ultimoPedido).toEqual(pedido);
    expect(TestBed.inject(ContagemDaConfirmacaoDoEmail).segundosParaVencer()).toBe(120);
  });

  it('preserva a confirmação e o menor número de tentativas na resposta antiga', () => {
    estado.confirmar(formulario, '12345678');
    confirmacoes.next(
      apiOk(
        { ...resposta, ultimoPedido: { ...pedido, confirmado: true, tentativasRestantes: 3 } },
        200,
        cabecalhos,
      ),
    );
    estado.receberFormulario('pessoa.teste@gmail.com', { ...resposta, ultimoPedido: pedido });
    expect(estado.resposta()?.ultimoPedido?.confirmado).toBe(true);
    expect(estado.resposta()?.ultimoPedido?.tentativasRestantes).toBe(3);
    expect(estado.confirmado()).toBe(true);
  });

  it('escolhe o pedido com vencimento mais recente e mantém sua contagem', () => {
    const novo = { ...pedido, venceEm: '2027-01-02T00:00:00Z', segundosParaVencer: 240 };
    estado.receberFormulario('', { ...resposta, ultimoPedido: novo });
    estado.receberFormulario('', { ...resposta, ultimoPedido: pedido });
    expect(estado.resposta()?.ultimoPedido).toEqual(novo);
    expect(TestBed.inject(ContagemDaConfirmacaoDoEmail).segundosParaVencer()).toBe(240);
  });

  it('usa Retry-After de uma recusa 429 sem repetir o pedido', () => {
    const problema = { type: '', title: 'Aguarde', status: 429, code: 'aguarde', traceId: '' };
    estado.pedirCodigo(formulario);
    pedidos.next(apiFailure(problema, 429, new HttpHeaders({ 'Retry-After': '120' })));
    expect(TestBed.inject(ContagemDaConfirmacaoDoEmail).segundosParaNovoCodigo()).toBe(120);
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(1);
  });

  it('aceita confirmar mesmo quando o pedido de código está indisponível', () => {
    estado.receberFormulario('pessoa.teste@gmail.com', {
      ...resposta,
      pedidoDeConfirmacao: { codigo: 'INDISPONIVEL', rotulo: 'Indisponível' },
    });
    estado.confirmar(formulario, '12345678');
    estado.confirmar(formulario, '12345678');
    expect(api.confirmarEmail).toHaveBeenCalledTimes(1);
    confirmacoes.next(apiOk(resposta, 200, cabecalhos));
    expect(estado.confirmado()).toBe(true);
  });

  it('mantém o endereço após indisponibilidade e permite outra tentativa', () => {
    const problema = {
      type: '',
      title: 'Indisponível',
      status: 503,
      code: 'indisponivel',
      traceId: '',
    };
    estado.enderecoDigitado.set('pessoa.teste@gmail.com');
    estado.pedirCodigo(formulario);
    pedidos.next(apiFailure(problema, 503, cabecalhos));
    pedidos.complete();
    expect(estado.enderecoDigitado()).toBe('pessoa.teste@gmail.com');
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(1);
    estado.pedirCodigo(formulario);
    expect(api.pedirCodigoDeConfirmacaoDoEmail).toHaveBeenCalledTimes(2);
  });

  it('guarda a recusa do código e permite nova tentativa', () => {
    const problema = {
      type: '',
      title: 'Código incorreto',
      status: 422,
      code: 'incorreto',
      traceId: '',
    };
    estado.confirmar(formulario, '12345678');
    confirmacoes.next(apiFailure(problema, 422, cabecalhos));
    confirmacoes.complete();
    expect(estado.recusaDaConfirmacao()?.ok).toBe(false);
    estado.confirmar(formulario, '87654321');
    expect(api.confirmarEmail).toHaveBeenCalledTimes(2);
  });
});
