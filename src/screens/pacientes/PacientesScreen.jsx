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
  Modal,
  Platform,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { useFocusEffect } from '@web/navigation-hooks';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, Ionicons, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import PacienteDetalleModal from '../../components/pacientes/PacienteDetalleModal';
import PacienteFormModal from '../../components/pacientes/PacienteFormModal';

export default function PacientesScreen({ navigation }) {
  const { perfil } = useAuth();
  const insets = useSafeAreaInsets();

  const nombreRol = (perfil?.roles?.nombre || '').toUpperCase();
  const esEnfermeria = nombreRol === 'ENFERMERIA';

  const [pacientes, setPacientes] = useState([]);
  const [pacientesFiltrados, setPacientesFiltrados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroProcedencia, setFiltroProcedencia] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroMenor, setFiltroMenor] = useState(false);

  const [procedenciasDisponibles, setProcedenciasDisponibles] = useState([]);

  const [modalVisible, setModalVisible] = useState(null);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);
  const [modalFormVisible, setModalFormVisible] = useState(false);

  const cargarPacientes = async () => {
    try {
      const { data, error } = await supabase
        .from('pacientes')
        .select(`
          id_paciente,
          codigo_expediente,
          nombres,
          apellidos,
          telefono,
          activo,
          es_menor_edad,
          procedencia
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error("Error cargando pacientes:", error);
        return;
      }

      const list = data || [];
      setPacientes(list);

      const procedencias = [...new Set(list.map(p => p.procedencia).filter(Boolean))].sort();
      setProcedenciasDisponibles(procedencias);

    } catch (error) {
      console.error("Error:", error);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useEffect(() => {
    cargarPacientes();
  }, []);

  useEffect(() => {
    let resultado = pacientes;

    if (busqueda.trim()) {
      const textoMin = busqueda.toLowerCase();
      resultado = resultado.filter(p =>
        (p.nombres && p.nombres.toLowerCase().includes(textoMin)) ||
        (p.apellidos && p.apellidos.toLowerCase().includes(textoMin)) ||
        (p.codigo_expediente && p.codigo_expediente.toLowerCase().includes(textoMin))
      );
    }

    if (filtroProcedencia) {
      resultado = resultado.filter(p => p.procedencia === filtroProcedencia);
    }

    if (filtroEstado === 'Activo') {
      resultado = resultado.filter(p => p.activo === true);
    } else if (filtroEstado === 'Inactivo') {
      resultado = resultado.filter(p => p.activo === false);
    }

    if (filtroMenor) {
      resultado = resultado.filter(p => p.es_menor_edad === true);
    }

    setPacientesFiltrados(resultado);
  }, [busqueda, filtroProcedencia, filtroEstado, filtroMenor, pacientes]);

  const onRefresh = () => {
    setRefrescando(true);
    cargarPacientes();
  };

  const totalPacientes = pacientes.length;
  const pacientesActivos = pacientes.filter(p => p.activo === true).length;
  const pacientesInactivos = pacientes.filter(p => p.activo === false).length;
  const menoresEdad = pacientes.filter(p => p.es_menor_edad === true).length;

  const hayFiltrosActivos = !!busqueda.trim() || !!filtroProcedencia || !!filtroEstado || !!filtroMenor;

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroProcedencia('');
    setFiltroEstado('');
    setFiltroMenor(false);
  };

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'P';
  };

  const renderItem = ({ item }) => {
    const iniciales = obtenerIniciales(item.nombres, item.apellidos);
    const estaActivo = item.activo !== false;

    return (
      <TouchableOpacity
        style={styles.pacienteCard}
        activeOpacity={0.88}
        onPress={() => setPacienteSeleccionado(item.id_paciente)}
      >
        <View style={styles.cardMainRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{iniciales}</Text>
          </View>

          <View style={styles.pacienteInfoContainer}>
            <View style={styles.nombreYEstadoRow}>
              <Text style={styles.pacienteNombre} numberOfLines={1}>
                {item.nombres} {item.apellidos}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: estaActivo ? '#ecfdf5' : '#fef2f2' }]}>
                <View style={[styles.statusDot, { backgroundColor: estaActivo ? '#059669' : '#dc2626' }]} />
                <Text style={[styles.statusText, { color: estaActivo ? '#059669' : '#dc2626' }]}>
                  {estaActivo ? 'Activo' : 'Inactivo'}
                </Text>
              </View>
            </View>

            <View style={styles.badgesRow}>
              <View style={styles.expedienteBadge}>
                <Feather name="file-text" size={11} color="#0047a6" style={{ marginRight: 4 }} />
                <Text style={styles.expedienteBadgeText}>{item.codigo_expediente || 'S/E'}</Text>
              </View>

              {item.es_menor_edad && (
                <View style={styles.menorBadge}>
                  <Ionicons name="body" size={11} color="#b45309" style={{ marginRight: 3 }} />
                  <Text style={styles.menorBadgeText}>Menor de edad</Text>
                </View>
              )}
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Feather name="phone" size={11} color="#64748b" style={{ marginRight: 4 }} />
                <Text style={styles.metaItemText}>{item.telefono || 'Sin teléfono'}</Text>
              </View>

              {item.procedencia ? (
                <View style={styles.metaItem}>
                  <Feather name="map-pin" size={11} color="#64748b" style={{ marginRight: 4 }} />
                  <Text style={styles.metaItemText} numberOfLines={1}>{item.procedencia}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.chevronContainer}>
            <Feather name="chevron-right" size={18} color="#94a3b8" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* ========================================================
          1. HERO HEADER AZUL
          ✅ iOS: insets.top + 4 (status bar transparente)
          ✅ Android: paddingTop fijo 12 (status bar ya reserva
             espacio por translucent:false en app.json)
          ======================================================== */}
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
            <Text style={styles.heroSubtitle}>Directorio Clínico</Text>
            <Text style={styles.heroTitle}>Gestión de Pacientes</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.metricsScrollView}
          >
            <TouchableOpacity
              style={[
                styles.metricChip,
                (!filtroEstado && !filtroMenor) && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => {
                setFiltroEstado('');
                setFiltroMenor(false);
              }}
            >
              <Feather
                name="users"
                size={13}
                color={(!filtroEstado && !filtroMenor) ? "#0047a6" : "#bae6fd"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, (!filtroEstado && !filtroMenor) && styles.metricChipCountActive]}>
                {totalPacientes}
              </Text>
              <Text style={[styles.metricChipLabel, (!filtroEstado && !filtroMenor) && styles.metricChipLabelActive]}>
                Total
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricChip,
                (filtroEstado === 'Activo' && !filtroMenor) && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => {
                setFiltroMenor(false);
                setFiltroEstado(filtroEstado === 'Activo' ? '' : 'Activo');
              }}
            >
              <Feather
                name="user-check"
                size={13}
                color={(filtroEstado === 'Activo' && !filtroMenor) ? "#059669" : "#86efac"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, (filtroEstado === 'Activo' && !filtroMenor) && styles.metricChipCountActive]}>
                {pacientesActivos}
              </Text>
              <Text style={[styles.metricChipLabel, (filtroEstado === 'Activo' && !filtroMenor) && styles.metricChipLabelActive]}>
                Activos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricChip,
                filtroMenor && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => {
                if (filtroMenor) {
                  setFiltroMenor(false);
                } else {
                  setFiltroMenor(true);
                  setFiltroEstado('');
                }
              }}
            >
              <MaterialCommunityIcons
                name="face-man-profile"
                size={14}
                color={filtroMenor ? "#d97706" : "#fde047"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, filtroMenor && styles.metricChipCountActive]}>
                {menoresEdad}
              </Text>
              <Text style={[styles.metricChipLabel, filtroMenor && styles.metricChipLabelActive]}>
                Menores
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricChip,
                (filtroEstado === 'Inactivo' && !filtroMenor) && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => {
                setFiltroMenor(false);
                setFiltroEstado(filtroEstado === 'Inactivo' ? '' : 'Inactivo');
              }}
            >
              <Feather
                name="user-x"
                size={13}
                color={(filtroEstado === 'Inactivo' && !filtroMenor) ? "#dc2626" : "#fca5a5"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, (filtroEstado === 'Inactivo' && !filtroMenor) && styles.metricChipCountActive]}>
                {pacientesInactivos}
              </Text>
              <Text style={[styles.metricChipLabel, (filtroEstado === 'Inactivo' && !filtroMenor) && styles.metricChipLabelActive]}>
                Inactivos
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <View style={styles.heroWaveWrapper}>
          <Svg width="100%" height={24} viewBox="0 0 400 24" preserveAspectRatio="none">
            <Path
              fill="#f8fafc"
              d="M 0,12 C 110,4 230,24 400,14 L 400,24 L 0,24 Z"
            />
          </Svg>
        </View>
      </View>

      {/* CONTENIDO PRINCIPAL */}
      <View style={styles.mainContainer}>
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre o expediente..."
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

        <View style={styles.filterBarRow}>
          <TouchableOpacity
            style={[styles.filterChipBtn, filtroProcedencia && styles.filterChipBtnActive]}
            activeOpacity={0.8}
            onPress={() => setModalVisible('procedencia')}
          >
            <Feather
              name="map-pin"
              size={12}
              color={filtroProcedencia ? "#0047a6" : "#64748b"}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[styles.filterChipText, filtroProcedencia && styles.filterChipTextActive]}
              numberOfLines={1}
            >
              {filtroProcedencia ? filtroProcedencia : "Procedencia"}
            </Text>
            <Feather
              name="chevron-down"
              size={12}
              color={filtroProcedencia ? "#0047a6" : "#94a3b8"}
              style={{ marginLeft: 3 }}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChipBtn, filtroEstado && styles.filterChipBtnActive]}
            activeOpacity={0.8}
            onPress={() => setModalVisible('estado')}
          >
            <Feather
              name="activity"
              size={12}
              color={filtroEstado ? "#0047a6" : "#64748b"}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[styles.filterChipText, filtroEstado && styles.filterChipTextActive]}
            >
              {filtroEstado ? filtroEstado : "Estado"}
            </Text>
            <Feather
              name="chevron-down"
              size={12}
              color={filtroEstado ? "#0047a6" : "#94a3b8"}
              style={{ marginLeft: 3 }}
            />
          </TouchableOpacity>

          {hayFiltrosActivos && (
            <TouchableOpacity
              style={styles.resetFiltersBtn}
              onPress={limpiarFiltros}
            >
              <Feather name="refresh-ccw" size={11} color="#dc2626" style={{ marginRight: 3 }} />
              <Text style={styles.resetFiltersText}>Limpiar</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.resultsInfoRow}>
          <Text style={styles.resultsCounterText}>
            {pacientesFiltrados.length === 1
              ? '1 paciente encontrado'
              : `${pacientesFiltrados.length} pacientes encontrados`}
          </Text>
          <TouchableOpacity onPress={onRefresh} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Feather name="rotate-cw" size={13} color="#64748b" />
          </TouchableOpacity>
        </View>

        {cargando ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando directorio clínico...</Text>
          </View>
        ) : pacientesFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons name="account-search-outline" size={32} color="#94a3b8" />
            </View>
            <Text style={styles.emptyTitle}>No se encontraron pacientes</Text>
            <Text style={styles.emptySubtitle}>
              {hayFiltrosActivos
                ? 'Intente modificar los términos de búsqueda o filtros seleccionados.'
                : 'Aún no hay pacientes registrados en el sistema.'}
            </Text>
            {hayFiltrosActivos ? (
              <TouchableOpacity style={styles.emptyActionBtn} onPress={limpiarFiltros}>
                <Text style={styles.emptyActionBtnText}>Restablecer filtros</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={() => setModalFormVisible(true)}
              >
                <Feather name="plus" size={14} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.emptyActionBtnText}>Registrar primer paciente</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <FlatList
            data={pacientesFiltrados}
            keyExtractor={(item) => item.id_paciente.toString()}
            renderItem={renderItem}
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
                colors={["#0047a6"]}
                tintColor="#0047a6"
              />
            }
          />
        )}
      </View>

      {!esEnfermeria && (
        <TouchableOpacity
          style={[styles.fabButton, { bottom: Math.max(insets.bottom, 10) + 14 }]}
          activeOpacity={0.88}
          onPress={() => setModalFormVisible(true)}
        >
          <Feather name="plus" size={26} color="#ffffff" />
        </TouchableOpacity>
      )}

      <Modal visible={modalVisible === 'procedencia'} transparent={true} animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalVisible(null)}>
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />
            <Text style={styles.modalTitle}>Filtrar por Procedencia</Text>

            <TouchableOpacity
              style={styles.modalOption}
              onPress={() => { setFiltroProcedencia(''); setModalVisible(null); }}
            >
              <Text style={[styles.modalOptionText, !filtroProcedencia && styles.modalOptionActiveText]}>
                Todas las procedencias
              </Text>
              {!filtroProcedencia && <Feather name="check" size={18} color="#0047a6" />}
            </TouchableOpacity>

            <ScrollView style={{ maxHeight: 300 }}>
              {procedenciasDisponibles.map(proc => (
                <TouchableOpacity
                  key={proc}
                  style={styles.modalOption}
                  onPress={() => { setFiltroProcedencia(proc); setModalVisible(null); }}
                >
                  <Text style={[styles.modalOptionText, filtroProcedencia === proc && styles.modalOptionActiveText]}>
                    {proc}
                  </Text>
                  {filtroProcedencia === proc && <Feather name="check" size={18} color="#0047a6" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={modalVisible === 'estado'} transparent={true} animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalVisible(null)}>
          <View style={styles.modalContent}>
            <View style={styles.modalDragHandle} />
            <Text style={styles.modalTitle}>Filtrar por Estado</Text>
            {['Todos', 'Activo', 'Inactivo'].map((estado) => {
              const valorFiltro = estado === 'Todos' ? '' : estado;
              const isActive = filtroEstado === valorFiltro && !filtroMenor;
              return (
                <TouchableOpacity
                  key={estado}
                  style={styles.modalOption}
                  onPress={() => {
                    setFiltroEstado(valorFiltro);
                    setFiltroMenor(false);
                    setModalVisible(null);
                  }}
                >
                  <Text style={[styles.modalOptionText, isActive && styles.modalOptionActiveText]}>
                    {estado === 'Todos' ? 'Todos los estados' : estado === 'Activo' ? 'Activos' : 'Inactivos'}
                  </Text>
                  {isActive && <Feather name="check" size={18} color="#0047a6" />}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>

      <PacienteFormModal
        visible={modalFormVisible}
        onClose={() => setModalFormVisible(false)}
        onSaved={cargarPacientes}
      />

      <PacienteDetalleModal
        pacienteId={pacienteSeleccionado}
        visible={!!pacienteSeleccionado}
        onClose={() => setPacienteSeleccionado(null)}
        onStateChanged={cargarPacientes}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },

  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 0,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -25,
    left: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    top: 10,
    right: -35,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  heroContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 4, // ✅ NUEVO: mini-respiro del contenido del hero
  },
  heroTitleContainer: {
    marginBottom: 12,
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#bae6fd',
    fontWeight: '500',
    marginBottom: 2,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
  },
  metricsScrollView: {
    paddingVertical: 4,
    gap: 8,
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  metricChipActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
  },
  metricChipCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
    marginRight: 4,
  },
  metricChipCountActive: {
    color: '#0047a6',
  },
  metricChipLabel: {
    fontSize: 12,
    color: '#e0f2fe',
    fontWeight: '500',
  },
  metricChipLabelActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 24,
    backgroundColor: '#0047a6',
  },

  mainContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 8,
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
    marginBottom: 10,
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

  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  filterChipText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    maxWidth: 120,
  },
  filterChipTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  resetFiltersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  resetFiltersText: {
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '600',
  },
  resultsInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  resultsCounterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748b',
  },

  listContainer: {},
  pacienteCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  pacienteInfoContainer: {
    flex: 1,
  },
  nombreYEstadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pacienteNombre: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginRight: 4,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 5,
  },
  expedienteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  expedienteBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  menorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  menorBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#b45309',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaItemText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
  },
  chevronContainer: {
    paddingLeft: 6,
  },

  fabButton: {
    position: 'absolute',
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#0047a6',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },

  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyActionBtn: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyActionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 35,
    maxHeight: '80%',
  },
  modalDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 14,
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  modalOptionText: {
    fontSize: 15,
    color: '#475569',
    fontWeight: '500',
  },
  modalOptionActiveText: {
    color: '#0047a6',
    fontWeight: '800',
  },
});