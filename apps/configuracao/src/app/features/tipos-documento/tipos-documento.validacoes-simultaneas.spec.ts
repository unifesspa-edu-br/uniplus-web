import { textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { montarPagina, Pagina, problema } from './tipos-documento.testing';

const CAUSAS_DA_API = [
  ['formatosAceitos', 'formato_invalido', 'Formato não aceito.'],
  ['formatosAceitos', 'formatos_incompativeis', 'Formatos incompatíveis.'],
  ['tamanhoMaximoBytes', 'tamanho_invalido', 'Limite permitido: 2,5 MB.'],
  ['tamanhoMaximoBytes', 'tamanho_incompativel', 'Tamanho incompatível.'],
].map(([field, code, message]) => ({ field, code, message }));

describe('Cadastro de tipo de documento — validações', () => {
  let pagina: Pagina;
  afterEach(() => pagina.encerrar());

  it('descreve a obrigatoriedade dos formatos antes e depois de uma recusa', async () => {
    pagina = await montarPagina([]);
    await pagina.abrirCadastro();
    const grupo = pagina.elemento<HTMLFieldSetElement>('fieldset[formgroupname="formatosAceitos"]');
    const descricao = () =>
      (grupo.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .join(' ');
    expect(descricao()).toContain('Selecione ao menos um formato.');
    pagina.elemento<HTMLInputElement>('#cfg-tdoc-formato-PDF').click();
    await pagina.enviarSemRequisicao();
    expect(descricao()).toContain('Selecione ao menos um formato.');
    expect(descricao()).toContain('Campo obrigatório.');
  });

  it('mostra os erros simultâneos de código, formatos e tamanho', async () => {
    pagina = await montarPagina([]);
    await pagina.abrirCadastro();
    pagina.preencher('codigo', '01');
    pagina.elemento<HTMLInputElement>('#cfg-tdoc-formato-PDF').click();
    pagina.preencher('tamanhoMaximoMb', '0');
    await pagina.enviarSemRequisicao();
    const texto = pagina.formulario().textContent ?? '';
    expect(texto).toContain(textoDoFormatoDoCodigo(50));
    expect(texto).toContain('Campo obrigatório.');
    expect(texto).toContain('Informe um tamanho de pelo menos 1 byte.');
  });

  it('mostra todas as causas da API para formatos e tamanho com o valor recebido', async () => {
    pagina = await montarPagina([]);
    await pagina.abrirCadastro();
    (await pagina.enviar()).flush(
      ...problema(422, { code: 'uniplus.validacao', errors: CAUSAS_DA_API }),
    );
    await pagina.propagar();
    await pagina.propagar();
    const texto = pagina.formulario().textContent ?? '';
    for (const causa of CAUSAS_DA_API) expect(texto).toContain(causa.message);
  });
});
