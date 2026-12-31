import {
  CURSO,
  CenarioDaManifestacao,
  ROTA_DA_MANIFESTACAO,
  chamada,
  comprovante,
  manifestacao,
} from './manifestacao-de-interesse.page.testing';

const ABERTA = manifestacao([chamada('ABERTO')]);

describe('manifestação de interesse: o registro', () => {
  it('só envia depois da confirmação, que repete a consequência e mostra o curso', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.clicar('Manifestar interesse na 1ª chamada');

    const dialogo = cenario.texto(cenario.dialogo());
    expect(dialogo).toContain('Manifestar interesse não garante vaga.');
    expect(dialogo).toContain('perde o direito de concorrer às vagas remanescentes');
    expect(dialogo).toContain(CURSO);
    expect(cenario.envios()).toHaveLength(0);
  });

  it('quem volta no diálogo não envia nada', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.clicar('Manifestar interesse na 1ª chamada');
    await cenario.clicar('Voltar', cenario.dialogo());

    expect(cenario.dialogo()?.open).toBe(false);
    expect(cenario.envios()).toHaveLength(0);
  });

  it('ao trocar de processo fecha o diálogo e descarta a chamada anterior', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.clicar('Manifestar interesse na 1ª chamada');
    cenario.fixture.componentRef.setInput('processoId', 'outro-processo');
    await cenario.propagar();

    expect(cenario.dialogo()?.open).toBe(false);
    expect(cenario.envios()).toHaveLength(0);
  });

  it('ao trocar de processo ignora a resposta do envio anterior', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.confirmarNaChamada(0);
    const envio = cenario.envios()[0];
    cenario.fixture.componentRef.setInput('processoId', 'outro-processo');
    await cenario.propagar();
    envio.flush(comprovante());
    await cenario.propagar();

    expect(cenario.dialogo()?.open).toBe(false);
    expect(cenario.texto()).not.toContain('Sua manifestação na 1ª chamada foi registrada');
    expect(cenario.texto()).not.toContain('Comprovante da manifestação');
    const leituras = cenario.api.match(
      (pedido) => pedido.method === 'GET' && pedido.url.includes('outro-processo'),
    );
    expect(leituras).toHaveLength(2);
  });

  it.each([
    [0, 3],
    [1, 4],
  ])(
    'com dois prazos abertos, a confirmação da posição %i envia a chamada %i, como a consulta devolveu',
    async (posicao, numeroDaChamada) => {
      const cenario = await CenarioDaManifestacao.com(
        manifestacao([chamada('ABERTO', 3), chamada('ABERTO', 4)]),
      );
      await cenario.confirmarNaChamada(posicao);

      expect(cenario.envios().map((envio) => envio.request.body)).toEqual([{ numeroDaChamada }]);
    },
  );

  it('o clique duplo envia uma vez só e não mostra erro', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.clicar('Manifestar interesse na 1ª chamada');
    const confirmar = cenario.botao('Confirmar manifestação', cenario.dialogo());

    confirmar?.click();
    confirmar?.click();
    await cenario.propagar();

    const envios = cenario.envios();
    expect(envios).toHaveLength(1);
    envios[0].flush(comprovante());
    await cenario.propagar();
    confirmar?.click();
    expect(cenario.envios()).toHaveLength(0);
    expect(cenario.tela().querySelector('.alert--danger')).toBeNull();
  });

  it('depois de registrar mostra a data e a hora, leva o foco ao aviso e relê a situação', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    document.body.appendChild(cenario.tela());
    await cenario.confirmarNaChamada(0);
    cenario.envios()[0].flush(comprovante());
    await cenario.propagar();
    await cenario.responder(ROTA_DA_MANIFESTACAO, manifestacao([chamada('CONFIRMADA')]));

    expect(cenario.texto()).toContain(
      'Sua manifestação na 1ª chamada foi registrada em 11/02/2027 às 10:30.',
    );
    expect(cenario.texto()).toContain('Comprovante da manifestação');
    expect(document.activeElement?.classList).toContain('manifestacao__resultado');
    cenario.tela().remove();
  });

  it('enquanto relê, não oferece de novo a ação que acabou de ser feita', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.confirmarNaChamada(0);
    cenario.envios()[0].flush(comprovante());
    await cenario.propagar();

    expect(cenario.botao('Manifestar interesse')).toBeNull();
    expect(cenario.texto()).toContain('Atualizando a situação...');
  });

  it('se a releitura falha, mantém o comprovante que o registro devolveu', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.confirmarNaChamada(0);
    cenario.envios()[0].flush(comprovante());
    await cenario.propagar();
    await cenario.recusar(
      cenario.api.expectOne(ROTA_DA_MANIFESTACAO),
      500,
      'uniplus.internal.unexpected',
      'Falha na consulta.',
    );

    expect(cenario.texto()).toContain('Comprovante da manifestação');
    expect(cenario.texto()).toContain('2027-000001');
    expect(cenario.botao('Tentar novamente')).not.toBeNull();
  });

  it('quando o prazo termina com a tela aberta, mostra a orientação da API e a situação relida', async () => {
    const orientacao = 'O prazo terminou. Acompanhe a página do processo seletivo.';
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.confirmarNaChamada(0);
    await cenario.recusar(
      cenario.envios()[0],
      422,
      'uniplus.selecao.manifestacao_de_interesse.prazo_encerrado',
      orientacao,
    );
    await cenario.responder(ROTA_DA_MANIFESTACAO, manifestacao([chamada('ENCERRADO')]));

    expect(cenario.texto(cenario.tela().querySelector('.alert--danger'))).toContain(orientacao);
    expect(cenario.texto(cenario.tela().querySelector('.alert--danger'))).toContain(
      'Não foi possível registrar a manifestação',
    );
    expect(cenario.texto()).toContain('Prazo encerrado sem manifestação');
    expect(cenario.botao('Manifestar interesse')).toBeNull();
  });

  it('sem resposta do servidor, avisa que o registro é incerto e relê', async () => {
    const cenario = await CenarioDaManifestacao.com(ABERTA);
    await cenario.confirmarNaChamada(0);
    cenario.envios()[0].error(new ProgressEvent('error'));
    await cenario.propagar();
    await cenario.responder(ROTA_DA_MANIFESTACAO, ABERTA);

    expect(cenario.texto()).toContain('Não recebemos a resposta do servidor.');
    expect(cenario.texto()).toContain('Sem resposta do servidor');
    expect(cenario.texto()).not.toContain('Não foi possível registrar a manifestação');
    expect(cenario.botao('Manifestar interesse')).not.toBeNull();
  });
});
