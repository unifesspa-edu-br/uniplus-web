import {
  MotivoDaEsperaPorEntrevistaCodigo,
  MotivoParaRemarcarEntrevistaCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { abrirComPessoas, PESSOAS, type PaginaMontada } from './indicacao.testing';

const espera = [
  { codigo: MotivoDaEsperaPorEntrevistaCodigo.SEM_HORARIO_LIVRE, rotulo: 'Sem horário livre' },
  { codigo: MotivoDaEsperaPorEntrevistaCodigo.SEM_BANCA_COMPLETA, rotulo: 'Sem banca completa' },
];
const remarcar = [
  {
    codigo: MotivoParaRemarcarEntrevistaCodigo.BANCA_INCOMPLETA,
    rotulo: 'Banca incompleta no horário da entrevista',
  },
  {
    codigo: MotivoParaRemarcarEntrevistaCodigo.ENVIO_PRORROGADO,
    rotulo: 'Envio prorrogado para depois do dia marcado',
  },
];

describe('Motivos de entrevista na relação', () => {
  let pagina: PaginaMontada;
  afterEach(() => pagina.http.verify());

  it.each([
    { descricao: 'espera', espera, remarcar: [], mostraEspera: true, mostraRemarcacao: false },
    {
      descricao: 'outro horário',
      espera: [],
      remarcar,
      mostraEspera: false,
      mostraRemarcacao: true,
    },
    { descricao: 'ambos', espera, remarcar, mostraEspera: true, mostraRemarcacao: true },
    {
      descricao: 'listas vazias',
      espera: [],
      remarcar: [],
      mostraEspera: false,
      mostraRemarcacao: false,
    },
  ])('mostra os motivos: $descricao', async (caso) => {
    pagina = await abrirComPessoas(undefined, [
      {
        ...PESSOAS[0],
        motivosDaEsperaPorEntrevista: caso.espera,
        motivosParaRemarcarEntrevista: caso.remarcar,
      },
    ]);
    const celula = (pagina.fixture.nativeElement as HTMLElement).querySelector(
      '[data-label="Situação"]',
    );
    const texto = celula?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    expect(texto.includes('Sem entrevista marcada: Sem horário livre; Sem banca completa')).toBe(
      caso.mostraEspera,
    );
    expect(
      texto.includes(
        'Precisa de outro horário: Banca incompleta no horário da entrevista; Envio prorrogado para depois do dia marcado',
      ),
    ).toBe(caso.mostraRemarcacao);
    if (!caso.mostraEspera) expect(texto).not.toContain('Sem entrevista marcada:');
    if (!caso.mostraRemarcacao) expect(texto).not.toContain('Precisa de outro horário:');
  });
});
