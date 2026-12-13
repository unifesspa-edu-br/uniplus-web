import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listarDatas } from './datas-da-retificacao';
import { recusasDeFormularioObrigatorio } from './recusas-de-formulario-obrigatorio';
import { documentoDaVersao } from './retificacao.testing';

it('compartilha a regra posicional entre datas e recusas', () => {
  const arquivos = ['datas-da-retificacao.ts', 'recusas-de-formulario-obrigatorio.ts'];
  for (const arquivo of arquivos) {
    const fonte = readFileSync(new URL(arquivo, import.meta.url), 'utf8');
    expect(fonte).toContain('nomePosicionalDaFase(fase, posicao)');
  }
});

const problema = {
  type: 'about:blank',
  title: 'Recusado',
  traceId: '',
  status: 422,
  code: 'uniplus.selecao.validacao',
  errors: [
    {
      field: '/cronograma/fases/0',
      code: 'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio',
      message: 'Recusado',
    },
  ],
};

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'INSCRICAO',
  noMesmoMomentoDaAnterior: false,
};
function documentoComNome(nome: string | undefined) {
  return {
    ...documentoDaVersao('Processo'),
    cronograma: { fases: [{ ...fase, tipoFaseNome: nome }] },
  };
}

it.each([undefined, 'Inscrição'])('usa o mesmo nome em datas e recusas: %s', (nome) => {
  const documento = documentoComNome(nome);
  expect(recusasDeFormularioObrigatorio(problema, documento)[0].nome).toBe(
    listarDatas(documento)[0].nome,
  );
  expect(listarDatas(documento)[0].nome).toBe(nome ?? 'Fase 1');
});
