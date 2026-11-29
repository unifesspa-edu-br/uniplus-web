import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  TITULO_DA_RECUSA_COM_CAUSAS,
  duasCausasDoCampo,
  mensagensDoControle,
  recusaComCausas,
} from '../../shared/formulario/recusas.testing';
import { Pagina, decreto, montarPagina, portaria, problema } from './base-legal-do-fada.testing';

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

  it('marca as recusas do campo e mostra o título da API no alerta', async () => {
    await recusarCom([...duasCausasDoCampo('descricao'), ...CAUSAS_SEM_LUGAR_NA_TELA]);

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual(MENSAGENS_DO_CAMPO);
    const alerta = p.elemento('ui-drawer ui-alert').textContent;
    expect(alerta).toContain('Falha');
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(alerta).not.toContain(causa.message);
  });

  it('as recusas da lista e de cada município aparecem juntas na busca de município, sem repetir', async () => {
    await recusarCom([...duasCausasDoCampo('municipios'), ...duasCausasDoCampo('municipios[1]')]);

    expect(p.elemento('#cfg-blbr-municipios-erro').textContent?.trim()).toBe(
      MENSAGENS_DO_CAMPO.join(' '),
    );
  });

  it('no 409 com causas, marca o campo e mostra o título no alerta', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(409, CONFLITO_COM_CAUSAS));
    await p.propagar();

    expect(mensagensDoControle(p.edicao.form.controls.descricao)).toEqual(MENSAGENS_DO_CAMPO);
    expect(p.edicao.erro()).toBe(TITULO_DA_RECUSA_COM_CAUSAS);
  });
});
