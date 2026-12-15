import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  Pagina,
  criado,
  montarPagina,
  prova,
  sucesso,
  tipoComConferencia,
} from './tipos-etapa.testing';

function admitirApenasConferencia(p: Pagina): void {
  p.campo('admitePontuacao').click();
  p.campo('admiteEliminacao').click();
  p.campo('admiteConferencia').click();
}

describe('TiposEtapaPage — admissão de conferência', () => {
  let p: Pagina;
  afterEach(() => p.http.verify());

  it('associa o rótulo e o texto de apoio à caixa', async () => {
    p = await montarPagina();
    await p.abrirCadastro();
    const caixa = p.campo('admiteConferencia');
    expect(caixa.closest('label')?.textContent).toContain('Admitir conferência');
    expect(caixa.getAttribute('aria-describedby')).toBe('cfg-etapa-admite-ajuda');
    expect(p.elemento('#cfg-etapa-admite-ajuda').textContent).toContain('sem pontuar nem eliminar');
    expect(caixa.checked).toBe(false);
  });

  it('cria admitindo apenas conferência sem recusa local', async () => {
    p = await montarPagina();
    await p.abrirCadastro();
    admitirApenasConferencia(p);
    const requisicao = await p.enviar();
    expect(requisicao.request.body.avaliacao).toMatchObject({
      admiteConferencia: true,
      admitePontuacao: false,
      admiteEliminacao: false,
    });
    expect(p.edicao.form.valid).toBe(true);
    expect(p.edicao.erro()).toBeNull();
    requisicao.flush(...criado());
    await p.recarregarCom([prova]);
  });

  it('cria sem marcar conferência', async () => {
    p = await montarPagina();
    await p.abrirCadastro();
    const requisicao = await p.enviar();
    expect(requisicao.request.body.avaliacao.admiteConferencia).toBe(false);
    requisicao.flush(...criado());
    await p.recarregarCom([prova]);
  });

  it.each([true, false])('ao editar envia conferência %s como escolhida', async (manter) => {
    p = await montarPagina([tipoComConferencia]);
    await p.abrirEdicao(tipoComConferencia);
    expect(p.campo('admiteConferencia').checked).toBe(true);
    p.preencher('descricao', 'Descrição revisada');
    if (!manter) p.campo('admiteConferencia').click();
    const requisicao = await p.enviar(`${ESCRITA}/${tipoComConferencia.id}`);
    expect(requisicao.request.body).toMatchObject({
      descricao: 'Descrição revisada',
      avaliacao: { admiteConferencia: manter },
    });
    requisicao.flush(...sucesso());
    await p.recarregarCom([tipoComConferencia]);
  });
});
