import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { apiFailure } from '@uniplus/shared-core/http';
import { SituacaoInscricaoCodigo, TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comCampoColetado,
  comFormulario,
} from './inscricao-do-candidato.testing';
import {
  CPF_DA_CONTA,
  NOME_DA_CONTA,
  ok,
  COM_NOME_SOCIAL,
  inscricao,
  RESPONDIDA,
  botao,
  campoDe,
  CenarioDaInscricao,
} from './inscricao-do-candidato.page.testing';

describe('InscricaoDoCandidatoPage', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });

  afterEach(() => {
    cenario.encerrar();
  });

  it('o CPF da conta entra na resposta, aparece mascarado e não se edita', async () => {
    const tela = await cenario.abrir();

    const cpf = campoDe(tela, 'CPF');
    const host = tela.querySelector('[data-campo="CPF"]');
    expect(host?.hasAttribute('role')).toBe(false);
    expect(host?.hasAttribute('tabindex')).toBe(false);
    expect(cpf.readOnly).toBe(true);
    expect(cpf.value).toBe('***.598.363-**');

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['CPF']).toBe(CPF_DA_CONTA);
  });

  it('o nome da conta entra na resposta e não se edita', async () => {
    cenario.conta.update((c) => ({ ...c, nomeCivil: NOME_DA_CONTA }));
    const tela = await cenario.abrir();

    const nome = campoDe(tela, 'NOME');
    expect(nome.readOnly).toBe(true);
    expect(nome.value).toBe(NOME_DA_CONTA);

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME']).toBe(NOME_DA_CONTA);
  });

  /** O formulário de teste que também coleta o município de nascimento. */
  const COM_MUNICIPIO = comCampoColetado(
    FORMULARIO_DE_INSCRICAO_MOCK,
    campoColetado(
      'NATURALIDADE_MUNICIPIO',
      'Município de nascimento',
      TipoDeCampoCodigo.MUNICIPIO,
      { ordem: 8 },
    ),
  );
  const SALVADOR = { codigoIbge: '2927408', nome: 'Salvador', uf: 'BA' };
  const NAO_ENCONTRADO = apiFailure(
    { type: 'about:blank', title: 'Falha', status: 503, code: 'falha', traceId: '' },
    503,
    new HttpHeaders(),
  );

  it('reabre a inscrição enviada com o nome gravado do município e reenvia só o código', async () => {
    cenario.servico.formularios = [COM_MUNICIPIO];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Situação de teste' },
      respostas: {
        ...RESPONDIDA.respostas,
        NATURALIDADE_MUNICIPIO: { codigo: '2927408', rotulo: 'Salvador' },
      },
    });
    const tela = await cenario.abrir();

    expect(campoDe(tela, 'NATURALIDADE_MUNICIPIO').value).toBe('Salvador (BA)');
    expect(cenario.leituraDeMunicipio).not.toHaveBeenCalled();

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(cenario.servico.enviados[0].respostas?.['NATURALIDADE_MUNICIPIO']).toBe('2927408');
  });

  it('dá nome ao município do rascunho lendo o código uma só vez', async () => {
    cenario.leituraDeMunicipio.mockReturnValue(ok(SALVADOR));
    cenario.servico.formularios = [COM_MUNICIPIO];
    cenario.servico.inscricao = inscricao({ respostas: { NATURALIDADE_MUNICIPIO: '2927408' } });
    const tela = await cenario.abrir();

    expect(campoDe(tela, 'NATURALIDADE_MUNICIPIO').value).toBe('Salvador (BA)');
    expect(cenario.leituraDeMunicipio).toHaveBeenCalledTimes(1);
    expect(cenario.leituraDeMunicipio).toHaveBeenCalledWith('2927408');
  });

  it('com o Geo fora do ar, o rascunho diz que o nome não foi carregado e mantém o código', async () => {
    cenario.leituraDeMunicipio.mockReturnValue(of(NAO_ENCONTRADO));
    cenario.servico.formularios = [COM_MUNICIPIO];
    cenario.servico.inscricao = inscricao({ respostas: { NATURALIDADE_MUNICIPIO: '2927408' } });
    const tela = await cenario.abrir();

    expect(campoDe(tela, 'NATURALIDADE_MUNICIPIO').value).toBe(
      'Nome do município não carregado (código IBGE 2927408)',
    );
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NATURALIDADE_MUNICIPIO']).toBe('2927408');
  });

  const desejaDe = (tela: HTMLElement): HTMLInputElement[] =>
    Array.from(tela.querySelectorAll<HTMLInputElement>('[data-campo="DESEJA_NOME_SOCIAL"] input'));

  const conferirNomeSocial = (tela: HTMLElement, texto: string): void => {
    const social = tela.querySelector('[data-campo="NOME_SOCIAL"]');
    expect(social?.querySelector('input')).toBeNull();
    expect(social?.querySelector('p')?.textContent?.trim()).toBe(texto);
  };

  const conferirAcessibilidadeDoNomeSocial = (social: HTMLElement, mensagem: string): void => {
    expect(social.getAttribute('role')).toBe('group');
    const rotulo = social.getAttribute('aria-labelledby');
    expect(rotulo && document.getElementById(rotulo)?.textContent?.trim()).toBe('Nome social');
    const descricoes = social.getAttribute('aria-describedby')?.split(' ') ?? [];
    const textos = descricoes.map((id) => document.getElementById(id)?.textContent ?? '');
    expect(textos.some((texto) => texto.includes('Cadastre o nome social em Meu perfil.'))).toBe(
      true,
    );
    expect(textos.some((texto) => texto.includes(mensagem))).toBe(true);
    expect(descricoes.at(-1)).toBe(social.querySelector('p')?.id);
    expect(textos.at(-1)?.trim()).toBe('Nenhum nome social cadastrado no seu perfil.');
  };

  /** O motivo que a API recusa do nome social de uma só palavra, com o texto dela (UNI-REQ-0153). */
  const MOTIVO_UMA_SO_PALAVRA =
    'O nome social tem de ter pelo menos duas palavras separadas por espaço. Corrija o nome social em Meu perfil ou responda «Não» à pergunta sobre usar nome social.';

  /** A região de erro do campo do nome social; o campo sempre a monta, vazia sem problema nenhum. */
  const regiaoDeErroDoNomeSocial = (tela: HTMLElement): HTMLElement | null =>
    (tela.querySelector('[data-campo="NOME_SOCIAL"]') as HTMLElement)?.querySelector(
      '[id$="-erro"]',
    );

  /** O texto da região de erro do campo do nome social; vazio quando não há problema nenhum. */
  const erroDoNomeSocial = (tela: HTMLElement): string =>
    (regiaoDeErroDoNomeSocial(tela)?.textContent ?? '').trim();

  it('o nome social da conta entra na resposta e não se edita', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Ariel Drumond' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: true } });
    const tela = await cenario.abrir();

    conferirNomeSocial(tela, 'Ariel Drumond');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBe('Ariel Drumond');
  });

  it('a conta sem nome social exibe a orientação, sem enviar valor', async () => {
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: true } });
    const tela = await cenario.abrir();

    conferirNomeSocial(tela, 'Nenhum nome social cadastrado no seu perfil.');
    expect(erroDoNomeSocial(tela)).toBe('');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBeNull();
  });

  it('na inscrição retomada, o nome social da conta substitui o gravado no rascunho', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Ariel Drumond' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({
      respostas: { DESEJA_NOME_SOCIAL: true, NOME_SOCIAL: 'Outro Nome Gravado' },
    });
    const tela = await cenario.abrir();

    conferirNomeSocial(tela, 'Ariel Drumond');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBe('Ariel Drumond');
  });

  it('a conta com nome social abre "deseja usar nome social" como sim quando nada foi gravado', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Ariel Drumond' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['DESEJA_NOME_SOCIAL']).toBe(true);
    expect(desejaDe(tela).some((r) => r.checked)).toBe(true);
  });

  it('a conta sem nome social não marca "deseja usar nome social"', async () => {
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['DESEJA_NOME_SOCIAL']).toBeUndefined();
  });

  it('a desistência do nome social gravada prevalece sobre o da conta, e o nome da conta não vai', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Ariel Drumond' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({
      respostas: { DESEJA_NOME_SOCIAL: false },
    });
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['DESEJA_NOME_SOCIAL']).toBe(false);
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBeNull();
  });

  it('o nome social de uma só palavra mostra o motivo no campo antes de salvar', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Dandara' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: true } });
    const tela = await cenario.abrir();

    const social = tela.querySelector('[data-campo="NOME_SOCIAL"]') as HTMLElement;
    const erro = regiaoDeErroDoNomeSocial(tela);
    expect(erro).not.toBeNull();
    expect(erroDoNomeSocial(tela)).toBe(MOTIVO_UMA_SO_PALAVRA);
    expect(social.querySelector('p')?.textContent?.trim()).toBe('Dandara');
    expect(social.getAttribute('aria-describedby')?.split(' ')).toContain(erro?.id ?? '');
    expect(erro?.getAttribute('aria-live')).toBe('polite');

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBe('Dandara');
  });

  it('com a resposta «Não», nenhum aviso aparece no campo', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Dandara' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: false } });
    const tela = await cenario.abrir();

    const social = tela.querySelector('[data-campo="NOME_SOCIAL"]') as HTMLElement;
    expect(erroDoNomeSocial(tela)).toBe('');
    expect(social.querySelector('p')?.textContent?.trim()).toBe('Dandara');
  });

  it('ao trocar de «Não» para «Sim», o aviso aparece no campo', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Dandara' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: false } });
    const tela = await cenario.abrir();

    expect(erroDoNomeSocial(tela)).toBe('');

    // O radio «Sim» é o primeiro da pergunta.
    await cenario.clicar(desejaDe(tela)[0]);
    expect(erroDoNomeSocial(tela)).toBe(MOTIVO_UMA_SO_PALAVRA);
  });

  it('a recusa da API pelo mesmo motivo não repete o texto no campo', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Dandara' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.recusaDoEnvio = apiFailure(
      {
        type: 'about:blank',
        title: 'Recusada',
        status: 422,
        code: 'uniplus.selecao.inscricao.nome_social_com_uma_so_palavra',
        traceId: '',
        errors: [
          {
            field: 'NOME_SOCIAL',
            code: 'uniplus.selecao.inscricao.nome_social_com_uma_so_palavra',
            message: MOTIVO_UMA_SO_PALAVRA,
          },
        ],
      },
      422,
      new HttpHeaders(),
    );
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      respostas: { ...RESPONDIDA.respostas, DESEJA_NOME_SOCIAL: true },
    });
    const tela = await cenario.abrir();

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    const texto = erroDoNomeSocial(tela);
    expect(texto).toContain(MOTIVO_UMA_SO_PALAVRA);
    expect((texto.match(/pelo menos duas palavras/g) ?? []).length).toBe(1);
  });

  it('a recusa do envio sem nome social na conta aparece no campo, com a orientação', async () => {
    const mensagem =
      'Você marcou que deseja usar nome social, mas sua conta não tem nome social cadastrado. Cadastre o nome social em Meu perfil ou desmarque a opção.';
    const { coleta } = COM_NOME_SOCIAL.formulario;
    cenario.servico.formularios = [
      comFormulario(COM_NOME_SOCIAL, {
        coleta: {
          ...coleta,
          itens: coleta.itens.map((c) =>
            c.dadoCodigo === 'NOME_SOCIAL'
              ? {
                  ...c,
                  apresentacao: {
                    ...c.apresentacao,
                    ajuda: 'Cadastre o nome social em Meu perfil.',
                  },
                }
              : c,
          ),
        },
      }),
    ];
    cenario.servico.recusaDoEnvio = apiFailure(
      {
        type: 'about:blank',
        title: 'Recusada',
        status: 422,
        code: 'uniplus.selecao.inscricao.nome_social_ausente_na_conta',
        traceId: '',
        errors: [
          {
            field: 'NOME_SOCIAL',
            code: 'uniplus.selecao.inscricao.nome_social_ausente_na_conta',
            message: mensagem,
          },
        ],
      },
      422,
      new HttpHeaders(),
    );
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      respostas: { ...RESPONDIDA.respostas, DESEJA_NOME_SOCIAL: true },
    });
    const tela = await cenario.abrir();

    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    const social = tela.querySelector('[data-campo="NOME_SOCIAL"]');
    expect(social?.querySelector('.field__error')?.textContent).toContain(mensagem);
    expect(social?.querySelector('.field__error')?.textContent).not.toContain('Responda');
    expect(social?.querySelector('.field__hint')?.textContent).toContain('Meu perfil');
    conferirNomeSocial(tela, 'Nenhum nome social cadastrado no seu perfil.');
    expect(document.activeElement).toBe(social);
    conferirAcessibilidadeDoNomeSocial(social as HTMLElement, mensagem);
  });

  it('o titular revela o CPF da conta para conferir, sem nova consulta', async () => {
    const tela = await cenario.abrir();
    const consultas = (['iniciar', 'obter', 'salvar', 'submeter'] as const).map((metodo) =>
      vi.spyOn(cenario.servico, metodo),
    );

    await cenario.clicar(
      tela.querySelector('[data-campo="CPF"] button[aria-label="Mostrar CPF"]') as HTMLElement,
    );

    expect(campoDe(tela, 'CPF').value).toBe('699.598.363-71');
    for (const consulta of consultas) expect(consulta).not.toHaveBeenCalled();
  });
});
