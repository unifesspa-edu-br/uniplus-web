import { expect, it, vi } from 'vitest';
import {
  campos,
  montar,
  novas,
  partes,
  type Estado,
  type Estados,
  type Parte,
} from './inventario-do-preenchimento.testing';

const obrigatorios: Estado[] = ['DISPONIVEL', 'FORA_COM_SUBSTITUTA', 'FORA_SEM_SUBSTITUTA'];
const momentos: Estado[] = [...obrigatorios, 'SEM_REGRA'];
const documentos = obrigatorios.flatMap((ocupacao) =>
  obrigatorios.flatMap((quadro) => momentos.map((momento) => ({ ocupacao, quadro, momento }))),
);
const fora = (estado: Estado) =>
  estado === 'FORA_COM_SUBSTITUTA' || estado === 'FORA_SEM_SUBSTITUTA';
const siglas: Record<Estado, string> = {
  DISPONIVEL: 'D',
  FORA_COM_SUBSTITUTA: 'C',
  FORA_SEM_SUBSTITUTA: 'S',
  SEM_REGRA: 'N',
};
const nome = (e: Estados, p: Parte, valor: string) =>
  `O${siglas[e.ocupacao]} Q${siglas[e.quadro]} M${siglas[e.momento]} ${p} ${valor}`;
const casos = documentos.flatMap((estados) =>
  partes.flatMap((parte) => {
    const valores =
      parte === 'momento'
        ? estados[parte] === 'FORA_SEM_SUBSTITUTA'
          ? ['sem regra']
          : ['regra', 'sem regra']
        : estados[parte] === 'FORA_SEM_SUBSTITUTA'
          ? []
          : ['regra'];
    return valores
      .filter(
        (valor) =>
          !(parte === 'momento' && estados.momento === 'SEM_REGRA' && valor === 'sem regra'),
      )
      .map((valor) => ({ estados, parte, valor, nome: nome(estados, parte, valor) }));
  }),
);
const invalidos = documentos.flatMap((estados) =>
  partes.map((parte) => ({ estados, parte, nome: nome(estados, parte, 'inválida') })),
);
type Contexto = ReturnType<typeof montar>;

it.each(documentos.filter((estados) => estados.momento === 'SEM_REGRA'))(
  'mantém o momento sem regra quando já está sem regra: $ocupacao, $quadro',
  (estados) => {
    const c = montar(estados);
    const aplicar = vi.spyOn(c.edicao, 'aplicar');
    expect(c.servico.escolher('momento', null)).toEqual([]);
    expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(c.bloco);
    expect(aplicar).not.toHaveBeenCalled();
    expect(c.servico.temEscolhaEmAndamento()).toBe(false);
    expect(c.servico.aviso()).toBeNull();
    expect(c.saida.preenchido()).toBe(false);
  },
);

function escolha(parte: Parte, valor: string) {
  return valor === 'sem regra' ? null : novas[parte];
}

function esperado(bloco: Contexto['bloco'], trocas: Partial<Record<Parte, string>>) {
  const resultado = { ...bloco };
  for (const parte of partes) {
    if (!trocas[parte]) continue;
    Object.assign(resultado, { [campos[parte]]: escolha(parte, trocas[parte]) ?? undefined });
    if (parte === 'ocupacao') resultado.ordemDeOcupacao = ['A'];
    if (parte === 'quadro')
      resultado.quadroDeRemanejamento = [{ modalidadeCodigo: 'A', destinos: [] }];
  }
  return resultado;
}

function pendente(c: Contexto, valor: boolean) {
  expect(c.servico.temEscolhaEmAndamento()).toBe(valor);
  expect(c.publicacao.faltas().some((f) => f.campo === 'preenchimentoDasVagas')).toBe(valor);
}

function recusada(c: Contexto) {
  expect(c.servico.aviso()).toContain('não pôde ser gravada');
  expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(c.bloco);
  pendente(c, false);
}

function concluir(c: Contexto, outras: Parte[], trocas: Partial<Record<Parte, string>>) {
  for (const parte of outras) {
    const valor = parte === 'momento' ? 'sem regra' : 'regra';
    c.servico.escolher(parte, escolha(parte, valor));
    trocas[parte] = valor;
  }
  expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(esperado(c.bloco, trocas));
  pendente(c, false);
}

function verificar(caso: (typeof casos)[number], inverter: boolean) {
  const { estados, parte, valor } = caso;
  const c = montar(estados);
  const outras = partes.filter((p) => p !== parte && fora(estados[p]));
  c.servico.escolher(parte, escolha(parte, valor));
  if (outras.some((p) => p !== 'momento' && estados[p] === 'FORA_SEM_SUBSTITUTA'))
    return recusada(c);
  if (!outras.length) {
    expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(
      esperado(c.bloco, { [parte]: valor }),
    );
    return pendente(c, false);
  }
  expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(c.bloco);
  pendente(c, true);
  expect(c.saida.preenchido()).toBe(true);
  concluir(c, inverter ? outras.reverse() : outras, { [parte]: valor });
}

it.each(casos)('$nome; conclui na ordem indicada', (caso) => verificar(caso, false));
it.each(
  casos.filter(
    ({ estados, parte }) => partes.filter((p) => p !== parte && fora(estados[p])).length === 2,
  ),
)('$nome; conclui na ordem inversa', (caso) => verificar(caso, true));
it.each(invalidos)('$nome; recusa valor não oferecido', ({ estados, parte }) => {
  const c = montar(estados);
  c.servico.escolher(parte, { codigo: 'INVALIDA', versao: '1' });
  recusada(c);
});
it.each(
  casos.filter(({ estados, parte }) => {
    const outras = partes.filter((p) => p !== parte && fora(estados[p]));
    return (
      outras.length > 0 &&
      !outras.some((p) => p !== 'momento' && estados[p] === 'FORA_SEM_SUBSTITUTA')
    );
  }),
)('$nome; descartar restaura o documento', ({ estados, parte, valor }) => {
  const c = montar(estados);
  c.servico.escolher(parte, escolha(parte, valor));
  expect(c.servico.temEscolhaEmAndamento()).toBe(true);
  c.edicao.descartar();
  expect(c.edicao.documento()?.preenchimentoDasVagas).toEqual(c.bloco);
  pendente(c, false);
  expect(c.saida.preenchido()).toBe(false);
});
