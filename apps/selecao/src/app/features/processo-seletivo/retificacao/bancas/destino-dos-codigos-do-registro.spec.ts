import registro from '@uniplus/shared-data/openapi/codigos-de-erro.json';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import {
  CAMPOS_DE_DELIBERACAO,
  destinoDaRecusa,
  type DestinoDoCampoDaBanca,
} from './destino-do-campo-da-banca';
import { recusasDasBancasNoDocumento } from './recusas-das-bancas-no-documento';

const codigos = registro.codigos
  .map(({ codigo }) => codigo)
  .filter((codigo) => codigo.startsWith('uniplus.selecao.banca.'));
const documento = {
  cronograma: { fases: [{ chave: 'fase', bancasRequeridas: [{ chave: 'banca-fase' }] }] },
  etapas: [{ chave: 'etapa', bancas: [{ chave: 'banca-etapa' }] }],
};
const listas = [
  ['/cronograma/fases/0/bancasRequeridas', 'banca-fase'],
  ['/etapas/0/bancas', 'banca-etapa'],
] as const;
const campos = {
  tipo: 'tipoBancaCodigo',
  forma: 'formaDaSessao',
  liberacao: 'declaracaoDeParticipacao/liberacao',
  limite: 'limiteDeCadastrosPorAvaliador',
  atribuicao: 'formaDeAtribuicaoAosAvaliadores',
  composicao: 'regraDeDeliberacao/integrantes',
  modalidades: 'modalidadesDaConvocacao',
  consequencia: 'consequenciaDaAusencia',
  banca: '',
} satisfies Record<Exclude<DestinoDoCampoDaBanca, `deliberacao-${string}`>, string>;

const camposDeDeliberacao = CAMPOS_DE_DELIBERACAO.map(
  (campo) => [`deliberacao-${campo}`, `regraDeDeliberacao/${campo}`] as const,
);

function recusa(codigo: string, field: string) {
  return recusasDoProblema({
    code: 'recusa',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: [{ field, code: codigo, message: 'Confira a informação.' }],
  }).deCampo;
}

function conferir(
  codigo: string,
  [lista, chave]: (typeof listas)[number],
  sufixo: string,
  destino: string,
) {
  const resultado = recusasDasBancasNoDocumento(recusa(codigo, lista + sufixo), documento, 'Falha');
  const encontradas = [...resultado.values()].flat();
  if (destino === 'resumo') {
    expect(encontradas).toHaveLength(0);
    return;
  }
  expect(resultado.get(chave)).toHaveLength(1);
  expect(encontradas).toHaveLength(1);
  expect(destinoDaRecusa(encontradas[0].campo)).toBe(destino);
}

describe('destino dos códigos do registro de erros', () => {
  it('encontra códigos de banca no registro', () => expect(codigos.length).toBeGreaterThan(0));
  it.each(codigos)('encaminha %s por fase e etapa', (codigo) => {
    for (const lista of listas) {
      conferir(codigo, lista, '/0/regraDeDeliberacao/quorum', 'deliberacao-quorum');
      conferir(codigo, lista, '/0', 'banca');
      conferir(codigo, lista, '', 'resumo');
    }
  });
  it.each([...Object.entries(campos), ...camposDeDeliberacao])(
    'encaminha o campo de %s a um único destino',
    (destino, campo) => {
      for (const lista of listas) {
        conferir(codigos[0], lista, `/0${campo ? `/${campo}` : ''}`, destino);
      }
    },
  );
  it('encaminha a faixa de integrantes à composição', () => {
    for (const lista of listas) {
      conferir(codigos[0], lista, '/0/regraDeDeliberacao/faixaDeIntegrantes', 'composicao');
    }
  });
});
