import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

function verificarAcessibilidadeDoCpf(tela: HTMLElement, cpf: HTMLInputElement): void {
  expect(tela.querySelector(`label[for="${cpf.id}"]`)).not.toBeNull();
  expect(cpf.getAttribute('aria-describedby')).toContain(`${cpf.id}-fixa`);
  expect(tela.querySelector(`#${cpf.id}-fixa`)?.textContent).toContain('protegido');
}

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
    expect(cpf.readOnly).toBe(true);
    cpf.focus();
    expect(document.activeElement).toBe(cpf);
    expect(cpf.value).toBe(`***.${CPF_DA_CONTA.slice(3, 6)}.${CPF_DA_CONTA.slice(6, 9)}-**`);
    expect(tela.querySelector('[data-campo="CPF"] button')).toBeNull();
    verificarAcessibilidadeDoCpf(tela, cpf);

    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['CPF']).toBe(CPF_DA_CONTA);
  });

  it.each(['***.999.999-**', '11111111111'])('não envia o CPF inválido da conta', async (cpf) => {
    cenario.conta.update((conta) => ({ ...conta, cpf }));
    const tela = await cenario.abrir();
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas).not.toHaveProperty('CPF');
  });

  it('preserva o CPF mascarado gravado quando a conta não fornece o número', async () => {
    const mascara = '***.999.999-**';
    cenario.conta.update((conta) => ({ ...conta, cpf: mascara }));
    cenario.servico.inscricao = inscricao({ respostas: { CPF: mascara } });
    const tela = await cenario.abrir();
    expect(campoDe(tela, 'CPF').readOnly).toBe(true);
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['CPF']).toBe(mascara);
  });

  it('usa o CPF devolvido ao salvar quando a conta deixa de fornecer o número', async () => {
    const antiga = '***.111.222-**';
    const atual = `***.${CPF_DA_CONTA.slice(3, 6)}.${CPF_DA_CONTA.slice(6, 9)}-**`;
    cenario.servico.inscricao = inscricao({ respostas: { CPF: antiga } });
    const tela = await cenario.abrir();
    cenario.servico.inscricao = inscricao({ respostas: { CPF: atual } });
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    cenario.conta.update((conta) => ({ ...conta, cpf: '' }));
    cenario.fixture.detectChanges();
    expect(campoDe(tela, 'CPF').value).toBe(atual);
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos.at(-1)?.respostas?.['CPF']).toBe(atual);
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

  function prepararInscricaoEnviadaComMunicipio(cenario: CenarioDaInscricao): void {
    cenario.servico.formularios = [COM_MUNICIPIO];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Situação de teste' },
      respostas: {
        ...RESPONDIDA.respostas,
        NATURALIDADE_MUNICIPIO: { codigo: '2927408', rotulo: 'Salvador' },
      },
    });
  }

  it('reabre a inscrição enviada com o nome gravado do município e reenvia só o código', async () => {
    prepararInscricaoEnviadaComMunicipio(cenario);
    const tela = await cenario.abrir();

    expect(campoDe(tela, 'NATURALIDADE_MUNICIPIO').value).toBe('Salvador (BA)');
    expect(cenario.leituraDeMunicipio).not.toHaveBeenCalled();

    await cenario.clicar(botao(tela, 'Enviar inscrição'));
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

  it('o nome social da conta entra na resposta e não se edita', async () => {
    cenario.conta.update((c) => ({ ...c, nomeSocial: 'Ariel Drumond' }));
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: true } });
    const tela = await cenario.abrir();

    const social = campoDe(tela, 'NOME_SOCIAL');
    expect(social.readOnly).toBe(true);
    expect(social.value).toBe('Ariel Drumond');
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].respostas?.['NOME_SOCIAL']).toBe('Ariel Drumond');
  });

  it('a conta sem nome social deixa o campo vazio e travado, sem enviar valor', async () => {
    cenario.servico.formularios = [COM_NOME_SOCIAL];
    cenario.servico.inscricao = inscricao({ respostas: { DESEJA_NOME_SOCIAL: true } });
    const tela = await cenario.abrir();

    const social = campoDe(tela, 'NOME_SOCIAL');
    expect(social.readOnly).toBe(true);
    expect(social.value).toBe('');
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

    expect(campoDe(tela, 'NOME_SOCIAL').value).toBe('Ariel Drumond');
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

  const MENSAGEM_NOME_SOCIAL_AUSENTE =
    'Você marcou que deseja usar nome social, mas sua conta não tem nome social cadastrado. Cadastre o nome social em Meu perfil ou desmarque a opção.';

  function orientarCadastroDoNomeSocial(
    c: (typeof COM_NOME_SOCIAL.formulario.coleta.itens)[number],
  ) {
    return c.fatoCodigo === 'NOME_SOCIAL'
      ? {
          ...c,
          apresentacao: { ...c.apresentacao, ajuda: 'Cadastre o nome social em Meu perfil.' },
        }
      : c;
  }

  function formularioComOrientacaoDeNomeSocial() {
    const { coleta } = COM_NOME_SOCIAL.formulario;
    return comFormulario(COM_NOME_SOCIAL, {
      coleta: {
        ...coleta,
        itens: coleta.itens.map(orientarCadastroDoNomeSocial),
      },
    });
  }

  const RECUSA_NOME_SOCIAL_AUSENTE = {
    type: 'about:blank',
    title: 'Recusada',
    status: 422,
    code: 'uniplus.selecao.inscricao.nome_social_ausente_na_conta',
    traceId: '',
    errors: [
      {
        field: 'NOME_SOCIAL',
        code: 'uniplus.selecao.inscricao.nome_social_ausente_na_conta',
        message: MENSAGEM_NOME_SOCIAL_AUSENTE,
      },
    ],
  };

  function recusaDeNomeSocialAusente() {
    return apiFailure(RECUSA_NOME_SOCIAL_AUSENTE, 422, new HttpHeaders());
  }

  function prepararEnvioSemNomeSocial(cenario: CenarioDaInscricao): void {
    cenario.servico.formularios = [formularioComOrientacaoDeNomeSocial()];
    cenario.servico.recusaDoEnvio = recusaDeNomeSocialAusente();
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      respostas: { ...RESPONDIDA.respostas, DESEJA_NOME_SOCIAL: true },
    });
  }

  it('a recusa do envio sem nome social na conta aparece no campo travado, com a orientação', async () => {
    prepararEnvioSemNomeSocial(cenario);
    const tela = await cenario.abrir();

    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    const social = tela.querySelector('[data-campo="NOME_SOCIAL"]');
    expect(social?.querySelector('.field__error')?.textContent).toContain(
      MENSAGEM_NOME_SOCIAL_AUSENTE,
    );
    expect(social?.querySelector('.field__error')?.textContent).not.toContain('Responda');
    expect(social?.querySelector('.field__hint')?.textContent).toContain('Meu perfil');
    expect(campoDe(tela, 'NOME_SOCIAL').readOnly).toBe(true);
  });
});
