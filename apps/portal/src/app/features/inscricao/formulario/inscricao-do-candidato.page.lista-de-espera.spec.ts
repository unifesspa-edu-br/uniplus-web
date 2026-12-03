import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  MEDICINA,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('lista de espera na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('mostra legenda, ajuda e alternativas sem marcação com uma oferta', async () => {
    const anterior = inscricao(RESPONDIDA);
    cenario.servico.inscricao = {
      ...anterior,
      escolhasDeCurso: {
        ...anterior.escolhasDeCurso,
        indicaCursoDaListaDeEspera: true,
      },
    };
    const tela = await cenario.abrir();
    const grupo = tela.querySelector('[role="radiogroup"][aria-describedby="lista-ajuda"]');
    expect(grupo?.querySelector('legend')?.textContent).toContain(
      'Em qual curso você quer ficar na lista de espera?',
    );
    expect(grupo?.textContent).toContain(`Apenas ${MEDICINA.nome}`);
    expect(grupo?.textContent).toContain('Não quero participar');
    expect(grupo?.querySelector('input:checked')).toBeNull();
    await cenario.clicar(botao(tela, 'Próximo passo'));
    expect(tela.querySelector('#lista-erro')?.textContent).toContain('Falta responder');
  });
});
