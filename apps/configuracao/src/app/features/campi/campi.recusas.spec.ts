import {
  MENSAGENS_DO_CAMPO,
  TEXTO_DAS_CAUSAS_SEM_LUGAR,
  TITULO_DA_RECUSA_COM_CAUSAS,
  mensagensDoControle,
  recusaComCausas,
} from '../../shared/formulario/recusas.testing';
import {
  LISTA_URL,
  ESCRITA_URL,
  campusSeed,
  PaginaDeCampi,
  recusaDeValidacao,
  recusaDaSigla,
  recusaDaCidadeDoEndereco,
} from './campi.testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** Escritas de campi atravessando os componentes da página: cliques e digitação, como o operador. */
const CONFLITO_COM_CAUSAS = recusaComCausas('Nome');

describe('CampiPage — escritas pela interface', () => {
  let pagina: PaginaDeCampi;

  beforeEach(async () => {
    pagina = await PaginaDeCampi.montar();
  });

  afterEach(() => pagina.controller.verify());

  it('recusa do servidor é mostrada no campo recusado', async () => {
    await pagina.preencherNovoCampus();
    pagina.enviarFormulario();
    pagina.recusar(recusaDaSigla);
    await pagina.propagar();

    const campo = pagina.elemento('input[formcontrolname="sigla"]').closest('label') as HTMLElement;
    expect(campo.querySelector('.field__error')?.textContent?.trim()).toBe('Sigla já cadastrada.');
    expect(pagina.elemento('input[formcontrolname="sigla"]').getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('reenviar sem editar o campo recusado volta a enviar o formulário à API', async () => {
    await pagina.preencherNovoCampus();
    pagina.enviarFormulario();
    pagina.recusar(recusaDaSigla);
    await pagina.propagar();

    pagina.enviarFormulario();
    await pagina.propagar();

    pagina.recusar(recusaDaSigla);
  });

  it('recusa do servidor sobre o endereço é mostrada no bloco do endereço', async () => {
    await pagina.preencherNovoCampus();
    pagina.enviarFormulario();
    pagina.recusar(recusaDaCidadeDoEndereco);
    await pagina.propagar();

    const erro = pagina.elemento('ui-endereco-geo .field__error');
    expect(erro.textContent?.trim()).toBe(
      'Cidade: A cidade do endereço diverge da cidade do campus.',
    );
  });

  it('soma no bloco do endereço todas as recusas de endereco.<campo> e mostra a do formulário no campo', async () => {
    await pagina.preencherNovoCampus();
    pagina.enviarFormulario();
    pagina.recusar({
      type: 'about:blank',
      title: 'Dados inválidos',
      status: 422,
      code: 'uniplus.validacao',
      traceId: 'test-trace',
      errors: [
        { field: 'endereco.cep', code: 'c1', message: 'CEP inválido.' },
        { field: 'endereco.logradouro', code: 'c2', message: 'Logradouro longo demais.' },
        {
          field: 'Sigla',
          code: 'uniplus.configuracao.campus.sigla_ja_existe',
          message: 'Sigla já cadastrada.',
        },
      ],
    });
    await pagina.propagar();

    const bloco = pagina.elemento('ui-endereco-geo .field__error').textContent ?? '';
    expect(bloco).toContain('CEP: CEP inválido.');
    expect(bloco).toContain('Logradouro: Logradouro longo demais.');
    const sigla = pagina.elemento('input[formcontrolname="sigla"]').closest('label') as HTMLElement;
    expect(sigla.querySelector('.field__error')?.textContent?.trim()).toBe('Sigla já cadastrada.');
  });

  describe('campo desabilitado por regra de negócio', () => {
    it('continua desabilitado depois do sucesso, e os demais seguem habilitados no modelo', async () => {
      await pagina.preencherNovoCampus();
      pagina.edicao.form.controls.codigoEmec.disable();
      pagina.edicao.salvar();
      expect(pagina.edicao.form.controls.codigoEmec.disabled).toBe(true);
      expect(pagina.edicao.form.controls.sigla.enabled).toBe(true);

      pagina.controller.expectOne(ESCRITA_URL).flush('id', { status: 201, statusText: 'Created' });
      await pagina.propagar();

      expect(pagina.edicao.form.controls.codigoEmec.disabled).toBe(true);
      expect(pagina.edicao.form.controls.sigla.enabled).toBe(true);
      pagina.controller.expectOne((r) => r.url === LISTA_URL).flush([campusSeed]);
    });

    it('continua desabilitado depois da recusa do servidor', async () => {
      await pagina.preencherNovoCampus();
      pagina.edicao.form.controls.codigoEmec.disable();
      pagina.edicao.salvar();

      pagina.recusar(
        recusaDeValidacao(
          'Sigla',
          'uniplus.configuracao.campus.sigla_tamanho',
          'Sigla fora do tamanho permitido.',
        ),
      );
      await pagina.propagar();

      expect(pagina.edicao.form.controls.codigoEmec.disabled).toBe(true);
      expect(pagina.edicao.form.controls.sigla.errors?.['backend']).toBeDefined();
    });
  });

  it('no 409 com causas, cada causa vai ao seu lugar e o título não aparece', async () => {
    await pagina.preencherNovoCampus();
    pagina.enviarFormulario();
    pagina.recusar({ type: 'about:blank', status: 409, ...CONFLITO_COM_CAUSAS });
    await pagina.propagar();

    expect(mensagensDoControle(pagina.edicao.form.controls.nome)).toEqual(MENSAGENS_DO_CAMPO);
    expect(pagina.edicao.erro()).toBe(TEXTO_DAS_CAUSAS_SEM_LUGAR);
    expect(pagina.edicao.erro()).not.toContain(TITULO_DA_RECUSA_COM_CAUSAS);
  });
});
