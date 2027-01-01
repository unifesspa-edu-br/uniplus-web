import { EscritaDoPerfil } from './escrita-do-perfil';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { situacaoDoAnexo } from './enums-da-api.testing';
import { escolherArquivoNoCampo } from '../../../shared/interacao-com-a-tela/interacao-com-a-tela.testing';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';
import { ok } from '../testes';
import {
  abrir,
  assentar,
  assentarSemEsperarLeitura,
  botao,
  documento,
  leitura,
  notificacoes,
  presente,
  reiniciarDuplas,
  campoDeEnvio,
  arquivoPdf,
  escolherArquivo,
} from './perfil-detalhe.testing';

const PENDENTE_AGUARDANDO = versaoPendente({
  situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
});

async function abrirAguardandoEnvio() {
  const resposta = ok(perfilDoDetalhe({ versaoPendente: PENDENTE_AGUARDANDO }));
  documento.reenviar.mockResolvedValue({ ok: true });
  return abrir(resposta);
}

describe('PerfilDetalhePage: documento da versão pendente', () => {
  beforeEach(reiniciarDuplas);

  describe('documento da versão pendente', () => {
    it('quem só aprova vê que falta o documento, sem o campo de envio', async () => {
      const pendente = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.RECUSADO),
      });
      const { fixture, host } = await abrir(ok(perfilDoDetalhe({ versaoPendente: pendente })), {
        concedidas: [PERMISSAO.autorizacao.perfisAprovarFuncional],
      });

      expect(host.textContent).toContain('Quem mantém perfis precisa enviar outro PDF');
      expect(campoDeEnvio(fixture, 'cfg-versao-pendente')).toBeNull();
    });

    it('mostra a falha do envio junto ao campo e não avisa sucesso', async () => {
      const pendente = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      });
      const { fixture } = await abrir(ok(perfilDoDetalhe({ versaoPendente: pendente })));
      documento.reenviar.mockResolvedValue({ ok: false, mensagem: 'Falha ao enviar o arquivo.' });
      await escolherArquivo(fixture, 'cfg-versao-pendente');

      expect(fixture.nativeElement.textContent).toContain('Falha ao enviar o arquivo.');
      expect(notificacoes.success).not.toHaveBeenCalled();
    });

    it('repete o envio sem resposta com o mesmo arquivo pelo botão «Tentar de novo»', async () => {
      const pendente = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      });
      const { fixture, host } = await abrir(ok(perfilDoDetalhe({ versaoPendente: pendente })));
      const arquivo = arquivoPdf();
      documento.reenviar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
      documento.reenviar.mockResolvedValue({ ok: true });

      await escolherArquivo(fixture, 'cfg-versao-pendente', arquivo);
      expect(host.textContent).toContain('Sem resposta.');
      const tentar = presente(botao(host, 'Tentar de novo'));
      tentar.focus();
      tentar.click();
      await assentar(fixture);

      expect(documento.reenviar).toHaveBeenCalledTimes(2);
      expect(documento.reenviar.mock.calls[1][2]).toBe(arquivo);
      expect(notificacoes.success).toHaveBeenCalledWith(
        'Documento enviado',
        'Ele segue para verificação.',
      );
      expect(host.textContent).not.toContain('Sem resposta.');
      expect(botao(host, 'Tentar de novo')).toBeUndefined();
    });

    it('durante a releitura do perfil após a falha, o botão fica indisponível com motivo e o envio repete depois', async () => {
      const { fixture, host } = await abrir(
        ok(perfilDoDetalhe({ versaoPendente: PENDENTE_AGUARDANDO })),
      );
      const arquivo = arquivoPdf();
      const releitura = new Subject<unknown>();
      leitura.mockReturnValue(releitura);
      documento.reenviar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
      documento.reenviar.mockResolvedValue({ ok: true });

      escolherArquivoNoCampo(campoDeEnvio(fixture, 'cfg-versao-pendente').nativeElement, arquivo);
      await assentarSemEsperarLeitura(fixture);

      const tentar = presente(botao(host, 'Tentar de novo'));
      expect(tentar.getAttribute('aria-disabled')).toBe('true');
      expect(tentar.getAttribute('aria-describedby')).toBe('cfg-documento-tela-ocupada');
      expect(host.textContent).toContain('Aguarde a atualização da página para tentar de novo.');

      tentar.click();
      await assentarSemEsperarLeitura(fixture);
      expect(documento.reenviar).toHaveBeenCalledTimes(1);

      releitura.next(ok(perfilDoDetalhe({ versaoPendente: PENDENTE_AGUARDANDO })));
      await assentarSemEsperarLeitura(fixture);

      const depois = presente(botao(host, 'Tentar de novo'));
      expect(depois.hasAttribute('aria-disabled')).toBe(false);
      depois.click();
      await assentarSemEsperarLeitura(fixture);

      expect(documento.reenviar).toHaveBeenCalledTimes(2);
      expect(documento.reenviar.mock.calls[1][2]).toBe(arquivo);
    });

    it('depois de falha no envio, relê a versão e oferece a tentativa do estado lido', async () => {
      const recusado = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.RECUSADO),
      });
      const { fixture, host } = await abrir(ok(perfilDoDetalhe({ versaoPendente: recusado })));
      const aguardando = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      });
      leitura.mockReturnValue(of(ok(perfilDoDetalhe({ versaoPendente: aguardando }))));
      documento.reenviar.mockResolvedValue({ ok: false, mensagem: 'Falha ao enviar o arquivo.' });
      const chamadasAntes = leitura.mock.calls.length;
      await escolherArquivo(fixture, 'cfg-versao-pendente');

      expect(leitura.mock.calls.length).toBeGreaterThan(chamadasAntes);
      expect(host.textContent).toContain('Falta o documento instituidor');
      expect(host.textContent).not.toContain('A verificação recusou o documento enviado.');
    });

    it('depois de confirmação sem resposta, relê e deixa de oferecer o envio quando já está em verificação', async () => {
      const aguardando = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      });
      const { fixture, host } = await abrir(ok(perfilDoDetalhe({ versaoPendente: aguardando })));
      const emVerificacao = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.EM_VERIFICACAO),
      });
      leitura.mockReturnValue(of(ok(perfilDoDetalhe({ versaoPendente: emVerificacao }))));
      documento.reenviar.mockResolvedValue({
        ok: false,
        mensagem: 'Não foi possível confirmar o envio.',
      });
      await escolherArquivo(fixture, 'cfg-versao-pendente');

      expect(host.textContent).not.toContain('Falta o documento instituidor');
    });

    it('abrir o seletor e não escolher arquivo não envia nada', async () => {
      const pendente = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO),
      });
      const { fixture } = await abrir(ok(perfilDoDetalhe({ versaoPendente: pendente })));
      await escolherArquivo(fixture, 'cfg-versao-pendente', null);

      expect(documento.reenviar).not.toHaveBeenCalled();
    });

    it('oferece o envio quando o documento aguarda o arquivo', async () => {
      const { host } = await abrirAguardandoEnvio();

      expect(host.textContent).toContain('Falta o documento instituidor');
    });

    it('reemite o envio quando a pessoa escolhe o PDF', async () => {
      const { fixture } = await abrirAguardandoEnvio();
      const arquivo = arquivoPdf();

      await escolherArquivo(fixture, 'cfg-versao-pendente', arquivo);

      const chamada = ['p1', PENDENTE_AGUARDANDO, arquivo, expect.any(Function)];
      expect(documento.reenviar).toHaveBeenCalledWith(...chamada);
    });

    it('mostra o nome do arquivo escolhido', async () => {
      const { fixture, host } = await abrirAguardandoEnvio();

      await escolherArquivo(fixture, 'cfg-versao-pendente');

      expect(host.querySelector('cfg-versao-pendente')?.textContent).toContain('portaria.pdf');
    });

    it('avisa que o documento segue para verificação depois do envio', async () => {
      const { fixture } = await abrirAguardandoEnvio();

      await escolherArquivo(fixture, 'cfg-versao-pendente');

      expect(notificacoes.success).toHaveBeenCalledWith(
        'Documento enviado',
        'Ele segue para verificação.',
      );
    });

    it('com o documento recusado na verificação, pede outro PDF', async () => {
      const pendente = versaoPendente({
        situacaoDoDocumento: situacaoDoAnexo(SituacaoDoAnexoCodigo.RECUSADO),
      });
      const { host } = await abrir(ok(perfilDoDetalhe({ versaoPendente: pendente })));

      expect(host.textContent).toContain('A verificação recusou o documento enviado.');
    });

    it('com o documento verificado, não pede arquivo e abre o documento numa aba', async () => {
      const { fixture, host } = await abrir(
        ok(perfilDoDetalhe({ versaoPendente: versaoPendente() })),
      );
      documento.abrir.mockResolvedValue('aberta');

      expect(host.querySelector('cfg-versao-pendente ui-file-upload')).toBeNull();
      const daPendente = [...host.querySelectorAll('cfg-versao-pendente button')].find(
        (b) => b.textContent?.trim() === 'Abrir documento',
      );
      (daPendente as HTMLButtonElement).click();
      await assentar(fixture);

      expect(documento.abrir).toHaveBeenCalledWith('p1', 'v2', expect.any(Function));
    });

    it('diz que o navegador bloqueou a aba do documento', async () => {
      const { fixture, host } = await abrir(
        ok(perfilDoDetalhe({ versaoPendente: versaoPendente() })),
      );
      documento.abrir.mockResolvedValue('bloqueada');

      presente(botao(host, 'Abrir documento')).click();
      await assentar(fixture);

      expect(documento.abrir).toHaveBeenCalledWith('p1', 'v1', expect.any(Function));
      expect(host.textContent).toContain('O navegador bloqueou a abertura do documento.');
    });

    it.each([
      [MENSAGEM_SEM_RESPOSTA, 'Sem resposta do servidor'],
      ['O perfil foi alterado.', 'Não foi possível concluir'],
    ])('erro de um envio, "%s": o título diz o que se sabe', async (erro, titulo) => {
      const { fixture, host } = await abrir(ok(perfilDoDetalhe({})));

      fixture.debugElement.injector.get(EscritaDoPerfil).erroDaAcao.set(erro);
      await assentar(fixture);

      expect(host.querySelector('.alert--danger .alert__title')?.textContent?.trim()).toBe(titulo);
    });

    it('abrir sem resposta é uma leitura: o título do aviso não muda', async () => {
      const { fixture, host } = await abrir(
        ok(perfilDoDetalhe({ versaoPendente: versaoPendente() })),
      );
      documento.abrir.mockResolvedValue({ recusa: MENSAGEM_SEM_RESPOSTA });

      presente(botao(host, 'Abrir documento')).click();
      await assentar(fixture);

      expect(host.querySelector('.alert--danger .alert__title')?.textContent?.trim()).toBe(
        'Não foi possível concluir',
      );
    });
  });
});
