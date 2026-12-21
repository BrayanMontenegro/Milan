import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Platform,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { useFocusEffect } from '@web/navigation-hooks';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import UsuarioDetalleModal from '../../components/usuarios/UsuarioDetalleModal';
import UsuarioFormModal from '../../components/usuarios/UsuarioFormModal';

const normalizarTexto = (texto) => {
  if (!texto) return '';
  return texto
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export default function UsuariosScreen({ navigation }) {
  const { perfil } = useAuth();
  const insets = useSafeAreaInsets();

  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [formVisible, setFormVisible] = useState(false);

  const esAdministrador = perfil?.roles?.nombre === "ADMINISTRADOR";

  const cargarDatos = useCallback(async () => {
    if (!esAdministrador) {
      setCargando(false);
      setRefrescando(false);
      return [];
    }
    try {
      const { data: rolesData, error: rolesError } = await supabase
        .from("roles")
        .select("id_rol, nombre, descripcion, activo")
        .eq("activo", true)
        .order("nombre");

      if (rolesError) throw rolesError;
      setRoles(rolesData || []);

      const { data: usuariosData, error: usuariosError } = await supabase
        .from("usuarios")
        .select(`
          id_usuario, id_rol, nombres, apellidos, telefono, activo, created_at, updated_at,
          roles (id_rol, nombre, descripcion)
        `)
        .order("created_at", { ascending: false });

      if (usuariosError) throw usuariosError;
      const list = usuariosData || [];
      setUsuarios(list);
      return list;
    } catch (error) {
      console.error("Error cargando datos de usuarios:", error);
      return [];
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, [esAdministrador]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [cargarDatos])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarDatos();
  };

  const obtenerNombreRol = (usuario) => {
    if (!usuario?.roles) return "Sin rol";
    if (Array.isArray(usuario.roles)) {
      return usuario.roles[0]?.nombre || "Sin rol";
    }
    return usuario.roles.nombre || "Sin rol";
  };

  const usuariosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return usuarios.filter((user) => {
      const nombreRol = obtenerNombreRol(user);
      const nombreCompleto = normalizarTexto(`${user.nombres || ''} ${user.apellidos || ''}`);
      const telefono = normalizarTexto(user.telefono || '');
      const rolNormalizado = normalizarTexto(nombreRol);

      const matchBusqueda =
        !termino ||
        nombreCompleto.includes(termino) ||
        telefono.includes(termino) ||
        rolNormalizado.includes(termino);

      const matchRol = !filtroRol || nombreRol === filtroRol;

      const matchEstado =
        !filtroEstado ||
        (filtroEstado === 'ACTIVO' && user.activo) ||
        (filtroEstado === 'INACTIVO' && !user.activo);

      return matchBusqueda && matchRol && matchEstado;
    });
  }, [usuarios, busqueda, filtroRol, filtroEstado]);

  const totalUsuarios = usuarios.length;
  const usuariosActivos = usuarios.filter((u) => u.activo).length;
  const usuariosInactivos = usuarios.filter((u) => !u.activo).length;
  const especialistas = usuarios.filter((u) => obtenerNombreRol(u) === "ESPECIALISTA").length;

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'U';
  };

  const getRoleStyle = (rolName) => {
    const r = (rolName || '').toUpperCase();
    if (r.includes('ADMINISTRADOR')) {
      return { bg: '#faf5ff', border: '#e9d5ff', text: '#7e22ce', icon: 'shield-account' };
    }
    if (r.includes('ESPECIALISTA') || r.includes('MÉDICO')) {
      return { bg: '#eff6ff', border: '#bfdbfe', text: '#0047a6', icon: 'stethoscope' };
    }
    if (r.includes('ENFERMER')) {
      return { bg: '#f0fdfa', border: '#99f6e4', text: '#0f766e', icon: 'heart-pulse' };
    }
    if (r.includes('RECEPCION')) {
      return { bg: '#fffbeb', border: '#fde68a', text: '#b45309', icon: 'clipboard-list' };
    }
    return { bg: '#f1f5f9', border: '#cbd5e1', text: '#475569', icon: 'account' };
  };

  if (!cargando && !esAdministrador) {
    return (
      <View style={styles.accessDeniedWrapper}>
        <StatusBar style="light" backgroundColor="#0047a6" />
        <View style={styles.accessDeniedCard}>
          <View style={styles.accessDeniedIconBox}>
            <Feather name="shield-off" size={44} color="#dc2626" />
          </View>
          <Text style={styles.accessDeniedTitle}>Acceso Restringido</Text>
          <Text style={styles.accessDeniedDesc}>
            El módulo de administración de usuarios está reservado exclusivamente para Administradores de la clínica.
          </Text>
          <TouchableOpacity
            style={styles.btnVolver}
            onPress={() => navigation.navigate('Home')}
            activeOpacity={0.8}
          >
            <Feather name="arrow-left" size={16} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.btnVolverText}>Volver al Inicio</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const renderItem = ({ item }) => {
    const rolNombre = obtenerNombreRol(item);
    const roleStyle = getRoleStyle(rolNombre);
    const esActivo = item.activo !== false;
    const nombreCompleto = `${item.nombres || ''} ${item.apellidos || ''}`.trim() || 'Usuario';

    return (
      <TouchableOpacity
        style={styles.userCard}
        className="user-card"
        activeOpacity={0.8}
        onPress={() => setUsuarioSeleccionado(item)}
      >
        <View style={styles.cardMainRow}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {obtenerIniciales(item.nombres, item.apellidos)}
              </Text>
            </View>
            <View style={[styles.statusDotCorner, { backgroundColor: esActivo ? '#10b981' : '#ef4444' }]} />
          </View>

          <View style={styles.userInfoCol}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {nombreCompleto}
              </Text>
            </View>

            <View style={styles.badgesRow}>
              <View style={[styles.roleBadge, { backgroundColor: roleStyle.bg, borderColor: roleStyle.border }]}>
                <MaterialCommunityIcons name={roleStyle.icon} size={12} color={roleStyle.text} style={{ marginRight: 4 }} />
                <Text style={[styles.roleBadgeText, { color: roleStyle.text }]}>
                  {rolNombre}
                </Text>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  esActivo ? styles.badgeSuccess : styles.badgeDanger
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: esActivo ? '#059669' : '#dc2626' }]} />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: esActivo ? '#059669' : '#dc2626' }
                  ]}
                >
                  {esActivo ? 'Activo' : 'Inactivo'}
                </Text>
              </View>
            </View>

            {item.telefono ? (
              <View style={styles.metaRow}>
                <Feather name="phone" size={11} color="#64748b" style={{ marginRight: 4 }} />
                <Text style={styles.metaText}>{item.telefono}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.actionCol}>
            <View style={styles.chevronCircle}>
              <Feather name="chevron-right" size={16} color="#0047a6" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.listHeaderComponent}>
      <View style={styles.resultsInfoRow}>
        <View style={styles.resultsCountBadge}>
          <Feather name="users" size={13} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{usuariosFiltrados.length}</Text>{' '}
            {usuariosFiltrados.length === 1 ? 'usuario registrado' : 'usuarios registrados'}
          </Text>
        </View>

        {(filtroRol || filtroEstado) && (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => {
              setFiltroRol('');
              setFiltroEstado('');
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterChipText}>
              {filtroRol || (filtroEstado === 'ACTIVO' ? 'Activos' : 'Inactivos')}
            </Text>
            <Feather name="x" size={12} color="#0047a6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rolesPillsScroll}
      >
        <TouchableOpacity
          style={[styles.rolePill, !filtroRol && styles.rolePillActive]}
          onPress={() => setFiltroRol('')}
          activeOpacity={0.75}
        >
          <Text style={[styles.rolePillText, !filtroRol && styles.rolePillTextActive]}>
            Todos los roles
          </Text>
        </TouchableOpacity>

        {roles.map((rol) => {
          const isSelected = filtroRol === rol.nombre;
          return (
            <TouchableOpacity
              key={rol.id_rol}
              style={[styles.rolePill, isSelected && styles.rolePillActive]}
              onPress={() => setFiltroRol(isSelected ? '' : rol.nombre)}
              activeOpacity={0.75}
            >
              <Text style={[styles.rolePillText, isSelected && styles.rolePillTextActive]}>
                {rol.nombre}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* Hero Header con Safe Area condicional por plataforma */}
      <View
        style={[
          styles.heroSection,
          { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
        ]}
      >
        <View style={styles.heroGlowWide} pointerEvents="none" />
        <View style={styles.heroGlowRight} pointerEvents="none" />

        <View style={styles.heroContent}>
          <View style={styles.heroTitleContainer}>
            <View style={styles.heroBadgeRow}>
              <MaterialCommunityIcons name="shield-account-outline" size={13} color="#93c5fd" style={{ marginRight: 6 }} />
              <Text style={styles.heroSubtitle}>ADMINISTRACIÓN CLÍNICA</Text>
            </View>
            <Text style={styles.heroTitle}>Usuarios del Sistema</Text>
            <Text style={styles.heroDescription}>Gestión de personal médico, administrativo y accesos</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <TouchableOpacity
              style={[
                styles.metricChip,
                !filtroEstado && !filtroRol && styles.metricChipActive
              ]}
              activeOpacity={0.8}
              onPress={() => {
                setFiltroEstado('');
                setFiltroRol('');
              }}
            >
              <Text style={[styles.metricChipCount, !filtroEstado && !filtroRol && styles.metricChipCountActive]}>
                {totalUsuarios}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && !filtroRol && styles.metricChipLabelActive]}>
                Todos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'ACTIVO' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'ACTIVO' ? '' : 'ACTIVO')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#10b981' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'ACTIVO' && styles.metricChipCountActive]}>
                {usuariosActivos}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'ACTIVO' && styles.metricChipLabelActive]}>
                Activos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'INACTIVO' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'INACTIVO' ? '' : 'INACTIVO')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#ef4444' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'INACTIVO' && styles.metricChipCountActive]}>
                {usuariosInactivos}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'INACTIVO' && styles.metricChipLabelActive]}>
                Inactivos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroRol === 'ESPECIALISTA' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroRol(filtroRol === 'ESPECIALISTA' ? '' : 'ESPECIALISTA')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#06b6d4' }]} />
              <Text style={[styles.metricChipCount, filtroRol === 'ESPECIALISTA' && styles.metricChipCountActive]}>
                {especialistas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroRol === 'ESPECIALISTA' && styles.metricChipLabelActive]}>
                Especialistas
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <View style={styles.heroWaveWrapper}>
          <Svg
            width="100%"
            height={20}
            viewBox="0 0 500 50"
            preserveAspectRatio="none"
          >
            <Path
              d="M0,0 C150,45 350,-25 500,20 L500,50 L0,50 Z"
              fill="#f8fafc"
            />
          </Svg>
        </View>
      </View>

      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar usuario por nombre, rol o teléfono..."
            value={busqueda}
            onChangeText={setBusqueda}
            placeholderTextColor="#94a3b8"
            returnKeyType="search"
            autoCorrect={false}
          />
          {busqueda.length > 0 && (
            <TouchableOpacity
              onPress={() => setBusqueda('')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="x" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {cargando && !refrescando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando usuarios del sistema...</Text>
        </View>
      ) : usuariosFiltrados.length === 0 ? (
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <Feather name="users" size={44} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>No se encontraron usuarios</Text>
          <Text style={styles.emptySubtitle}>
            Prueba ajustando el texto de búsqueda o los filtros seleccionados.
          </Text>

          {(busqueda.length > 0 || filtroRol || filtroEstado) && (
            <TouchableOpacity
              style={styles.btnClearFilters}
              onPress={() => {
                setBusqueda('');
                setFiltroRol('');
                setFiltroEstado('');
              }}
              activeOpacity={0.8}
            >
              <Feather name="refresh-cw" size={14} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.btnClearFiltersText}>Restablecer filtros</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={usuariosFiltrados}
          keyExtractor={(item) => item.id_usuario.toString()}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[
            styles.listContainer,
            { paddingBottom: 90 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={onRefresh}
              colors={['#0047a6']}
              tintColor="#0047a6"
            />
          }
        />
      )}

      <TouchableOpacity
        style={[styles.fab, { bottom: Math.max(insets.bottom, 10) + 14 }]}
        activeOpacity={0.85}
        onPress={() => setFormVisible(true)}
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </TouchableOpacity>

      <UsuarioFormModal
        visible={formVisible}
        usuario={null}
        onClose={() => setFormVisible(false)}
        onSaved={cargarDatos}
      />

      {usuarioSeleccionado && (
        <UsuarioDetalleModal
          visible={Boolean(usuarioSeleccionado)}
          usuario={usuarioSeleccionado}
          onClose={() => setUsuarioSeleccionado(null)}
          onStateChanged={async () => {
            const nuevos = await cargarDatos();
            if (nuevos && usuarioSeleccionado) {
              const actualizado = nuevos.find((u) => u.id_usuario === usuarioSeleccionado.id_usuario);
              if (actualizado) {
                setUsuarioSeleccionado(actualizado);
              }
            }
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // Hero Section (sin paddingTop fijo; viene de insets en JSX)
  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 0,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -50,
    left: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    top: 10,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(96, 165, 250, 0.15)',
  },
  heroContent: {
    paddingHorizontal: 16,
    zIndex: 1,
    paddingTop: 4,
  },
  heroTitleContainer: {
    marginBottom: 10,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  heroSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#93c5fd',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  heroDescription: {
    fontSize: 13,
    color: '#dbeafe',
    marginTop: 2,
  },
  chipsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    gap: 8,
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  metricChipActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  statusDotCore: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  metricChipCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    marginRight: 4,
  },
  metricChipCountActive: {
    color: '#0047a6',
  },
  metricChipLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#dbeafe',
  },
  metricChipLabelActive: {
    color: '#0047a6',
    fontWeight: '800',
  },
  heroWaveWrapper: {
    width: '100%',
    overflow: 'hidden',
    marginTop: 0,
  },

  searchBarContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#f8fafc',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 0,
  },

  listHeaderComponent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
  },
  resultsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  resultsCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultsCountText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  resultsCountBold: {
    fontWeight: '800',
    color: '#0047a6',
  },
  activeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  activeFilterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },

  rolesPillsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 8,
  },
  rolePill: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  rolePillActive: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  rolePillTextActive: {
    color: '#ffffff',
  },

  listContainer: {},
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 6,
      },
      android: {
        elevation: 6,
      },
    }),
  },

  userCard: {
    backgroundColor: '#ffffff',
    width: 'calc(100% - 32px)',
    maxWidth: 1100,
    alignSelf: 'center',
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardMainRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  statusDotCorner: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  userInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  badgeDanger: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  metaText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  actionCol: {
    paddingLeft: 8,
  },
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  btnClearFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnClearFiltersText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },

  // Acceso Denegado
  accessDeniedWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  accessDeniedCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: '#fecaca',
    ...Platform.select({
      ios: {
        shadowColor: '#dc2626',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  accessDeniedIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  accessDeniedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#991b1b',
    marginBottom: 8,
  },
  accessDeniedDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  btnVolver: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnVolverText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },
});