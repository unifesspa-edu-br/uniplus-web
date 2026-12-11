import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { passarOTempo } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  botao,
  CenarioDaInscricao,
  DIREITO,
  inscricao,
  MEDICINA,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const mensagem = 'A indicação da lista de espera foi recusada.';

function prepararInscricaoComListaDeEspera(
  cenario: CenarioDaInscricao,
  resposta: typeof DIREITO.id | null,
): void {
  cenario.servico.inscricao = inscricao({
    ...RESPONDIDA,
    ofertaCursoId: MEDICINA.id,
    ofertaCursoSegundaOpcaoId: DIREITO.id,
    indicaCursoDaListaDeEspera: true,
    ofertaCursoListaDeEsperaId: resposta,
  });
}

function recusaDaListaDeEspera() {
  const code = 'uniplus.selecao.inscricao.lista_de_espera_fora_das_opcoes';
  return apiFailure(
    {
      type: 'about:blank',
      title: mensagem,
      status: 422,
      code,
      traceId: '',
      errors: [{ field: 'ofertaCursoListaDeEsperaId', code, message: mensagem }],
    },
    422,
    new HttpHeaders(),
  );
}

function prepararRecusaDaListaDeEspera(cenario: CenarioDaInscricao): void {
  const recusa = recusaDaListaDeEspera();
  cenario.servico.recusaDoEnvio = recusa;
  vi.spyOn(cenario.servico, 'salvar').mockReturnValue(of(recusa));
}

describe('foco na recusa da lista de espera', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.opcoes = 2;
  });
  afterEach(() => cenario.encerrar());

  it.each([
    ['marcada', DIREITO.id, DIREITO.id, 'Enviar inscrição'],
    ['sem marcação', null, MEDICINA.id, 'Salvar rascunho'],
  ])('focaliza a opção %s após a recusa no passo do curso', async (_, resposta, destino, acao) => {
    prepararInscricaoComListaDeEspera(cenario, resposta);
    prepararRecusaDaListaDeEspera(cenario);
    const tela = await cenario.abrir();
    if (acao === 'Enviar inscrição') await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, acao));
    await passarOTempo(0);
    const grupo = tela.querySelector('fieldset[role="radiogroup"]');
    const radio = grupo?.querySelector(`[value="${destino}"]`);
    expect(grupo?.getAttribute('aria-describedby')).toBe('lista-ajuda lista-erro');
    expect(tela.querySelector('#lista-erro')?.textContent).toContain(mensagem);
    expect(document.activeElement).toBe(radio);
  });
});
