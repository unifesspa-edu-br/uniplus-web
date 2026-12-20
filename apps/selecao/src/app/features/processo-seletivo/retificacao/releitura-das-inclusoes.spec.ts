import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';

const primeira = { parte: 'etapa' as const, chave: 'a', nome: 'Primeira' };
const segunda = { parte: 'fase' as const, chave: 'b', nome: 'Segunda' };
const resultado = (inclusao: typeof primeira | typeof segunda) => ({
  resultado: 'versaoTrocada',
  datas: [],
  inclusoesEmConflito: [inclusao],
});
const arquivos = {
  alterando: () => false,
  relerAnexosDaVersaoVigente: async () => false,
  leitura: () => 'sucesso',
};

function preparar(): ReleituraDaRetificacao {
  const reler = vi
    .fn()
    .mockResolvedValueOnce(resultado(primeira))
    .mockResolvedValueOnce(resultado(segunda))
    .mockResolvedValueOnce(resultado(primeira));
  TestBed.configureTestingModule({
    providers: [
      ReleituraDaRetificacao,
      { provide: LeituraDaVersaoVigente, useValue: { relerVersaoAtual: reler } },
      {
        provide: PublicacaoDaRetificacao,
        useValue: {
          arquivos,
          envio: { reiniciar: vi.fn() },
          edicao: { confirmarVersaoAtual: vi.fn() },
        },
      },
    ],
  });
  const releitura = TestBed.inject(ReleituraDaRetificacao);
  releitura.trocarProcesso('processo');
  return releitura;
}

it('acumula conflitos até a ciência e limpa avisos ao descartar', async () => {
  const releitura = preparar();
  await releitura.carregar();
  await releitura.carregar();
  expect(releitura.inclusoesEmConflito()).toEqual([primeira, segunda]);
  releitura.ciente();
  expect(releitura.inclusoesEmConflito()).toEqual([]);
  await releitura.carregar();
  releitura.limparAvisos();
  expect(releitura.inclusoesEmConflito()).toEqual([]);
});

it('mantém o aviso de preenchimento entre releituras e o limpa ao trocar de processo', async () => {
  const releitura = preparar();
  const leitura = TestBed.inject(LeituraDaVersaoVigente);
  vi.mocked(leitura.relerVersaoAtual)
    .mockReset()
    .mockResolvedValueOnce({
      ...resultado(primeira),
      resultado: 'versaoTrocada',
      preenchimentoDescartado: true,
    })
    .mockResolvedValueOnce({
      ...resultado(segunda),
      resultado: 'versaoTrocada',
      preenchimentoDescartado: false,
    });
  await releitura.carregar();
  expect(releitura.preenchimentoDescartado()).toBe(true);
  await releitura.carregar();
  expect(releitura.preenchimentoDescartado()).toBe(true);
  releitura.trocarProcesso('outro');
  expect(releitura.preenchimentoDescartado()).toBe(false);
});
