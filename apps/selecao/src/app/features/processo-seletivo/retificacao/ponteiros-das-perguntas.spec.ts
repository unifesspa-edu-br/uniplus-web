import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { recusasDaPergunta } from './perguntas-do-formulario';

const formulario = {
  codigo: 'formulario',
  itens: [{ rotulo: 'Primeira' }, { rotulo: 'Segunda' }],
  grupos: [{ codigo: 'grupo', subitens: [{ rotulo: 'Terceira' }] }],
} as unknown as NonNullable<DocumentoDaConfiguracao['formularios']>[number];
const enviado = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  formularios: [formulario],
} as DocumentoDaConfiguracao;

it.each([
  ['itens/0', 'uniplus.selecao.retificacao.dado_ja_coletado_removido'],
  ['grupos/0/subitens/0', 'uniplus.selecao.retificacao.dado_ja_coletado_removido'],
  ['itens/1', 'uniplus.selecao.retificacao.eixo_do_dado_ja_coletado_alterado'],
])('associa a recusa pelo endereço %s', (caminho, codigo) => {
  const recusa = {
    campo: `/formularios/0/${caminho}`,
    codigo,
    mensagem: 'Confira a pergunta.',
    pagina: 'https://exemplo.test/erro',
    ordem: 0,
    identificadores: [],
  };
  expect(recusasDaPergunta(formulario, caminho, enviado, [recusa])).toEqual([recusa]);
});
