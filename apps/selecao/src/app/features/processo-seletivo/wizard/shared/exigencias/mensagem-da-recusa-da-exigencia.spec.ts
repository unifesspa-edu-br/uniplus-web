import { describe, expect, it } from 'vitest';
import { mensagemDaRecusaDaExigencia } from './mensagem-da-recusa-da-exigencia';

describe('mensagem da recusa da exigência', () => {
  it('prefere a orientação conhecida à mensagem da API', () => {
    expect(
      mensagemDaRecusaDaExigencia({
        field: '',
        code: 'uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente',
        message: 'Mensagem da API',
      }),
    ).toBe(
      'Um documento exigido é de um tipo que aguarda a aprovação da proteção de dados e não aceita vínculo novo. Retire o documento da lista, ou espere a proteção de dados aprovar o tipo ou o administrador do catálogo aceitar a recomendação dela.',
    );
  });

  it('usa a mensagem da API para código desconhecido', () => {
    expect(
      mensagemDaRecusaDaExigencia({ field: '', code: 'desconhecido', message: 'Mensagem da API' }),
    ).toBe('Mensagem da API');
  });
});
