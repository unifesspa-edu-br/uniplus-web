import { describe, expect, it } from 'vitest';

import { avisoDoNovoEnvio } from './aviso-do-novo-envio';
import { HABILITACAO } from './pre-analises.testing';

const ATE = 'até a pré-análise ser concluída outra vez.';
const FIM = '02/02/2027, 23:59, horário de Belém';
const LIVRE = { ...HABILITACAO, titulo: 'Inscrição', novoEnvioBloqueadoSeDevolvida: false };
const SEM_FIM = { ...HABILITACAO, titulo: 'Recurso', fimDoPrazo: null };

describe('avisoDoNovoEnvio', () => {
  it('não avisa quando nenhum formulário fica bloqueado', () => {
    expect(avisoDoNovoEnvio([LIVRE])).toBeNull();
    expect(avisoDoNovoEnvio([])).toBeNull();
  });

  it('com um formulário, diz até quando vai o prazo dele', () => {
    expect(avisoDoNovoEnvio([HABILITACAO])).toEqual({
      texto: `A pessoa candidata não poderá enviar de novo o formulário Habilitação ${ATE} O prazo dela termina em ${FIM}. Se a nova conclusão vier depois disso, ela não poderá mais enviar.`,
      prazos: [],
    });
  });

  it('só um de dois bloqueado é avisado como um, sem citar o outro', () => {
    const aviso = avisoDoNovoEnvio([LIVRE, HABILITACAO]);

    expect(aviso?.texto).toContain('o formulário Habilitação');
    expect(aviso?.texto).not.toContain('Inscrição');
    expect(aviso?.prazos).toEqual([]);
  });

  it('sem data de fim, diz isso no lugar das frases do prazo', () => {
    expect(avisoDoNovoEnvio([SEM_FIM])?.texto).toBe(
      `A pessoa candidata não poderá enviar de novo o formulário Recurso ${ATE} Este formulário não tem data de fim.`,
    );
  });

  it('chama o formulário sem título pela posição entre os conferidos', () => {
    const semTitulo = { ...HABILITACAO, titulo: null };

    expect(avisoDoNovoEnvio([LIVRE, semTitulo])?.texto).toContain(
      'enviar de novo o formulário 2 até',
    );
  });

  it('com mais de um, lista o prazo de cada formulário bloqueado', () => {
    expect(avisoDoNovoEnvio([HABILITACAO, SEM_FIM, LIVRE])).toEqual({
      texto: `A pessoa candidata não poderá enviar de novo estes formulários ${ATE} Depois do fim de cada prazo, ela não poderá mais enviar:`,
      prazos: [`Habilitação: até ${FIM}`, 'Recurso: sem data de fim'],
    });
  });
});
