import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { designacao } from './bancas.testing';
import { CONTA_ENCONTRADA } from './dialogos.testing';
import { pedidoDeIntegrante, pedidoDeSubstituicao } from './pedidos-da-composicao';
import {
  PedidosDaBanca,
  identificacaoDaConfirmacao,
  identificacaoDaInclusao,
  identificacaoDaRevogacao,
  identificacaoDaSubstituicao,
} from './pedidos-incertos-da-composicao';

const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
  503,
  new HttpHeaders(),
);

describe('Identificação dos pedidos da banca', () => {
  it('identifica cada pedido no aviso', async () => {
    const banca = new PedidosDaBanca();
    const confirmacao = { pedido: { numeroDaPortaria: '123' }, emMontagem: 1 };
    const dados = {
      titularidade: TitularidadeNaBancaCodigo.TITULAR,
      funcao: FuncaoNaBancaCodigo.PRESIDENCIA,
      vigenteDe: '',
      vigenteAte: '',
    };
    const inclusao = {
      pedido: pedidoDeIntegrante('emissor', CONTA_ENCONTRADA, dados),
      dados,
      conta: CONTA_ENCONTRADA,
    };
    const revogacao = designacao({ designacaoId: 'a', nome: 'Fernanda Teste' });
    const dadosDaSubstituicao = {
      substituida: 'a',
      substituta: 'b',
      inicio: '',
      fim: '',
      motivo: '',
    };
    const substituicao = {
      pedido: pedidoDeSubstituicao(dadosDaSubstituicao),
      dados: dadosDaSubstituicao,
      opcoesDeQuemSeSubstitui: [{ value: 'a', label: 'Fernanda Teste' }],
      opcoesDeQuemSubstitui: [{ value: 'b', label: 'Pessoa Teste' }],
    };
    await banca.confirmacao.enviar(confirmacao, null, () => of(falha));
    await banca.inclusao.enviar(inclusao, null, () => of(falha));
    await banca.revogacao('a').enviar(revogacao, null, () => of(falha));
    await banca.substituicao.enviar(substituicao, null, () => of(falha));
    expect(identificacaoDaConfirmacao(confirmacao)).toBe('portaria 123');
    expect(identificacaoDaInclusao(inclusao)).toBe('Fernanda Teste, Presidência');
    expect(identificacaoDaRevogacao(revogacao)).toBe('Fernanda Teste');
    expect(identificacaoDaSubstituicao(substituicao)).toBe('Fernanda Teste por Pessoa Teste');
    expect(banca.confirmacao.aviso()).toContain('(portaria 123)');
    expect(banca.inclusao.aviso()).toContain('(Fernanda Teste, Presidência)');
    expect(banca.revogacao('a').aviso()).toContain('(Fernanda Teste)');
    expect(banca.substituicao.aviso()).toContain('(Fernanda Teste por Pessoa Teste)');
  });
});
