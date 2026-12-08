import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

// Avisos rápidos ("Campanha excluída.") que continuam visíveis mesmo depois de trocar de página.
const NotificacoesContext = createContext(null);

export function NotificacoesProvider({ children }) {
  const [avisos, setAvisos] = useState([]);
  const proximoId = useRef(1);

  const fechar = useCallback(id => setAvisos(lista => lista.filter(aviso => aviso.id !== id)), []);

  const notificar = useCallback((texto, tipo = "sucesso") => {
    const id = proximoId.current++;
    setAvisos(lista => [...lista, { id, texto, tipo }]);
    setTimeout(() => fechar(id), 5000);
  }, [fechar]);

  const valor = useMemo(() => ({ notificar }), [notificar]);

  return (
    <NotificacoesContext.Provider value={valor}>
      {children}
      <div className="notificacoes" role="status" aria-live="polite">
        {avisos.slice(-2).map(aviso => (
          <p key={aviso.id} className={"mensagem " + aviso.tipo}>
            <span>{aviso.texto}</span>
            <button type="button" className="fechar-aviso" onClick={() => fechar(aviso.id)} aria-label="Fechar aviso">×</button>
          </p>
        ))}
      </div>
    </NotificacoesContext.Provider>
  );
}

export function useNotificacoes() {
  const contexto = useContext(NotificacoesContext);
  if (!contexto) throw new Error("useNotificacoes deve ser usado dentro de <NotificacoesProvider>.");
  return contexto;
}
