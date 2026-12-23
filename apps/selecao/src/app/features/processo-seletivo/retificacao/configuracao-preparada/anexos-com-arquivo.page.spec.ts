import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PROCESSO_ID, documentoDaVersao, rotaDoProcesso } from '../retificacao.testing';
import { abrirPaginaParaOArquivo, type PaginaComArquivo } from './pagina-com-arquivo.testing';

const publicado = {
  ...documentoDaVersao('Processo Exemplo', 3),
  identificacao: { nome: 'Processo Exemplo', identificadorLegivel: 'processo-exemplo' },
} as unknown as DocumentoDaConfiguracao;
const arquivo = {
  formato: publicado.formato,
  versaoFormato: publicado.versaoFormato,
  identificacao: publicado.identificacao,
  cronograma: { fases: [{ chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO' }] },
  etapas: [{ chave: 'documental', nome: 'Análise documental' }],
} as unknown as DocumentoDaConfiguracao;
const outroArquivo = {
  ...arquivo,
  etapas: [{ chave: 'entrevista', nome: 'Entrevista' }],
} as unknown as DocumentoDaConfiguracao;
const FASES = [{ codigo: 'INSCRICAO', nome: 'Inscrição', coletaInscricao: true }];
const PUBLICADOS = ['Quadro de vagas', 'Cronograma'].map((nome, posicao) => ({
  documentoAPublicarId: `publicado-${posicao}`,
  nomeDeExibicao: nome,
  nomeArquivo: `anexo-${posicao}.pdf`,
}));
const NOVO = {
  id: 'novo',
  nome: 'Formulário de recurso',
  nomeArquivo: 'recurso.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'novo',
};
const CONFERIDA = { partesAlteradas: [{ nome: 'Etapas', ponteiro: '/etapas' }], errors: [] };

describe('Anexos da retificação ao carregar o arquivo completo', () => {
  let pagina: PaginaComArquivo;
  const escolha = (valor: 'manter' | 'alterar') =>
    pagina.tela.querySelector<HTMLInputElement>(
      `input[name="retificacao-anexos"][value="${valor}"]`,
    );
  const nomesDosMantidos = () =>
    [...pagina.tela.querySelectorAll<HTMLInputElement>('[aria-label="Anexos mantidos"] input')].map(
      ({ value }) => value,
    );

  beforeEach(async () => {
    pagina = await abrirPaginaParaOArquivo(publicado, { fases: FASES });
    const atos = [{ id: 'ato', anexos: PUBLICADOS }];
    vi.spyOn(TestBed.inject(DocumentosEAtosDoProcessoApi), 'listarAtosDoProcesso').mockReturnValue(
      of(apiOk(atos, 200, new HttpHeaders())) as never,
    );
    await pagina.publicacao.arquivos.relerAnexosDaVersaoVigente(PROCESSO_ID);
    await pagina.preencherAtoEEdital();
  });

  async function alterarOsAnexos(): Promise<void> {
    escolha('alterar')?.click();
    await pagina.atualizar();
    await pagina.clicar('Retirar anexo-0.pdf');
    const nome = pagina.tela.querySelector<HTMLInputElement>(
      '[aria-label="Anexos mantidos"] input',
    );
    if (!nome) throw new Error('O anexo mantido não está na tela');
    nome.value = 'Cronograma atualizado';
    nome.dispatchEvent(new Event('input'));
    pagina.publicacao.arquivos.novos.arquivos.set([NOVO]);
    await pagina.atualizar();
  }

  async function corpoEnviado() {
    await pagina.clicar('Enviar retificação');
    await pagina.responderConferencia(CONFERIDA);
    pagina.tela
      .querySelector<HTMLButtonElement>(
        'sel-confirmacao-da-retificacao [data-testid="confirm-dialog-confirm"]',
      )
      ?.click();
    await pagina.atualizar();
    return pagina.http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).request.body;
  }

  it('mantém a escolha «alterar», a retirada, o nome novo e o anexo incluído até o envio', async () => {
    await alterarOsAnexos();
    for (const carregado of [arquivo, outroArquivo]) {
      await pagina.carregar(carregado);
      await pagina.responderConferencia(CONFERIDA);
      expect(pagina.publicacao.edicao.documento()?.etapas).toEqual(carregado.etapas);
      expect(escolha('alterar')?.checked).toBe(true);
      expect(nomesDosMantidos()).toEqual(['Cronograma atualizado']);
      expect(pagina.tela.querySelector('sel-anexos-da-publicacao')?.textContent).toContain(
        'recurso.pdf',
      );
    }

    const corpo = await corpoEnviado();
    expect(corpo.configuracao).toEqual(outroArquivo);
    expect(corpo.anexos).toEqual([
      { documentoId: 'publicado-1', nome: 'Cronograma atualizado' },
      { documentoId: 'novo', nome: 'Formulário de recurso' },
    ]);
  });

  it('envia a lista vazia quando a pessoa retirou todos antes de carregar', async () => {
    escolha('alterar')?.click();
    await pagina.atualizar();
    await pagina.clicar('Retirar anexo-0.pdf');
    await pagina.clicar('Retirar anexo-1.pdf');
    await pagina.carregar(arquivo);
    await pagina.responderConferencia(CONFERIDA);
    expect(pagina.tela.textContent).toContain('A versão nova ficará sem anexos.');
    expect((await corpoEnviado()).anexos).toEqual([]);
  });

  it('não envia anexos quando a escolha é manter os da versão vigente', async () => {
    await pagina.carregar(arquivo);
    await pagina.responderConferencia(CONFERIDA);
    expect(escolha('manter')?.checked).toBe(true);
    expect(await corpoEnviado()).not.toHaveProperty('anexos');
  });
});
