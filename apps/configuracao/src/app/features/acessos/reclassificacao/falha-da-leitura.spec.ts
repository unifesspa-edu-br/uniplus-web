import { describe, expect, it } from 'vitest';
import { textoDaFalhaDeLeitura, tituloDaFalhaDeLeitura } from './falha-da-leitura';

describe('falha 5xx da leitura da reclassificação', () => {
  it.each([
    ['pedido.anexo_invalido', 'O documento anexo é inválido.', 'Envie um PDF de até 10 MB'],
    ['perfil.inativo', 'O perfil está desativado e não aceita versão nova.', 'Reative o perfil'],
    [
      'pedido.perfil_em_revisao_das_concessoes',
      'O perfil está em revisão das concessões:',
      'Faça o pedido depois',
    ],
    ['perfil.ja_suspenso', 'O perfil já está suspenso.', 'Consulte o perfil'],
    [
      'reclassificacao.documento_nao_lido',
      'O documento instituidor ainda não foi lido.',
      'Leia o documento de cada versão',
    ],
    ['revisao.nao_encontrada', 'A revisão de acessos não foi encontrada.', 'Volte à lista'],
    [
      'pedido.sem_termo_vigente',
      'Não há termo de confidencialidade e responsabilidade publicado.',
      'O perfil pedido dá acesso',
    ],
    ['providencia.nao_encontrada', 'Providência não encontrada.', 'Volte à fila'],
  ])('mantém o título da API para %s', (codigo) => {
    const problema = {
      type: 'about:blank',
      title: 'Não foi possível carregar a reclassificação.',
      detail: 'Detalhe da API.',
      status: 500,
      code: `uniplus.autorizacao.${codigo}`,
      traceId: '',
    };

    expect(tituloDaFalhaDeLeitura(problema)).toBe(problema.title);
    expect(textoDaFalhaDeLeitura(problema)).toBe(problema.title);
    expect(textoDaFalhaDeLeitura(problema)).not.toContain('Detalhe da API.');
  });
});
