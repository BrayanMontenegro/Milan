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
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { useFocusEffect } from '@web/navigation-hooks';
import { supabase } from '../../database/supabase';
import EspecialidadModal from '../../components/especialidades/EspecialidadModal';
import EspecialidadDetalleModal from '../../components/especialidades/EspecialidadDetalleModal';

const normalizarTexto = (texto) => {
  if (!texto) return '';
  return texto
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export default function EspecialidadesScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [especialidades, setEspecialidades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [modalEspecialidadVisible, setModalEspecialidadVisible] = useState(false);
  const [modalDetalleVisible, setModalDetalleVisible] = useState(false);
  const [especialidadSeleccionada, setEspecialidadSeleccionada] = useState(null);

  const cargarEspecialidades = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('especialidades')
        .select(`
          id_especialidad,
          nombre,
          descripcion,
          activo,
          created_at,
          updated_at
        `)
        .order('nombre', { ascending: true });

      if (error) throw error;

      setEspecialidades(data || []);
    } catch (error) {
      console.error("Error cargando especialidades:", error);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    cargarEspecialidades();
  }, [cargarEspecialidades]);

  useFocusEffect(
    useCallback(() => {
      cargarEspecialidades();
    }, [cargarEspecialidades])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarEspecialidades();
  };

  const especialidadesFiltradas = useMemo(() => {
    const termino = normalizarTexto(busqueda);

    return especialidades.filter((esp) => {
      const nombreNorm = normalizarTexto(esp.nombre || '');
      const descNorm = normalizarTexto(esp.descripcion || '');

      const coincideBusqueda =
        !termino ||
        nombreNorm.includes(termino) ||
        descNorm.includes(termino);

      const coincideEstado =
        !filtroEstado ||
        (filtroEstado === 'Activo' && esp.activo) ||
        (filtroEstado === 'Inactivo' && !esp.activo);

      return coincideBusqueda && coincideEstado;
    });
  }, [especialidades, busqueda, filtroEstado]);

  const totalEspecialidades = especialidades.length;
  const especialidadesActivas = especialidades.filter((e) => e.activo === true).length;
  const especialidadesInactivas = especialidades.filter((e) => e.activo === false).length;

  const obtenerIniciales = (nombre) => {
    if (!nombre) return 'ES';
    const partes = nombre.trim().split(' ');
    if (partes.length >= 2) {
      return (partes[0][0] + partes[1][0]).toUpperCase();
    }
    return nombre.substring(0, 2).toUpperCase();
  };

  const renderItem = ({ item }) => {
    const esActiva = item.activo !== false;

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.8}
        onPress={() => {
          setEspecialidadSeleccionada(item);
          setModalDetalleVisible(true);
        }}
      >
        <View style={styles.cardMainRow}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>
                {obtenerIniciales(item.nombre)}
              </Text>
            </View>
            <View style={[styles.statusDotCorner, { backgroundColor: esActiva ? '#10b981' : '#ef4444' }]} />
          </View>

          <View style={styles.infoCol}>
            <View style={styles.titleRow}>
              <Text style={styles.especialidadTitle} numberOfLines={1}>
                {item.nombre}
              </Text>
            </View>

            <Text style={styles.especialidadDesc} numberOfLines={2}>
              {item.descripcion || 'Sin descripción registrada'}
            </Text>

            <View style={styles.statusBadgesRow}>
              <View
                style={[
                  styles.statusBadge,
                  esActiva ? styles.badgeSuccess : styles.badgeDanger
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: esActiva ? '#059669' : '#dc2626' }]} />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: esActiva ? '#059669' : '#dc2626' }
                  ]}
                >
                  {esActiva ? 'Activa' : 'Inactiva'}
                </Text>
              </View>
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
          <MaterialCommunityIcons name="stethoscope" size={13} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{especialidadesFiltradas.length}</Text>{' '}
            {especialidadesFiltradas.length === 1 ? 'especialidad registrada' : 'especialidades registradas'}
          </Text>
        </View>

        {filtroEstado ? (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setFiltroEstado('')}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterChipText}>
              {filtroEstado === 'Activo' ? 'Activas' : 'Inactivas'}
            </Text>
            <Feather name="x" size={12} color="#0047a6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        ) : null}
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
              <MaterialCommunityIcons name="stethoscope" size={13} color="#93c5fd" style={{ marginRight: 6 }} />
              <Text style={styles.heroSubtitle}>CATÁLOGO MÉDICO</Text>
            </View>
            <Text style={styles.heroTitle}>Especialidades</Text>
            <Text style={styles.heroDescription}>Gestión de ramas y áreas médicas de la clínica</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <TouchableOpacity
              style={[
                styles.metricChip,
                !filtroEstado && styles.metricChipActive
              ]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado('')}
            >
              <Text style={[styles.metricChipCount, !filtroEstado && styles.metricChipCountActive]}>
                {totalEspecialidades}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && styles.metricChipLabelActive]}>
                Todas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'Activo' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'Activo' ? '' : 'Activo')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#10b981' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'Activo' && styles.metricChipCountActive]}>
                {especialidadesActivas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'Activo' && styles.metricChipLabelActive]}>
                Activas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'Inactivo' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'Inactivo' ? '' : 'Inactivo')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#ef4444' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'Inactivo' && styles.metricChipCountActive]}>
                {especialidadesInactivas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'Inactivo' && styles.metricChipLabelActive]}>
                Inactivas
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
            placeholder="Buscar especialidad por nombre o descripción..."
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
          <Text style={styles.loadingText}>Cargando especialidades médicas...</Text>
        </View>
      ) : especialidadesFiltradas.length === 0 ? (
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <MaterialCommunityIcons name="stethoscope" size={44} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>No se encontraron especialidades</Text>
          <Text style={styles.emptySubtitle}>
            Prueba ajustando el texto de búsqueda o el filtro de estado.
          </Text>

          {(busqueda.length > 0 || filtroEstado) && (
            <TouchableOpacity
              style={styles.btnClearFilters}
              onPress={() => {
                setBusqueda('');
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
          data={especialidadesFiltradas}
          keyExtractor={(item) => item.id_especialidad.toString()}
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
        onPress={() => {
          setEspecialidadSeleccionada(null);
          setModalEspecialidadVisible(true);
        }}
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </TouchableOpacity>

      <EspecialidadDetalleModal
        visible={modalDetalleVisible}
        especialidadId={especialidadSeleccionada?.id_especialidad}
        onClose={() => setModalDetalleVisible(false)}
        onStateChanged={cargarEspecialidades}
      />

      <EspecialidadModal
        visible={modalEspecialidadVisible}
        especialidad={especialidadSeleccionada}
        onClose={() => {
          setModalEspecialidadVisible(false);
          setEspecialidadSeleccionada(null);
        }}
        onSaved={cargarEspecialidades}
      />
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

  listContainer: {},

  cardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginHorizontal: 16,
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
    fontSize: 15,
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
  infoCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  especialidadTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  especialidadDesc: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 6,
    lineHeight: 16,
  },
  statusBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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