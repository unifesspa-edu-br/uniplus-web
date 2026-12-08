import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  TEXTO_DAS_CAUSAS_SEM_LUGAR,
  TITULO_DA_FALHA_DO_SERVIDOR,
  duasCausasDoCampo,
  falhaDoServidorComCausa,
  mensagensDoControle,
  recusaComCausas,
} from '../../shared/formulario/recusas.testing';
import {
  ESCRITA,
  Pagina,
  decreto,
  montarPagina,
  portaria,
  problema,
} from './base-legal-do-fada.testing';

const CONFLITO_COM_CAUSAS = recusaComCausas('descricao');

describe('BaseLegalDoFadaPage — várias causas na mesma recusa ao salvar', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina([portaria, decreto]);
  });
  afterEach(() => p.http.verify());

  async function recusarCom(errors: readonly object[]): Promise<void> {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(422, { code: 'uniplus.validacao', errors }));
    await p.propagar();
  }

  it('marca as recusas do campo e mostra as demais mensagens no alerta', async () => {
    await recusarCom([...duasCausasDoCampo('descricao'), ...CAUSAS_SEM_LUGAR_NA_TELA]);

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual(MENSAGENS_DO_CAMPO);
    expect(p.elemento('ui-drawer ui-alert').textContent).toContain(TEXTO_DAS_CAUSAS_SEM_LUGAR);
  });

  it('as recusas da lista e de cada município aparecem juntas na busca de município, sem repetir', async () => {
    await recusarCom([...duasCausasDoCampo('municipios'), ...duasCausasDoCampo('municipios[1]')]);

    expect(p.elemento('#cfg-blbr-municipios-erro').textContent?.trim()).toBe(
      MENSAGENS_DO_CAMPO.join(' '),
    );
  });

  it('no 409 com causas, marca o campo e mostra as demais mensagens no alerta', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(409, CONFLITO_COM_CAUSAS));
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual(MENSAGENS_DO_CAMPO);
    expect(p.edicao.erro()).toBe(TEXTO_DAS_CAUSAS_SEM_LUGAR);
  });

  it('na edição, mostra a recusa geral e marca a recusa de descrição', async () => {
    const recusa = duasCausasDoCampo('descricao')[0];
    const recusaGeral = CAUSAS_SEM_LUGAR_NA_TELA[2];
    await p.abrirEdicao();
    (await p.enviar(`${ESCRITA}/${portaria.id}`)).flush(
      ...problema(422, { code: 'uniplus.validacao', errors: [recusa, recusaGeral] }),
    );
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual([recusa.message]);
    const alerta = p.elemento('ui-drawer ui-alert').textContent;
    expect(alerta).toContain(recusaGeral.message);
    expect(alerta).not.toContain('Falha');
  });

  it('na falha do servidor com causas, mostra só o título e não marca o campo', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('descricao')));
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual([]);
    expect(p.edicao.erro()).toBe(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
