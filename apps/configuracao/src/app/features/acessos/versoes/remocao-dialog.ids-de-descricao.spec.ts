import { beforeEach, describe, expect, it } from 'vitest';
import {
  abrir,
  abrirODialogoDeRemocao,
  assentar,
  botaoDoDialogoDeRemocao,
  reiniciarDuplas,
} from './perfil-detalhe.testing';

describe('descrição do motivo da remoção', () => {
  beforeEach(reiniciarDuplas);

  it('associa a dica e acrescenta o erro ao confirmar sem motivo', async () => {
    const { fixture, host } = await abrir();
    const dialogo = await abrirODialogoDeRemocao(fixture, host);
    const campo = dialogo.querySelector('textarea');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-remocao-ajuda');
    botaoDoDialogoDeRemocao(host).click();
    await assentar(fixture);
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-remocao-ajuda cfg-remocao-erro');
  });
});
