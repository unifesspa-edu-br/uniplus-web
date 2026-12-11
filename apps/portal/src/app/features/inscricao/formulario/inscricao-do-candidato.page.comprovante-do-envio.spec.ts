import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  ok,
  RECIBO,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const reciboDoEnvio = {
  ...RECIBO,
  inscricaoId: '0199e000-0000-7000-8000-0000000000e5',
  numeroDoComprovante: 5,
};
const rotaDoComprovante = [
  '/inscricao',
  'comprovante',
  reciboDoEnvio.inscricaoId,
  reciboDoEnvio.numeroDoComprovante,
];

describe('Comprovante do envio da inscrição', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it('abre o comprovante do próprio recibo devolvido no envio', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    cenario.servico.submeter = () => ok(reciboDoEnvio);
    const tela = await cenario.abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(navegar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(rotaDoComprovante, {
      info: { envioConfirmado: reciboDoEnvio },
    });
    for (const itemDoReciboPadrao of Object.values(RECIBO)) {
      expect(navegar.mock.calls[0][0]).not.toContain(itemDoReciboPadrao);
    }
  });
});
