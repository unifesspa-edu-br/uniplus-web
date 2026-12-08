import { FormatoDoTipoDeDocumentoCodigo as Formato } from '@uniplus/shared-data/configuracao';
import { textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CATEGORIAS,
  CATEGORIAS_URL,
  ESCRITA,
  Pagina,
  PROTECAO_PREENCHIDA,
  antigoComProtecaoSensivel as antigo,
  criado,
  diploma,
  montarPagina,
  orfao,
  rg,
  sucesso,
} from './tipos-documento.testing';

const dadosDaEdicao = { id: rg.id, codigo: 'RG', nome: 'Registro Geral revisado' };

const limitesDosCampos = [
  ['codigo', 51, 'Informe no máximo 50 caracteres.'],
  ['nome', 201, 'Informe no máximo 200 caracteres.'],
  ['descricao', 1001, 'Informe no máximo 1000 caracteres.'],
  ['finalidadeTratamento', 501, 'Informe no máximo 500 caracteres.'],
] as const;

function verificarRecusaDoCatalogo(campo: HTMLElement, dica: HTMLElement): void {
  expect(campo.querySelector('[role="alert"]')?.textContent).toContain('Falha');
  expect(dica.textContent).not.toContain('não está mais');
}

describe('TiposDocumentoPage — formulário', () => {
  let p: Pagina;
  afterEach(() => p.encerrar());
  const mensagem = (nome: string): string | undefined =>
    p.campo(nome).closest('.field')?.querySelector('.field__error')?.textContent?.trim();
  const submeter = async (): Promise<void> => {
    p.formulario().dispatchEvent(new Event('submit', { cancelable: true }));
    await p.propagar();
    await p.propagar();
  };
  const formato = (rotulo: string): HTMLInputElement => {
    const label = [...p.fixture.nativeElement.querySelectorAll('label.checkbox')].find(
      (l: HTMLElement) => l.textContent?.trim() === rotulo,
    );
    expect(label, rotulo).toBeTruthy();
    return (label as HTMLElement).querySelector('input') as HTMLInputElement;
  };
  const opcoesDaCategoria = (): HTMLOptionElement[] => [
    ...p.fixture.nativeElement.querySelectorAll('select[formcontrolname="categoria"] option'),
  ];
  it('identifica como obrigatórios, para tecnologias assistivas, todos os controles obrigatórios', async () => {
    p = await montarPagina([]);
    await p.abrirCadastro();
    for (const nome of [
      'codigo',
      'categoria',
      'nome',
      'classificacaoProtecao',
      'hipoteseLegal',
      'finalidadeTratamento',
    ]) {
      expect(p.campo(nome).getAttribute('aria-required'), nome).toBe('true');
    }
    expect(p.campo('descricao').hasAttribute('aria-required')).toBe(false);
  });
  it('bloqueia salvar com os obrigatórios vazios, marca os campos e leva o foco ao primeiro', async () => {
    p = await montarPagina([]);
    await p.acionarNovo();
    p.salvar().focus();
    p.salvar().click();
    await submeter();
    p.http.expectNone(ESCRITA);
    for (const nome of ['codigo', 'categoria', 'nome']) {
      expect(p.campo(nome).getAttribute('aria-invalid'), nome).toBe('true');
    }
    expect(mensagem('nome')).toBe('Campo obrigatório.');
    expect(document.activeElement).toBe(p.campo('codigo'));
  });
  describe('código', () => {
    it('é sugerido a partir do nome ao criar, em caixa alta sem acento', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      p.preencher('nome', 'Laudo médico');
      expect(p.campo('codigo').value).toBe('LAUDO_MEDICO');
    });
    it('a edição manual do código não é sobrescrita pela sugestão', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      p.preencher('nome', 'Laudo médico');
      p.preencher('codigo', 'LAUDO_MEDICO_PCD');
      p.preencher('nome', 'Laudo médico para PcD');
      expect(p.campo('codigo').value).toBe('LAUDO_MEDICO_PCD');
    });
    it('na edição, digitar o nome não altera o código já gravado', async () => {
      p = await montarPagina([rg]);
      await p.abrirEdicao(rg);
      p.preencher('nome', 'Registro Geral revisado');
      expect(p.campo('codigo').value).toBe('RG');
      expect(p.campo('codigo').readOnly).toBe(false);
    });
    it('forma o número inicial do nome por extenso', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      p.preencher('nome', '21 de abril');
      expect(p.campo('codigo').value).toBe('VINTE_E_UM_DE_ABRIL');
    });
    it('fora do formato fechado é recusado no cliente, com a regra à vista e associada ao campo', async () => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      p.preencher('codigo', '01');
      await p.enviarSemRequisicao();
      expect(mensagem('codigo')).toBe(textoDoFormatoDoCodigo(50));
      expect(p.campo('codigo').getAttribute('aria-invalid')).toBe('true');
      expect(p.campo('codigo').getAttribute('aria-describedby')).toBe(
        'cfg-tdoc-codigo-dica cfg-tdoc-codigo-erro',
      );
      expect(document.activeElement).toBe(p.campo('codigo'));
    });
  });
  it('cria o documento sem o campo de tipo equivalente', async () => {
    p = await montarPagina([]);
    await p.abrirCadastro();
    expect(p.elemento('ui-drawer').querySelector('[formControlName="tipoEquivalente"]')).toBeNull();
    const post = await p.enviar();
    expect(post.request.body).not.toHaveProperty('tipoEquivalente');
    post.flush(...criado());
    await p.recarregarCom([rg]);
  });
  describe('tamanho máximo', () => {
    it.each(['0', '-5'])(
      '%s é recusado no cliente com a regra do tamanho mínimo',
      async (valor) => {
        p = await montarPagina([]);
        await p.abrirCadastro();
        p.preencher('tamanhoMaximoMb', valor);
        await p.enviarSemRequisicao();
        expect(mensagem('tamanhoMaximoMb')).toBe('Informe um tamanho de pelo menos 1 byte.');
        expect(document.activeElement).toBe(p.campo('tamanhoMaximoMb'));
      },
    );
    it('envia uma fração de MB como bytes', async () => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      p.preencher('tamanhoMaximoMb', '0.5');
      const post = await p.enviar();
      expect(post.request.body.tamanhoMaximoBytes).toBe(512 * 1024);
      post.flush(...criado());
      await p.recarregarCom([rg]);
    });
  });
  it.each(limitesDosCampos)(
    'o limite de %s (%i caracteres) é recusado no cliente',
    async (campo, tamanho, texto) => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      p.preencher(campo, 'A'.repeat(tamanho));
      await p.enviarSemRequisicao();
      expect(mensagem(campo)).toBe(texto);
    },
  );
  it('o nome com menos de dois caracteres pede ao menos dois', async () => {
    p = await montarPagina([]);
    await p.abrirCadastro();
    p.preencher('nome', 'x');
    await p.enviarSemRequisicao();
    expect(mensagem('nome')).toBe('Informe ao menos 2 caracteres.');
  });
  describe('formatos aceitos', () => {
    it('serializa as caixas marcadas em códigos', async () => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      for (const rotulo of ['Imagem JPEG', 'Imagem PNG']) formato(rotulo).click();
      const post = await p.enviar();
      expect(post.request.body.formatosAceitos).toEqual(['PDF', 'JPEG', 'PNG']);
      expect(post.request.body).toMatchObject(PROTECAO_PREENCHIDA);
      post.flush(...criado());
      await p.recarregarCom([rg]);
    });
    it('exige ao menos um formato e associa o erro às caixas', async () => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      formato('Documento PDF').click();
      await p.enviarSemRequisicao();
      expect(formato('Documento PDF').getAttribute('aria-describedby')).toBe(
        'cfg-tdoc-formatos-erro',
      );
      expect(p.elemento('#cfg-tdoc-formatos-erro').textContent).toContain('Campo obrigatório');
      expect(document.activeElement).toBe(formato('Documento PDF'));
    });
    it('somente substitui um formato desconhecido depois de confirmação explícita', async () => {
      const legado = { ...rg, formatosAceitos: [Formato.PDF, 'TIFF' as Formato] };
      p = await montarPagina([legado]);
      await p.abrirEdicao(legado);
      p.preencher('nome', 'Registro Geral revisado');
      await p.enviarSemRequisicao();
      const confirmar = p.campo('confirmarSubstituicaoDosFormatos');
      expect(confirmar.closest('label')?.textContent).toContain('TIFF');
      expect(confirmar.getAttribute('aria-invalid')).toBe('true');
      confirmar.click();
      const put = await p.enviar(`${ESCRITA}/${legado.id}`);
      expect(put.request.body.formatosAceitos).toEqual(['PDF']);
      put.flush(...sucesso());
      await p.recarregarCom([rg]);
    });
    it('preserva e permite desmarcar um formato de documento gravado', async () => {
      const legado = { ...rg, formatosAceitos: [Formato.PDF, Formato.DOCX] };
      p = await montarPagina([legado]);
      await p.abrirEdicao(legado);
      expect(formato('Documento Word').checked).toBe(true);
      formato('Documento Word').click();
      const put = await p.enviar(`${ESCRITA}/${legado.id}`);
      expect(put.request.body.formatosAceitos).toEqual(['PDF']);
      put.flush(...sucesso());
      await p.recarregarCom([rg]);
    });
    it('ao abrir a edição, marca as caixas da string guardada', async () => {
      p = await montarPagina([rg]);
      await p.abrirEdicao(rg);
      const marcadas = ['Documento PDF', 'Imagem JPEG', 'Imagem PNG', 'Documento Word'].map(
        (rotulo) => formato(rotulo).checked,
      );
      expect(marcadas).toEqual([true, true, false, false]);
    });
  });
  it('o nome só com espaços não é enviado: o campo fica marcado como obrigatório', async () => {
    p = await montarPagina([]);
    await p.abrirCadastro();
    p.preencher('nome', '   ');
    p.preencher('codigo', 'DECL3');
    await p.enviarSemRequisicao();
    expect(p.campo('nome').getAttribute('aria-invalid')).toBe('true');
    expect(mensagem('nome')).toBe('Campo obrigatório.');
  });
  describe('categoria', () => {
    it('oferece as categorias do cadastro com o nome do cadastro', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      expect(opcoesDaCategoria()).toHaveLength(CATEGORIAS.length + 1);
      expect(
        opcoesDaCategoria()
          .find((o) => o.value === 'TITULACAO_EXPERIENCIA')
          ?.textContent?.trim(),
      ).toBe('Titulação e experiência');
    });
    it('cadastro numa categoria nova envia o código e conclui', async () => {
      p = await montarPagina([]);
      await p.abrirCadastro();
      p.preencher('categoria', 'DOCUMENTO_PROCESSUAL');
      const post = await p.enviar();
      expect(post.request.body.categoria).toBe('DOCUMENTO_PROCESSUAL');
      post.flush(...criado());
      await p.recarregarCom([{ ...diploma, categoria: 'DOCUMENTO_PROCESSUAL' }]);
      expect(p.fixture.nativeElement.textContent).toContain('Documento processual');
      expect(p.edicao.aberto()).toBe(false);
    });
    it('categoria criada no cadastro ganha opção e chip sem alteração de código', async () => {
      const militar = {
        ...CATEGORIAS[0],
        id: 'ca7e0000-0000-7000-8000-000000000011',
        codigo: 'DOCUMENTO_MILITAR',
        nome: 'Documento militar',
        ordem: 11,
      };
      p = await montarPagina([orfao], { categorias: [...CATEGORIAS, militar] });
      await p.acionarNovo();
      expect(opcoesDaCategoria().map((o) => o.value)).toContain('DOCUMENTO_MILITAR');
      expect(p.store.categoriaChips().map((c) => c.label)).toContain('Documento militar');
      expect(p.store.categoriaChips().map((c) => c.label)).not.toContain('Fora do cadastro');
    });
    it('editar um tipo de categoria removida preserva o código no select e explica', async () => {
      p = await montarPagina([orfao]);
      await p.abrirEdicao(orfao);
      const select = p.campo('categoria') as unknown as HTMLSelectElement;
      expect(select.value).toBe('DOCUMENTO_MILITAR');
      expect(opcoesDaCategoria().find((o) => o.value === 'DOCUMENTO_MILITAR')?.textContent).toBe(
        'DOCUMENTO_MILITAR',
      );
      expect(p.elemento('#cfg-td-categoria-dica').textContent).toContain(
        'não está mais no cadastro',
      );
    });
    it('enquanto o catálogo não chega, a opção do código atual não inventa rótulo', async () => {
      p = await montarPagina([diploma], { categorias: 'pendente' });
      await p.abrirEdicao(diploma);
      const opcao = opcoesDaCategoria().find((o) => o.value === 'TITULACAO_EXPERIENCIA');
      expect(opcao?.textContent).toBe('Carregando…');
      expect(p.campo('categoria').getAttribute('aria-busy')).toBe('true');
      expect(p.elemento('#cfg-td-categoria-dica').textContent).toContain(
        'Carregando as categorias',
      );
      p.atenderCategorias();
    });
    it('a recusa do catálogo aparece no campo Categoria e a nova tentativa leva o foco ao campo', async () => {
      p = await montarPagina([], { categorias: 'falha' });
      await p.acionarNovo();
      const campo = p.campo('categoria').closest('.field') as HTMLElement;
      verificarRecusaDoCatalogo(campo, p.elemento('#cfg-td-categoria-dica'));
      const tentar = campo.querySelector<HTMLButtonElement>('button.link-button') as HTMLElement;
      tentar.focus();
      tentar.click();
      await p.propagar();
      p.atenderCategorias();
      await p.propagar();
      await p.propagar();
      expect(campo.querySelector('[role="alert"]')).toBeNull();
      expect(document.activeElement).toBe(p.campo('categoria'));
    });
    it('durante o salvamento o botão do aviso fica indisponível e não pede o catálogo', async () => {
      p = await montarPagina([], { categorias: 'falha' });
      await p.abrirCadastro();
      p.edicao.form.controls.categoria.setValue('RENDA');
      const post = await p.enviar();
      const tentar = p.elemento<HTMLButtonElement>('ui-drawer button.link-button');
      expect(tentar.getAttribute('aria-disabled')).toBe('true');
      tentar.click();
      await p.propagar();
      p.http.expectNone((r) => r.url === CATEGORIAS_URL);
      post.flush(...criado());
      await p.recarregarCom([rg]);
    });
    it('associa a dica e a mensagem de erro ao campo para leitor de tela', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      expect(p.campo('categoria').getAttribute('aria-describedby')).toBe('cfg-td-categoria-dica');
      await p.enviarSemRequisicao();
      expect(p.campo('categoria').getAttribute('aria-invalid')).toBe('true');
      expect(p.campo('categoria').getAttribute('aria-describedby')).toBe(
        'cfg-td-categoria-dica cfg-td-categoria-erro',
      );
      expect(p.elemento('#cfg-td-categoria-erro').textContent?.trim()).toBe('Campo obrigatório.');
    });
  });
  describe('proteção de dados', () => {
    it('esvazia a hipótese legal que não cabe na nova classificação', async () => {
      p = await montarPagina([]);
      await p.acionarNovo();
      p.preencher('classificacaoProtecao', 'PESSOAL');
      await p.propagar();
      p.preencher('hipoteseLegal', 'INTERESSE_LEGITIMO');
      expect(p.edicao.form.controls.hipoteseLegal.value).toBe('INTERESSE_LEGITIMO');
      p.preencher('classificacaoProtecao', 'SENSIVEL');
      await p.propagar();
      expect(p.edicao.form.controls.hipoteseLegal.value).toBe('');
    });
    it('ao abrir a edição mantém a hipótese do servidor; só esvazia a que a pessoa tornou incompatível', async () => {
      p = await montarPagina([antigo]);
      await p.abrirEdicao(antigo);
      await p.propagar();
      expect(p.edicao.form.controls.hipoteseLegal.value).toBe('INTERESSE_LEGITIMO');
      p.preencher('classificacaoProtecao', 'PESSOAL');
      await p.propagar();
      p.preencher('hipoteseLegal', 'PREVENCAO_A_FRAUDE');
      await p.propagar();
      expect(p.edicao.form.controls.hipoteseLegal.value).toBe('');
    });
    it('avisa que o tipo aprovado volta a pendente ao mudar a classificação, e não ao mudar o nome', async () => {
      p = await montarPagina([rg]);
      await p.abrirEdicao(rg);
      p.preencher('nome', 'Registro Geral revisado');
      await p.propagar();
      expect(p.edicao.avisaNovaAprovacao()).toBe(false);
      p.preencher('classificacaoProtecao', 'SENSIVEL');
      await p.propagar();
      expect(p.edicao.avisaNovaAprovacao()).toBe(true);
      expect(p.elemento('cfg-aviso-de-nova-aprovacao').textContent).toContain(
        'O item volta a pendente',
      );
    });
  });
  it('o sucesso do criar fecha o drawer, envia a chave, anuncia e recarrega a lista', async () => {
    p = await montarPagina([]);
    await p.abrirCadastro();
    const post = await p.enviar();
    expect(post.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toMatchObject({ nome: 'Declaração de renda', categoria: 'RENDA' });
    post.flush(...criado());
    await p.recarregarCom([rg]);
    expect(p.edicao.aberto()).toBe(false);
    expect(p.sucessos).toHaveBeenCalledWith('Tipo de documento criado');
    expect(p.statusDaPagina()).toBe('Tipo de documento criado.');
  });
  it('a edição envia o código reeditável junto do id e anuncia o desfecho', async () => {
    p = await montarPagina([rg]);
    await p.abrirEdicao(rg);
    p.preencher('nome', 'Registro Geral revisado');
    const put = await p.enviar(`${ESCRITA}/${rg.id}`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(put.request.body).toMatchObject(dadosDaEdicao);
    put.flush(...sucesso());
    await p.recarregarCom([rg]);
    expect(p.sucessos).toHaveBeenCalledWith('Tipo de documento atualizado');
    expect(p.statusDaPagina()).toBe('Tipo de documento atualizado.');
  });
});
