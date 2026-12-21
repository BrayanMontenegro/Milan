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
import ExpedienteModal from '../../components/expedientes/ExpedienteModal';
import ExpedienteDetalleModal from '../../components/expedientes/ExpedienteDetalleModal';

const normalizarTexto = (texto) => {
  if (!texto) return '';
  return texto
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export default function ExpedientesScreen() {
  const insets = useSafeAreaInsets();

  const [pacientes, setPacientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('todos');

  const [pacienteSeleccionadoDetalle, setPacienteSeleccionadoDetalle] = useState(null);
  const [pacienteSeleccionadoForm, setPacienteSeleccionadoForm] = useState(null);

  const cargarDatos = useCallback(async () => {
    try {
      const [pacientesResp, expedientesResp] = await Promise.all([
        supabase
          .from('pacientes')
          .select(`
            id_paciente,
            codigo_expediente,
            nombres,
            apellidos,
            fecha_nacimiento,
            sexo,
            telefono,
            correo,
            direccion,
            procedencia,
            ocupacion,
            estado_civil,
            es_menor_edad,
            nombre_tutor,
            parentesco_tutor,
            telefono_tutor,
            activo
          `)
          .eq('activo', true)
          .order('apellidos', { ascending: true }),

        supabase
          .from('expedientes')
          .select(`
            id_expediente,
            id_paciente,
            grupo_sanguineo,
            alergias,
            medicamentos_actuales,
            enfermedades_cronicas,
            antecedentes_importantes,
            observaciones,
            created_at,
            updated_at
          `),
      ]);

      if (pacientesResp.error) throw pacientesResp.error;
      if (expedientesResp.error) throw expedientesResp.error;

      const expedientesPorPaciente = new Map(
        (expedientesResp.data || []).map((exp) => [exp.id_paciente, exp])
      );

      const lista = (pacientesResp.data || []).map((paciente) => ({
        ...paciente,
        expediente: expedientesPorPaciente.get(paciente.id_paciente) || null,
      }));

      setPacientes(lista);
    } catch (error) {
      console.error('Error cargando expedientes y pacientes:', error);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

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

  const pacientesFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return pacientes.filter((p) => {
      const nombreCompleto = normalizarTexto(`${p.nombres || ''} ${p.apellidos || ''}`);
      const codigoExp = normalizarTexto(p.codigo_expediente || '');
      const telefono = normalizarTexto(p.telefono || '');
      const procedencia = normalizarTexto(p.procedencia || '');

      const coincideBusqueda =
        !termino ||
        nombreCompleto.includes(termino) ||
        codigoExp.includes(termino) ||
        telefono.includes(termino) ||
        procedencia.includes(termino);

      const coincideEstado =
        estadoFiltro === 'todos' ||
        (estadoFiltro === 'con' && Boolean(p.expediente)) ||
        (estadoFiltro === 'sin' && !p.expediente);

      return coincideBusqueda && coincideEstado;
    });
  }, [pacientes, busqueda, estadoFiltro]);

  const estadisticas = useMemo(() => {
    const total = pacientes.length;
    const registrados = pacientes.filter((p) => Boolean(p.expediente)).length;
    return {
      total,
      registrados,
      pendientes: total - registrados,
    };
  }, [pacientes]);

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'P';
  };

  const abrirDetalle = (paciente) => {
    setPacienteSeleccionadoDetalle(paciente);
  };

  const renderItem = ({ item }) => {
    const tieneExpediente = Boolean(item.expediente);
    const grupoSanguineo = item.expediente?.grupo_sanguineo;
    const nombreCompleto = `${item.nombres || ''} ${item.apellidos || ''}`.trim() || 'Paciente';

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.8}
        onPress={() => abrirDetalle(item)}
      >
        <View style={styles.cardMainArea}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {obtenerIniciales(item.nombres, item.apellidos)}
              </Text>
            </View>
            {tieneExpediente && (
              <View style={styles.registeredDotBadge}>
                <Feather name="check" size={10} color="#ffffff" />
              </View>
            )}
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName} numberOfLines={1}>
                {nombreCompleto}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.codeBadge}>
                <Feather name="folder" size={11} color="#0047a6" style={{ marginRight: 4 }} />
                <Text style={styles.codeText}>Exp: {item.codigo_expediente || 'S/N'}</Text>
              </View>

              {item.telefono ? (
                <View style={styles.phoneBadge}>
                  <Feather name="phone" size={11} color="#64748b" style={{ marginRight: 4 }} />
                  <Text style={styles.phoneText}>{item.telefono}</Text>
                </View>
              ) : null}

              {item.procedencia ? (
                <View style={styles.locationBadge}>
                  <Feather name="map-pin" size={11} color="#64748b" style={{ marginRight: 4 }} />
                  <Text style={styles.locationText} numberOfLines={1}>{item.procedencia}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.statusBadgesRow}>
              <View
                style={[
                  styles.statusBadge,
                  tieneExpediente ? styles.badgeSuccess : styles.badgeWarning
                ]}
              >
                <Feather
                  name={tieneExpediente ? 'check-circle' : 'alert-circle'}
                  size={12}
                  color={tieneExpediente ? '#059669' : '#b45309'}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: tieneExpediente ? '#059669' : '#b45309' }
                  ]}
                >
                  {tieneExpediente ? 'Con ficha médica' : 'Sin ficha médica'}
                </Text>
              </View>

              {grupoSanguineo ? (
                <View style={styles.bloodBadge}>
                  <MaterialCommunityIcons name="water" size={13} color="#dc2626" style={{ marginRight: 2 }} />
                  <Text style={styles.bloodBadgeText}>{grupoSanguineo}</Text>
                </View>
              ) : null}
            </View>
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
          <Feather name="folder" size={13} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{pacientesFiltrados.length}</Text>{' '}
            {pacientesFiltrados.length === 1 ? 'paciente registrado' : 'pacientes registrados'}
          </Text>
        </View>

        {estadoFiltro !== 'todos' && (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setEstadoFiltro('todos')}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterChipText}>
              {estadoFiltro === 'con' ? 'Con Ficha' : 'Sin Ficha'}
            </Text>
            <Feather name="x" size={12} color="#0047a6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        )}
      </View>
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
              <MaterialCommunityIcons name="folder-account-outline" size={13} color="#93c5fd" style={{ marginRight: 6 }} />
              <Text style={styles.heroSubtitle}>HISTORIAL MÉDICO GENERAL</Text>
            </View>
            <Text style={styles.heroTitle}>Expedientes</Text>
            <Text style={styles.heroDescription}>Gestión de fichas médicas, antecedentes e historial</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <TouchableOpacity
              style={[styles.metricChip, estadoFiltro === 'todos' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setEstadoFiltro('todos')}
            >
              <Text style={[styles.metricChipCount, estadoFiltro === 'todos' && styles.metricChipCountActive]}>
                {estadisticas.total}
              </Text>
              <Text style={[styles.metricChipLabel, estadoFiltro === 'todos' && styles.metricChipLabelActive]}>
                Todos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, estadoFiltro === 'con' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setEstadoFiltro(estadoFiltro === 'con' ? 'todos' : 'con')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#10b981' }]} />
              <Text style={[styles.metricChipCount, estadoFiltro === 'con' && styles.metricChipCountActive]}>
                {estadisticas.registrados}
              </Text>
              <Text style={[styles.metricChipLabel, estadoFiltro === 'con' && styles.metricChipLabelActive]}>
                Con Ficha
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, estadoFiltro === 'sin' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setEstadoFiltro(estadoFiltro === 'sin' ? 'todos' : 'sin')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#f59e0b' }]} />
              <Text style={[styles.metricChipCount, estadoFiltro === 'sin' && styles.metricChipCountActive]}>
                {estadisticas.pendientes}
              </Text>
              <Text style={[styles.metricChipLabel, estadoFiltro === 'sin' && styles.metricChipLabelActive]}>
                Pendientes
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
            placeholder="Buscar por nombre, expediente, teléfono o procedencia..."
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
          <Text style={styles.loadingText}>Cargando expedientes médicos...</Text>
        </View>
      ) : pacientesFiltrados.length === 0 ? (
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <MaterialCommunityIcons name="folder-account-outline" size={48} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>No se encontraron expedientes</Text>
          <Text style={styles.emptySubtitle}>
            Prueba ajustando el texto de búsqueda o el filtro de estado.
          </Text>

          {(busqueda.length > 0 || estadoFiltro !== 'todos') && (
            <TouchableOpacity
              style={styles.btnClearFilters}
              onPress={() => {
                setBusqueda('');
                setEstadoFiltro('todos');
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
          data={pacientesFiltrados}
          keyExtractor={(item) => item.id_paciente.toString()}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[
            styles.listContainer,
            { paddingBottom: 30 + Math.max(insets.bottom, 10) },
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

      {pacienteSeleccionadoForm && (
        <ExpedienteModal
          visible={Boolean(pacienteSeleccionadoForm)}
          paciente={pacienteSeleccionadoForm}
          onClose={() => setPacienteSeleccionadoForm(null)}
          onSaved={cargarDatos}
        />
      )}

      {pacienteSeleccionadoDetalle && (
        <ExpedienteDetalleModal
          visible={Boolean(pacienteSeleccionadoDetalle)}
          paciente={pacienteSeleccionadoDetalle}
          onClose={() => setPacienteSeleccionadoDetalle(null)}
          onActualizado={cargarDatos}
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

  // Search Bar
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

  // Header del FlatList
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

  // Lista
  listContainer: {},

  // Tarjeta de Paciente
  cardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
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
  cardMainArea: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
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
  registeredDotBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  cardInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  patientName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  phoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 120,
  },
  locationText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  statusBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  badgeWarning: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bloodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  bloodBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#dc2626',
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

  // Centrados / Vacíos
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
});