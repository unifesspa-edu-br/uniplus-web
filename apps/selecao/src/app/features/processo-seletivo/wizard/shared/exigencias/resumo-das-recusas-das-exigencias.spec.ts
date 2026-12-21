import type { ProblemDetails } from '@uniplus/shared-core/http';
import { expect, it } from 'vitest';
import { exigencia, rascunho } from './exigencias.testing';
import { regrasDeComprovacaoParaEnvio } from './gravacao-das-exigencias';
import {
  resumoDasRecusasDasExigencias as resumoComDestinos,
  resolverDestinoDaRecusa,
} from './resumo-das-recusas-das-exigencias';

it('distingue pelo nome da fase exigências do mesmo tipo em fases diferentes', () => {
  const documentos = rascunho(
    exigencia({ tipoDocumentoNome: 'Identidade', faseCodigo: 'HABILITACAO' }),
    exigencia({ tipoDocumentoNome: 'Identidade', faseCodigo: 'INSCRICAO' }),
  );
  const origens = documentos.regrasDeComprovacao.map((regra) => ({
    identificadorDaRegra: regra.identificadorNoRascunho,
    itens: [],
  }));
  const errors = [0, 1].map((indice) => ({
    field: `regrasDeComprovacao[${indice}].documento.requisitos.prazoDeEmissao.referencia`,
    code: 'CAMPO',
    message: 'Confira.',
  }));
  const resultado = resumoDasRecusasDasExigencias(
    { type: '', title: '', status: 422, code: '', traceId: '', errors },
    origens,
    documentos,
    {
      tipos: new Map(),
      nomeDaFase: (codigo) => (codigo === 'HABILITACAO' ? 'Habilitação' : 'Inscrição'),
    },
  );
  expect(resultado).toEqual([
    'Identidade — Habilitação — Prazo de emissão: Confira. (código CAMPO)',
    'Identidade — Inscrição — Prazo de emissão: Confira. (código CAMPO)',
  ]);
});

it('distingue recusas iguais de regras de comprovação diferentes', () => {
  const documentos = rascunho();
  const origens = [0, 1].map((indice) => ({ identificadorDaRegra: `grupo-${indice}`, itens: [] }));
  const errors = [0, 1].map((indice) => ({
    field: `regrasDeComprovacao[${indice}].itens`,
    code: 'CAMPO',
    message: 'Confira.',
  }));
  expect(
    resumoDasRecusasDasExigencias(
      { type: '', title: '', status: 422, code: '', traceId: '', errors },
      origens,
      documentos,
      { tipos: new Map(), nomeDaFase: (codigo) => codigo },
    ),
  ).toEqual([
    'Regra de comprovação 1 — Documentos: Confira. (código CAMPO)',
    'Regra de comprovação 2 — Documentos: Confira. (código CAMPO)',
  ]);
});

it('usa rótulos visíveis da combinação e omite campo desconhecido', () => {
  const campos = ['cardinalidade.quantidadeMinima', 'indeferimento.basesLegais', 'desconhecido'];
  const errors = campos.map((campo) => ({
    field: `regrasDeComprovacao[1].${campo}`,
    code: 'CAMPO',
    message: 'Confira.',
  }));
  expect(
    resumoDasRecusasDasExigencias(
      { type: '', title: '', status: 422, code: '', traceId: '', errors },
      [0, 1].map((indice) => ({ identificadorDaRegra: `grupo-${indice}`, itens: [] })),
      rascunho(),
      { tipos: new Map(), nomeDaFase: (codigo) => codigo },
    ),
  ).toEqual([
    'Regra de comprovação 2 — Quantidade mínima: Confira. (código CAMPO)',
    'Regra de comprovação 2 — Normas: Confira. (código CAMPO)',
    'Regra de comprovação 2: Confira. (código CAMPO)',
  ]);
});

it('mostra a fase da origem ao recusar uma exigência copiada para outra fase', () => {
  const documentos = {
    ...rascunhoParaFases(),
    emTodasAsFases: ['rg'],
  };
  const processo = {
    faseIdPorCodigo: new Map([
      ['ISENCAO', '1'],
      ['AVALIACAO', '2'],
      ['RESULTADO', '3'],
    ]),
    modalidadesOfertadas: [],
    etapaIdPorChave: new Map<string, string>(),
    formulariosPorFase: new Map([
      ['ISENCAO', ['INSCRICAO']],
      ['AVALIACAO', ['INSCRICAO']],
      ['RESULTADO', ['INSCRICAO']],
    ]),
  };
  const envio = regrasDeComprovacaoParaEnvio(documentos, processo);
  const errors = [0, 1, 2, 2].map((indice) => ({
    field: `regrasDeComprovacao[${indice}].documento.requisitos.tamanhoMaximoBytes`,
    code: 'CAMPO',
    message: 'Confira.',
  }));
  expect(
    resumoDasRecusasDasExigencias(
      { type: '', title: '', status: 422, code: '', traceId: '', errors },
      envio.origens,
      documentos,
      { tipos: new Map(), nomeDaFase: (codigo) => codigo },
    ),
  ).toEqual([
    'Identidade — ISENCAO — Tamanho máximo: Confira. (código CAMPO)',
    'Identidade — AVALIACAO — Tamanho máximo: Confira. (código CAMPO)',
    'Identidade — ISENCAO — Tamanho máximo: Confira. (código CAMPO)',
  ]);
});

function rascunhoParaFases() {
  return rascunho(
    exigencia({
      tipoDocumentoId: 'rg',
      tipoDocumentoNome: 'Identidade',
      faseCodigo: 'ISENCAO',
      formularioCodigo: 'INSCRICAO',
    }),
    exigencia({
      tipoDocumentoId: 'rg',
      tipoDocumentoNome: 'Identidade',
      faseCodigo: 'AVALIACAO',
      formularioCodigo: 'INSCRICAO',
    }),
  );
}

it('distingue campo ausente de campo vazio e elimina a repetição exata', () => {
  const causa = { code: 'CAMPO', message: 'Confira.' };
  const resultado = resumoDasRecusasDasExigencias(
    {
      type: '',
      title: '',
      status: 422,
      code: '',
      traceId: '',
      errors: [causa, { ...causa, field: '' }, causa],
    },
    [],
    rascunho(),
    { tipos: new Map(), nomeDaFase: (codigo) => codigo },
  );
  expect(resultado).toEqual(['Confira. (código CAMPO)', 'Confira. (código CAMPO)']);
});

it('mostra a posição da regra quando falta o nome do documento', () => {
  const documentos = rascunho(exigencia({ tipoDocumentoNome: '' }));
  const origens = documentos.regrasDeComprovacao.map((regra) => ({
    identificadorDaRegra: regra.identificadorNoRascunho,
    itens: [],
  }));
  const errors = [{ field: 'regrasDeComprovacao[0].forma', code: 'CAMPO', message: 'Confira.' }];
  expect(
    resumoDasRecusasDasExigencias(
      { type: '', title: '', status: 422, code: '', traceId: '', errors },
      origens,
      documentos,
      { tipos: new Map(), nomeDaFase: (codigo) => codigo },
    ),
  ).toEqual([
    'Regra de comprovação 1 — Como os documentos são combinados: Confira. (código CAMPO)',
  ]);
});

function resumoDasRecusasDasExigencias(
  problema: ProblemDetails,
  origens: Parameters<typeof resolverDestinoDaRecusa>[1],
  documentos: Parameters<typeof resumoComDestinos>[2],
  catalogos: Parameters<typeof resumoComDestinos>[3],
) {
  const destinos = (problema.errors ?? []).map((erro) =>
    resolverDestinoDaRecusa(erro.field ?? '', origens),
  );
  return resumoComDestinos(problema, destinos, documentos, catalogos);
}

it('usa os rótulos visíveis para normas indexadas e consequência do documento', () => {
  const campos = [
    'documento.indeferimento.basesLegais[0].referencia',
    'documento.indeferimento.consequenciaDoDescumprimento',
  ];
  const errors = campos.map((campo) => ({
    field: `regrasDeComprovacao[0].${campo}`,
    code: 'CAMPO',
    message: 'Confira.',
  }));
  expect(
    resumoDasRecusasDasExigencias(
      { type: '', title: '', status: 422, code: '', traceId: '', errors },
      [{ identificadorDaRegra: 'grupo', itens: [] }],
      rascunho(),
      { tipos: new Map(), nomeDaFase: (codigo) => codigo },
    ),
  ).toEqual([
    'Regra de comprovação 1 — Normas: Confira. (código CAMPO)',
    'Regra de comprovação 1 — Se não for entregue: Confira. (código CAMPO)',
  ]);
});
