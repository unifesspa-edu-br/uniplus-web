import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { RevisaoPassoComponent } from './revisao.component';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  ROTA_PUBLICACAO,
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  responderLeituraDosAnexos,
  CenarioDaRevisao,
} from './revisao.testing';

interface Erro {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

const DOCUMENTO_DO_EDITAL: Erro = {
  field: 'documentoEditalId',
  code: 'uniplus.selecao.processo_seletivo.documento_nao_confirmado',
  message: 'Somente um documento confirmado pode ser referenciado na publicação.',
};
const TIPO_DO_ATO: Erro = {
  field: 'ato.tipoAtoCodigo',
  code: 'uniplus.selecao.processo_seletivo.tipo_de_ato_sem_versao_vigente',
  message: 'O tipo de ato escolhido não tem versão vigente.',
};

const ANEXOS_EM_EXCESSO: Erro = {
  field: 'anexos',
  code: 'uniplus.selecao.anexo_do_edital.quantidade_excedida',
  message: 'O edital admite menos anexos.',
};
const ANEXO_SEM_ARQUIVO: Erro = {
  field: 'anexos[1].documentoId',
  code: 'uniplus.selecao.anexo_do_edital.nao_confirmado',
  message: 'O arquivo do anexo não foi confirmado.',
};
const ANEXO_SEM_NOME: Erro = {
  field: 'anexos[2].nome',
  code: 'uniplus.selecao.anexo_do_edital.nome_invalido',
  message: 'O nome do anexo não serve.',
};
const ANEXO_REPETIDO: Erro = {
  field: 'anexos',
  code: 'uniplus.selecao.anexo_do_edital.repetido',
  message: 'Há anexos repetidos.',
};
const PERIODO_NO_PEDIDO: Erro = {
  field: 'periodoInscricaoFim',
  code: 'uniplus.selecao.dados_edital.periodo_inscricao_invalido',
  message: 'O fim do período antecede o início.',
};
const PERIODO_DA_FASE: Erro = {
  field: '',
  code: 'uniplus.selecao.processo_seletivo.fase_que_coleta_inscricao_sem_janela',
  message: 'A fase de inscrição não tem período.',
};

describe('RevisaoPassoComponent: recusas do documento do edital e do tipo do ato', () => {
  let cenario: CenarioDaRevisao;
  let fixture: ComponentFixture<RevisaoPassoComponent>;
  let componente: RevisaoPassoComponent;
  let controller: HttpTestingController;
  let recusasDoServidor: RecusasDaPublicacao;

  usarRevisao((montado) => {
    cenario = montado;
    ({ fixture, componente, controller } = montado);
    recusasDoServidor = TestBed.inject(RecusasDaPublicacao);
  });

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const noCampo = (idDoCampo: string) => {
    const campo = tela().querySelector(`#${idDoCampo}`);
    const recusa = tela().querySelector(`#${idDoCampo}-erro`);
    return { campo, recusa };
  };

  const bloco = (): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector('sel-recusas-da-publicacao');
  const textoDoBloco = (): string => bloco()?.textContent?.replace(/\s+/g, ' ') ?? '';
  const textosDosItens = (): (string | undefined)[] =>
    Array.from(bloco()?.querySelectorAll('li') ?? []).map((item) =>
      item.textContent?.replace(/\s+/g, ' '),
    );

  const linha = (lugar: string, erro: Erro) => `${lugar}: ${erro.message} (código ${erro.code})`;

  /** A API devolve o código da primeira causa como código da resposta. */
  async function publicarERecusar(erros: readonly Erro[]) {
    prepararCamposLocais(cenario);
    await criarProcesso(cenario);
    await flushProntidaoVerde(cenario);
    const gravacao = componente.persistir();
    await responderLeituraDosAnexos(cenario);
    controller.expectOne(ROTA_PUBLICACAO).flush(
      {
        type: 'about:blank',
        title: 'A publicação do edital foi recusada',
        status: 422,
        code: erros[0].code,
        traceId: 't1',
        errors: erros,
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    const resultado = await gravacao;
    await responderLeituraDosAnexos(cenario);
    await flushProntidaoVerde(cenario);
    fixture.detectChanges();
    return resultado;
  }

  it('leva à caixa do passo uma linha por causa, com o nome do campo, na ordem da resposta', async () => {
    const resultado = await publicarERecusar([
      TIPO_DO_ATO,
      DOCUMENTO_DO_EDITAL,
      ANEXOS_EM_EXCESSO,
      ANEXO_SEM_ARQUIVO,
      ANEXO_SEM_NOME,
      PERIODO_NO_PEDIDO,
      PERIODO_DA_FASE,
    ]);

    expect(resultado.messages).toEqual([
      linha('Tipo de ato', TIPO_DO_ATO),
      linha('Documento do edital', DOCUMENTO_DO_EDITAL),
      linha('Anexos do edital', ANEXOS_EM_EXCESSO),
      linha('Anexo 2 — Arquivo', ANEXO_SEM_ARQUIVO),
      linha('Anexo 3 — Nome de exibição', ANEXO_SEM_NOME),
      linha('Fim do período de inscrição', PERIODO_NO_PEDIDO),
      `${PERIODO_DA_FASE.message} (código ${PERIODO_DA_FASE.code})`,
    ]);
  });

  it('mostra as duas recusas, cada uma com a mensagem e o código, na ordem da resposta', async () => {
    await publicarERecusar([DOCUMENTO_DO_EDITAL, TIPO_DO_ATO]);

    const itens = textosDosItens();
    expect(itens).toHaveLength(2);
    expect(itens[0]).toContain(DOCUMENTO_DO_EDITAL.message);
    expect(itens[0]).toContain(DOCUMENTO_DO_EDITAL.code);
    expect(itens[1]).toContain(TIPO_DO_ATO.message);
    expect(itens[1]).toContain(TIPO_DO_ATO.code);
  });

  it('mostra a recusa do tipo do ato mesmo quando o código da resposta é o do documento', async () => {
    await publicarERecusar([DOCUMENTO_DO_EDITAL, TIPO_DO_ATO]);

    expect(recusasDoServidor.resposta()?.codigo).toBe(DOCUMENTO_DO_EDITAL.code);
    expect(textoDoBloco()).toContain(TIPO_DO_ATO.message);
  });

  it('mostra só a recusa do documento quando a lista traz um item', async () => {
    await publicarERecusar([DOCUMENTO_DO_EDITAL]);

    expect(textosDosItens()).toHaveLength(1);
    expect(textoDoBloco()).toContain(DOCUMENTO_DO_EDITAL.message);
    expect(textoDoBloco()).not.toContain(TIPO_DO_ATO.message);
  });

  it('mostra só a recusa do tipo do ato quando a lista traz um item', async () => {
    await publicarERecusar([TIPO_DO_ATO]);

    expect(recusasDoServidor.resposta()?.codigo).toBe(TIPO_DO_ATO.code);
    expect(textosDosItens()).toHaveLength(1);
    expect(textoDoBloco()).toContain(TIPO_DO_ATO.message);
    expect(textoDoBloco()).not.toContain(DOCUMENTO_DO_EDITAL.message);
  });

  it('diz onde corrigir cada recusa, sem afirmar que não há campo nesta tela', async () => {
    await publicarERecusar([DOCUMENTO_DO_EDITAL, TIPO_DO_ATO]);

    expect(textoDoBloco()).not.toContain('Sem campo nesta tela.');
    expect(textosDosItens()[0]).toContain('passo Identificação');
    expect(textosDosItens()[1]).toContain('Tipo de ato');
  });

  it('soma as recusas de anexos e de período, cada uma no controle certo, sem depender da ordem', async () => {
    const erros = [ANEXOS_EM_EXCESSO, ANEXO_SEM_ARQUIVO, ANEXO_SEM_NOME, ANEXO_REPETIDO];
    await publicarERecusar([...erros, PERIODO_NO_PEDIDO, PERIODO_DA_FASE].reverse());

    const itens = textosDosItens();
    expect(itens).toHaveLength(6);
    const de = (erro: Erro) => itens.find((item) => item?.includes(erro.message));
    expect(de(ANEXO_SEM_ARQUIVO)).toContain('o arquivo do anexo 2');
    expect(de(ANEXO_SEM_NOME)).toContain('o nome de exibição do anexo 3');
    expect(de(ANEXOS_EM_EXCESSO)).toContain('lista de anexos do edital');
    expect(de(ANEXO_REPETIDO)).toContain('lista de anexos do edital');
    expect(de(PERIODO_NO_PEDIDO)).toContain('fim do período de inscrição');
    expect(de(PERIODO_DA_FASE)).not.toContain('Sem campo nesta tela.');
  });

  const anexoConfirmado = (id: string, nome: string) => ({
    id,
    nomeArquivo: `${id}.pdf`,
    nome,
    progress: 100,
    fase: 'confirmado' as const,
    documentoAPublicarId: `d-${id}`,
  });

  it('põe a recusa do tipo do ato e as do período cada uma no seu campo, ligada por aria', async () => {
    await publicarERecusar([
      TIPO_DO_ATO,
      PERIODO_NO_PEDIDO,
      { ...PERIODO_NO_PEDIDO, field: 'periodoInscricaoInicio', message: 'O início não serve.' },
      PERIODO_DA_FASE,
    ]);

    const esperado = [
      ['rev-tipo-ato', TIPO_DO_ATO.message],
      ['rev-periodo-fim', PERIODO_NO_PEDIDO.message],
      ['rev-periodo-inicio', 'O início não serve.'],
    ];
    for (const [id, mensagem] of esperado) {
      const { campo, recusa } = noCampo(id);
      expect(recusa?.textContent).toContain(mensagem);
      expect(recusa?.getAttribute('role')).toBe('alert');
      expect(campo?.getAttribute('aria-invalid')).toBe('true');
      expect(campo?.getAttribute('aria-describedby')).toContain(recusa?.id);
    }
    expect(textosDosItens()).toHaveLength(4);
  });

  it('põe a recusa do nome do anexo sob o nome certo, ligada por aria, e só nele', async () => {
    prepararCamposLocais(cenario);
    cenario.anexosDoServidor = ['a1', 'a2'].map((id, ordem) => ({
      documentoId: `d-${id}`,
      nome: ordem ? 'Dois' : 'Um',
      nomeArquivo: `${id}.pdf`,
      ordem: ordem + 1,
      formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
      situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
    }));
    TestBed.inject(ProcessoSeletivoStore).patchObjectSection('publicacao', {
      anexos: [anexoConfirmado('a1', 'Um'), anexoConfirmado('a2', 'Dois')],
    });
    await publicarERecusar([{ ...ANEXO_SEM_NOME, field: 'anexos[1].nome' }]);

    const recusa = tela().querySelector('#anexo-nome-recusa-a2');
    const doNome = tela().querySelector('#anexo-nome-a2');
    expect(recusa?.textContent).toContain(ANEXO_SEM_NOME.message);
    expect(recusa?.getAttribute('role')).toBe('alert');
    expect(doNome?.getAttribute('aria-invalid')).toBe('true');
    expect(doNome?.getAttribute('aria-describedby')).toContain('anexo-nome-recusa-a2');
    expect(tela().querySelector('#anexo-nome-recusa-a1')).toBeNull();
    expect(tela().querySelector('#anexo-nome-a1')?.getAttribute('aria-invalid')).toBeNull();
    expect(textosDosItens()).toHaveLength(1);
  });
});
