import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { comInscricao } from './formulario-de-inscricao.testing';
import { conteudoDaInscricao } from './formularios-do-rascunho';
import {
  PROCESSO,
  proximoPasso,
  ROTA_INSCRICAO,
  ROTA_PROCESSO,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

describe('FormularioPassoComponent: gravação sem resposta', () => {
  let contexto: ContextoDoPasso;

  usarPasso((montado) => {
    contexto = montado;
  });

  function mudarUmRotulo(): void {
    const { formulario } = contexto.store.draft();
    const conteudo = conteudoDaInscricao(formulario, new Set(['INSCRICAO']));
    const itens = conteudo.itens?.map((item) =>
      item.dadoCodigo === 'PCD'
        ? { ...item, apresentacao: { ...item.apresentacao, rotulo: 'Outro' } }
        : item,
    );
    contexto.store.patchObjectSection(
      'formulario',
      comInscricao(formulario, { ...conteudo, itens: itens ?? [] }),
    );
  }

  it('não afirma que o formulário não foi gravado', async () => {
    mudarUmRotulo();
    const { controller, fixture } = contexto;
    const gravacao = fixture.componentInstance.persistir();
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO);
    await proximoPasso();
    controller.expectOne(`${ROTA_INSCRICAO}/itens`).error(new ProgressEvent('error'));
    await proximoPasso();
    controller.match(ROTA_PROCESSO).forEach((pedido) => pedido.flush(PROCESSO));

    const resultado = await gravacao;
    expect(resultado.valid ? [] : resultado.messages).toEqual([
      `Sem resposta do servidor (formulário "Inscrição — Medicina 2027"). ${MENSAGEM_SEM_RESPOSTA}`,
    ]);
  });
});
