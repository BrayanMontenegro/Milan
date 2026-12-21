import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { useAuth } from '../context/AuthContext';
import { useAIBubble } from '../context/AIBubbleContext';
import FloatingAIBubble from '../components/common/FloatingAIBubble';
import MilanLogo from '../components/common/MilanLogo';
import LoginScreen from '../screens/auth/LoginScreen';
const HomeScreen = lazy(() => import('../screens/home/HomeScreen'));
const PacientesScreen = lazy(() => import('../screens/pacientes/PacientesScreen'));
const UsuariosScreen = lazy(() => import('../screens/usuarios/UsuariosScreen'));
const MiPerfilScreen = lazy(() => import('../screens/perfil/MiPerfilScreen'));
const ExpedientesScreen = lazy(() => import('../screens/expedientes/ExpedientesScreen'));
const ConfiguracionScreen = lazy(() => import('../screens/common/DummyScreens').then((module) => ({ default: module.ConfiguracionScreen })));
const HorariosScreen = lazy(() => import('../screens/horarios/HorariosScreen'));
const EspecialidadesScreen = lazy(() => import('../screens/especialidades/EspecialidadesScreen'));
const EspecialistasScreen = lazy(() => import('../screens/especialistas/EspecialistasScreen'));
const CitasScreen = lazy(() => import('../screens/citas/CitasScreen'));
const EnfermeriaScreen = lazy(() => import('../screens/enfermeria/EnfermeriaScreen'));
const RegistroEnfermeriaScreen = lazy(() => import('../screens/enfermeria/RegistroEnfermeriaScreen'));
const CitasDoctorScreen = lazy(() => import('../screens/citas/CitasDoctorScreen'));
const ConsultasScreen = lazy(() => import('../screens/consultas/ConsultasScreen'));
const AtenderConsultaScreen = lazy(() => import('../screens/consultas/AtenderConsultaScreen'));
const CajaScreen = lazy(() => import('../screens/caja/CajaScreen'));
const CobroScreen = lazy(() => import('../screens/cobros/CobroScreen'));
const ProcedimientosScreen = lazy(() => import('../screens/procedimientos/ProcedimientosScreen'));
const AsistenteIAScreen = lazy(() => import('../screens/ia/AsistenteIAScreen'));
const routes = {
  Home: { path: '/', title: 'Inicio', component: HomeScreen, icon: 'home' },
  Pacientes: { path: '/pacientes', title: 'Pacientes', component: PacientesScreen, icon: 'users' },
  Usuarios: { path: '/usuarios', title: 'Usuarios', component: UsuariosScreen, icon: 'users' },
  MiPerfil: { path: '/perfil', title: 'Mi perfil', component: MiPerfilScreen, icon: 'user-round' },
  Expedientes: { path: '/expedientes', title: 'Expedientes', component: ExpedientesScreen, icon: 'file-text' },
  Configuracion: { path: '/configuracion', title: 'Configuración', component: ConfiguracionScreen, icon: 'settings' },
  Horarios: { path: '/horarios', title: 'Horarios', component: HorariosScreen, icon: 'clock' },
  Especialidades: { path: '/especialidades', title: 'Especialidades', component: EspecialidadesScreen, icon: 'stethoscope' },
  Especialistas: { path: '/especialistas', title: 'Especialistas', component: EspecialistasScreen, icon: 'user-check' },
  Citas: { path: '/citas', title: 'Citas', component: CitasScreen, icon: 'calendar-days' },
  Enfermeria: { path: '/enfermeria', title: 'Enfermería', component: EnfermeriaScreen, icon: 'heart-pulse' },
  RegistroEnfermeria: { path: '/registro-enfermeria', title: 'Registro enfermería', component: RegistroEnfermeriaScreen, icon: 'clipboard-pulse-outline' },
  CitasDoctor: { path: '/citas-doctor', title: 'Citas Doctor', component: CitasDoctorScreen, icon: 'user-round-check' },
  Consultas: { path: '/consultas', title: 'Consultas', component: ConsultasScreen, icon: 'stethoscope' },
  AtenderConsulta: { path: '/atender-consulta', title: 'Atender consulta', component: AtenderConsultaScreen, icon: 'clipboard-list' },
  Caja: { path: '/caja', title: 'Caja', component: CajaScreen, icon: 'cash-register' },
  Cobro: { path: '/cobro', title: 'Cobro', component: CobroScreen, icon: 'receipt-text-outline' },
  Procedimientos: { path: '/procedimientos', title: 'Procedimientos', component: ProcedimientosScreen, icon: 'needle' },
  AsistenteIA: { path: '/asistente-ia', title: 'Asistente IA', component: AsistenteIAScreen, icon: 'bot' },
};

const defaultRoutes = ['Home', 'AsistenteIA', 'Pacientes', 'Citas', 'Especialistas', 'Enfermeria', 'RegistroEnfermeria', 'CitasDoctor', 'Consultas', 'Horarios', 'Expedientes', 'Caja', 'Usuarios', 'Especialidades'];

function routesForRole(perfil) {
  const role = (perfil?.roles?.nombre || '').toUpperCase();
  if (role === 'RECEPCION' || role === 'RECEPCIONISTA') return ['Home', 'AsistenteIA', 'Pacientes', 'Citas', 'Caja'];
  if (role === 'ENFERMERIA') return ['Home', 'AsistenteIA', 'Pacientes', 'Enfermeria', 'RegistroEnfermeria', 'Procedimientos'];
  if (role === 'ESPECIALISTA' || role === 'MEDICO') return ['Home', 'AsistenteIA', 'Pacientes', 'CitasDoctor', 'Consultas', 'Horarios', 'Expedientes', 'Procedimientos'];
  return defaultRoutes;
}

function WebApp() {
  const { usuario, perfil, cargando, cerrarSesion } = useAuth();
  const { burbujaActiva } = useAIBubble();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const routeEntries = useMemo(() => Object.entries(routes), []);
  const page = routeEntries.find(([, route]) => route.path === location.pathname);
  const name = page?.[0] || 'Home';
  const current = page?.[1] || routes.Home;
  const allowedRoutes = routesForRole(perfil);
  const isLogin = location.pathname === '/login';
  const isAllowed = allowedRoutes.includes(name) || ['MiPerfil', 'Configuracion', 'AtenderConsulta'].includes(name);

  const navigation = useMemo(() => ({
    navigate(routeName, params) {
      const target = routes[routeName];
      if (routeName === 'MainDrawer') {
        navigate('/', { replace: false });
      } else if (routeName === 'Login') {
        navigate('/login', { replace: true });
      } else if (target) {
        navigate(target.path, { state: params });
      }
      setDrawerOpen(false);
    },
    replace(routeName, params) {
      const target = routeName === 'MainDrawer' ? routes.Home : routes[routeName];
      if (target) navigate(target.path, { replace: true, state: params });
    },
    reset({ routes: resetRoutes = [] } = {}) {
      const target = resetRoutes[0]?.name === 'Login' ? '/login' : '/';
      navigate(target, { replace: true });
    },
    goBack() {
      if (window.history.length > 1) navigate(-1);
      else navigate('/', { replace: true });
    },
    canGoBack() {
      return window.history.length > 1;
    },
    toggleDrawer() {
      setDrawerOpen((open) => !open);
    },
    closeDrawer() {
      setDrawerOpen(false);
    },
    openDrawer() {
      setDrawerOpen(true);
    },
    setOptions() {},
  }), [navigate]);

  useEffect(() => {
    if (!cargando && usuario && isLogin) navigate('/', { replace: true });
  }, [cargando, usuario, isLogin, navigate]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isLogin && location.pathname !== current.path) navigate('/', { replace: true });
    else if (usuario && !isAllowed) navigate('/', { replace: true });
  }, [isLogin, location.pathname, current.path, isAllowed, usuario, navigate]);

  if (cargando) {
    return <div className="app-loading"><span className="web-spinner" /><span>Cargando Clínica Milán…</span></div>;
  }

  if (!usuario || isLogin) {
    return <LoginScreen navigation={navigation} />;
  }

  if (!isAllowed || (!isLogin && location.pathname !== current.path)) {
    return null;
  }

  const Screen = current.component;
  const nombre = perfil?.nombres || usuario.user_metadata?.nombres || usuario.email?.split('@')[0] || 'Usuario';
  const iniciales = `${perfil?.nombres?.[0] || usuario.email?.[0] || 'U'}${perfil?.apellidos?.[0] || ''}`.toUpperCase();
  const showBubble = burbujaActiva && name !== 'AsistenteIA';

  const handleLogout = async () => {
    setMenuOpen(false);
    await cerrarSesion();
    navigate('/login', { replace: true });
  };

  return (
    <div className="web-app-shell">
      {drawerOpen && <button className="web-drawer-backdrop" aria-label="Cerrar menú" onClick={() => setDrawerOpen(false)} />}
      <aside className={`web-sidebar ${drawerOpen ? 'is-open' : ''}`}>
        <div className="web-sidebar-brand">
          <MilanLogo width={42} height={42} />
          <div><strong>Clínica Milán</strong><small>Gestión clínica</small></div>
        </div>
        <div className="web-profile-card">
          <div className="web-profile-avatar">{iniciales}</div>
          <div className="web-profile-meta">
            <strong>{nombre} {perfil?.apellidos || ''}</strong>
            <small>{perfil?.roles?.nombre || 'Personal de Salud'}</small>
          </div>
        </div>
        <nav className="web-nav" aria-label="Navegación principal">
          {allowedRoutes.map((routeName) => {
            const route = routes[routeName];
            const Icon = route.icon === 'heart-pulse' || route.icon.includes('outline') || route.icon === 'needle'
              ? MaterialCommunityIcons : Feather;
            const active = name === routeName;
            return (
              <button
                type="button"
                key={routeName}
                className={`web-nav-item ${active ? 'active' : ''}`}
                onClick={() => navigation.navigate(routeName)}
              >
                <Icon name={route.icon} size={19} />
                <span>{route.title}</span>
              </button>
            );
          })}
        </nav>
        <button className="web-nav-item web-sidebar-logout" type="button" onClick={handleLogout}>
          <Feather name="log-out" size={19} /><span>Cerrar sesión</span>
        </button>
      </aside>

      <div className="web-main">
        <header className="web-topbar">
          <button type="button" className="web-menu-button" onClick={() => setDrawerOpen(true)} aria-label="Abrir menú">
            <MaterialCommunityIcons name="menu" size={24} />
          </button>
          <div className="web-topbar-title">
            <span>{name === 'Home' ? 'Clínica Milán' : current.title}</span>
            <small>Sistema de gestión clínica</small>
          </div>
          <div className="web-user-menu">
            <button type="button" className="web-top-avatar" onClick={() => setMenuOpen((open) => !open)} aria-label="Abrir opciones de usuario">{iniciales}</button>
            {menuOpen && (
              <div className="web-user-dropdown">
                <button type="button" onClick={() => { setMenuOpen(false); navigation.navigate('MiPerfil'); }}>Mi perfil</button>
                <button type="button" onClick={() => { setMenuOpen(false); navigation.navigate('Configuracion'); }}>Configuración</button>
                <button type="button" className="logout" onClick={handleLogout}>Cerrar sesión</button>
              </div>
            )}
          </div>
        </header>
        <main className="web-screen-content">
          <Suspense fallback={<div className="app-loading"><span className="web-spinner" /><span>Cargando sección…</span></div>}>
            <Screen navigation={navigation} route={{ params: location.state || {} }} />
          </Suspense>
        </main>
      </div>
      {showBubble && <FloatingAIBubble onPress={() => navigation.navigate('AsistenteIA')} />}
    </div>
  );
}

export default function AppNavigator() {
  return (
    <BrowserRouter>
      <WebApp />
    </BrowserRouter>
  );
}
