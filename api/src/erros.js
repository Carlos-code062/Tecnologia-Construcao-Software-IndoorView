// Erro com código HTTP e formato padronizado de resposta.
export class ErroApi extends Error {
  constructor(status, codigo, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

/**
 * Erro da camada de persistência, sem nenhuma informação de HTTP.
 * O banco informa apenas o tipo do problema; a API (app.js) decide o código HTTP.
 * Tipos: conflito, vinculo, referencia, restricao, ocupado, corrompido, falha.
 */
export class ErroPersistencia extends Error {
  constructor(tipo, mensagem, causa) {
    super(mensagem, causa ? { cause: causa } : undefined);
    this.tipo = tipo;
  }
}

// Todas as respostas de erro da API seguem este formato.
export function corpoErro(codigo, mensagem, detalhes = []) {
  return { erro: { codigo, mensagem, detalhes } };
}
