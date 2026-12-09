import { proximoAviso } from './aviso-ao-leitor-de-tela';

describe('proximoAviso', () => {
  it('inicia vazio sem ocorrência', () => {
    expect(proximoAviso('')).toEqual({ texto: '', ocorrencia: 0 });
  });

  it('incrementa a ocorrência para cada texto, mesmo repetido', () => {
    const primeiro = proximoAviso('Aviso');
    expect(proximoAviso('Aviso', primeiro)).toEqual({ texto: 'Aviso', ocorrencia: 2 });
  });

  it('mantém a ocorrência ao esvaziar o texto', () => {
    expect(proximoAviso('', proximoAviso('Aviso'))).toEqual({ texto: '', ocorrencia: 1 });
  });
});
