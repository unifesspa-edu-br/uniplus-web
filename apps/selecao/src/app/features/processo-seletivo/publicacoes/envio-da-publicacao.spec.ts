import { HttpContext } from '@angular/common/http';
import { describe, expect, it, vi } from 'vitest';
import { montarEnvio, type OrigemDoEnvio } from './envio-da-publicacao';

const api = { publicarProdutoPrevisto: vi.fn(), publicarAtoAvulso: vi.fn() };
const origem: OrigemDoEnvio = {
  api: api as unknown as OrigemDoEnvio['api'],
  processoId: 'processo',
  item: null,
  politicaExiste: false,
  valores: {
    tipoAtoCodigo: 'AVISO',
    numero: '3',
    dataDoAto: '2026-10-19',
    assinante: 'Pró-reitoria',
    atoCorrigidoId: 'escolhido',
    motivoDaCorrecao: 'Corrige a data',
    politicaDeDivulgacaoConfirmada: false,
  },
  escolheAtoCorrigido: false,
  atoDaCorrecao: null,
  anexos: [],
};

function prepararEnvioComPolitica(politicaExiste: boolean, marcada: boolean) {
  return montarEnvio(
    {
      ...origem,
      item: { id: 'item' } as OrigemDoEnvio['item'],
      politicaExiste,
      valores: { ...origem.valores, politicaDeDivulgacaoConfirmada: marcada },
    },
    'principal',
  );
}

function verificarEnvioComPolitica(envio: ReturnType<typeof montarEnvio>, esperado: boolean): void {
  const contexto = new HttpContext();
  envio.enviar(contexto);
  expect(envio.pedido).toMatchObject({ politicaDeDivulgacaoConfirmada: esperado });
  expect(api.publicarProdutoPrevisto).toHaveBeenLastCalledWith(
    'processo',
    'item',
    envio.pedido,
    contexto,
  );
}

describe('montarEnvio', () => {
  it.each([
    [true, true, true],
    [true, false, false],
    [false, true, false],
    [false, false, false],
  ])(
    'confirma a política somente quando existe e foi marcada: %s, %s',
    (politicaExiste, marcada, esperado) => {
      const envio = prepararEnvioComPolitica(politicaExiste, marcada);
      verificarEnvioComPolitica(envio, esperado);
    },
  );
  it('envia ato avulso com o tipo escolhido', () => {
    const envio = montarEnvio(origem, 'principal');
    const contexto = new HttpContext();
    envio.enviar(contexto);
    expect(envio.pedido).toMatchObject({ tipoAtoCodigo: 'AVISO' });
    expect(api.publicarAtoAvulso).toHaveBeenLastCalledWith('processo', envio.pedido, contexto);
  });
  it('usa o ato da correção quando existe', () => {
    const atoDaCorrecao = { id: 'corrigido' } as OrigemDoEnvio['atoDaCorrecao'];
    const envio = montarEnvio({ ...origem, atoDaCorrecao, escolheAtoCorrigido: true }, 'principal');
    expect(envio.pedido).toMatchObject({ atoCorrigidoId: 'corrigido' });
  });
  it('usa o ato escolhido quando a pessoa escolhe', () => {
    const envio = montarEnvio({ ...origem, escolheAtoCorrigido: true }, 'principal');
    expect(envio.pedido).toMatchObject({ atoCorrigidoId: 'escolhido' });
  });
  it('não envia ato corrigido quando não escolhe', () => {
    const envio = montarEnvio(origem, 'principal');
    expect(envio.pedido).not.toHaveProperty('atoCorrigidoId');
  });
  it('envia o documento do resultado e apenas os arquivos com assinatura confirmada', () => {
    const envio = montarEnvio(
      {
        ...origem,
        item: { id: 'item' } as OrigemDoEnvio['item'],
        documentoDoResultado: {
          id: 'resultado',
          arquivos: [
            { arquivoId: 'arquivo-1', assinadoId: 'assinado-1' },
            { arquivoId: 'arquivo-2', assinadoId: null },
          ],
        },
      },
      'principal',
    );
    expect(envio.pedido).toMatchObject({
      documentoPrincipalId: 'principal',
      documentoDoResultadoId: 'resultado',
      arquivosAssinados: [{ arquivoId: 'arquivo-1', assinadoId: 'assinado-1' }],
    });
    expect(envio.pedido).not.toHaveProperty('assinante');
  });
  it('não envia documento do resultado nem arquivos assinados na correção', () => {
    const envio = montarEnvio(
      {
        ...origem,
        item: { id: 'item' } as OrigemDoEnvio['item'],
        atoDaCorrecao: { id: 'corrigido' } as OrigemDoEnvio['atoDaCorrecao'],
        documentoDoResultado: { id: 'resultado', arquivos: [] },
      },
      'principal',
    );
    expect(envio.pedido).not.toHaveProperty('documentoDoResultadoId');
    expect(envio.pedido).not.toHaveProperty('arquivosAssinados');
    expect(envio.pedido).toHaveProperty('assinante');
  });
});
