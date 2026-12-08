import { Link, NavLink, Outlet, useLocation } from "react-router";

// Estrutura comum a todas as páginas. <Outlet /> é onde o React Router desenha a página atual.
export function Layout() {
  const { pathname } = useLocation();
  // "Campanhas" fica destacado na lista, nos detalhes e na edição, mas não em "Nova Campanha".
  const emCampanhas = pathname.startsWith("/campanhas") && pathname !== "/campanhas/nova";

  return (
    <>
      <header className="cabecalho">
        <h1><Link to="/">IndoorView</Link></h1>
        <p>Sistema de Gerenciamento de Mídia Indoor</p>
        <nav className="navegacao" aria-label="Navegação principal">
          <NavLink to="/" end>Início</NavLink>
          <NavLink to="/campanhas" className={emCampanhas ? "active" : ""} aria-current={emCampanhas ? "page" : undefined}>
            Campanhas
          </NavLink>
          <NavLink to="/campanhas/nova">Nova Campanha</NavLink>
          <NavLink to="/anunciantes">Anunciantes</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="rodape">
        <p>IndoorView - Tecnologia de Construção de Software I</p>
      </footer>
    </>
  );
}
