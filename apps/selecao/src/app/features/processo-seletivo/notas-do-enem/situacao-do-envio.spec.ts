import { describe, expect, it } from 'vitest';

import { envioAoInep, parteDoEnvio } from './envios-ao-inep.testing';
import {
  edicaoCompleta,
  fraseDasPartesPendentes,
  partesPendentes,
  retornoDaParte,
  ultimoEnvio,
} from './situacao-do-envio';

const RECEBIDA = ['2026-10-27T12:00:00Z'];

function envioComPartesPendentes(...pendentes: readonly number[]) {
  const partes = [1, 2, 3, 4].map((numero) =>
    parteDoEnvio(numero, { recebidoEm: pendentes.includes(numero) ? [] : RECEBIDA }),
  );
  return envioAoInep({ partes });
}

describe('ultimoEnvio', () => {
  it('escolhe o de maior data de geração, qualquer que seja a ordem da lista', () => {
    const antigo = envioAoInep({ geradoEm: '2026-10-01T08:00:00Z' });
    const recente = envioAoInep({ geradoEm: '2026-10-20T08:00:00Z' });
    const intermediario = envioAoInep({ geradoEm: '2026-10-10T08:00:00Z' });

    expect(ultimoEnvio([antigo, recente, intermediario])).toBe(recente);
    expect(ultimoEnvio([recente, intermediario, antigo])).toBe(recente);
    expect(ultimoEnvio([intermediario, antigo, recente])).toBe(recente);
  });

  it('compara as datas como instantes, e não como texto', () => {
    const escritoComoHoraDeBelem = envioAoInep({ geradoEm: '2026-10-10T23:00:00-03:00' });
    const escritoComoHoraUtc = envioAoInep({ geradoEm: '2026-10-11T01:00:00+00:00' });

    expect(ultimoEnvio([escritoComoHoraDeBelem, escritoComoHoraUtc])).toBe(escritoComoHoraDeBelem);
  });

  it('devolve nulo quando não há envio', () => {
    expect(ultimoEnvio([])).toBeNull();
  });
});

describe('partesPendentes', () => {
  it('lista, em ordem, as partes sem retorno', () => {
    const envio = envioAoInep({
      partes: [parteDoEnvio(3), parteDoEnvio(1, { recebidoEm: RECEBIDA }), parteDoEnvio(2)],
    });

    expect(partesPendentes(envio).map((parte) => parte.numero)).toEqual([2, 3]);
  });

  it('é vazia quando todas as partes receberam o retorno', () => {
    expect(partesPendentes(envioComPartesPendentes())).toEqual([]);
  });
});

describe('retornoDaParte', () => {
  it('devolve o recebimento mais recente da parte', () => {
    const parte = parteDoEnvio(1, {
      recebidoEm: ['2026-10-27T12:00:00Z', '2026-10-29T09:30:00Z', '2026-10-28T10:00:00Z'],
    });

    expect(retornoDaParte(parte)).toBe('2026-10-29T09:30:00Z');
  });

  it('devolve nulo quando o retorno ainda não chegou', () => {
    expect(retornoDaParte(parteDoEnvio(2))).toBeNull();
  });
});

describe('edicaoCompleta', () => {
  it('é verdadeira quando as partes recebidas são todas as do envio', () => {
    expect(edicaoCompleta(envioComPartesPendentes())).toBe(true);
  });

  it('é falsa enquanto falta o retorno de alguma parte', () => {
    expect(edicaoCompleta(envioComPartesPendentes(4))).toBe(false);
  });

  it('segue o total informado pela API, e não a contagem das partes em tela', () => {
    const envio = envioAoInep({ partes: [parteDoEnvio(1, { recebidoEm: RECEBIDA })] });

    expect(edicaoCompleta({ ...envio, totalDePartes: 2 })).toBe(false);
  });
});

describe('fraseDasPartesPendentes', () => {
  it('diz qual parte falta, no singular', () => {
    expect(fraseDasPartesPendentes(envioComPartesPendentes(2))).toBe('falta a parte 2');
  });

  it('une duas partes com "e"', () => {
    expect(fraseDasPartesPendentes(envioComPartesPendentes(2, 3))).toBe('faltam as partes 2 e 3');
  });

  it('separa três ou mais partes por vírgula e fecha com "e"', () => {
    expect(fraseDasPartesPendentes(envioComPartesPendentes(2, 3, 4))).toBe(
      'faltam as partes 2, 3 e 4',
    );
  });

  it('é nula quando nada está pendente', () => {
    expect(fraseDasPartesPendentes(envioComPartesPendentes())).toBeNull();
  });
});
