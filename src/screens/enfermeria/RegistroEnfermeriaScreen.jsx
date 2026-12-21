import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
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
import DateTimePicker from '@web/date-picker';
import { supabase } from '../../database/supabase';
import RegistroEnfermeriaDetalleModal from '../../components/enfermeria/RegistroEnfermeriaDetalleModal';

export default function RegistroEnfermeriaScreen() {
  const insets = useSafeAreaInsets();

  const [registros, setRegistros] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [fechaFiltro, setFechaFiltro] = useState(null);
  const [mostrarPicker, setMostrarPicker] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [registroSeleccionado, setRegistroSeleccionado] = useState(null);

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

  const cargarRegistros = async () => {
    try {
      const { data, error } = await supabase
        .from('registros_enfermeria')
        .select(`
          id_registro_enfermeria,
          id_paciente,
          id_usuario,
          fecha_registro,
          peso,
          talla,
          temperatura,
          presion_arterial,
          frecuencia_cardiaca,
          frecuencia_respiratoria,
          saturacion_oxigeno,
          motivo_consulta,
          observaciones,
          pacientes (
            id_paciente,
            codigo_expediente,
            nombres,
            apellidos
          ),
          usuarios (
            id_usuario,
            nombres,
            apellidos
          )
        `)
        .order('fecha_registro', { ascending: false });

      if (error) {
        console.error('Error cargando registros de enfermería:', error);
        return [];
      }

      const list = data || [];
      setRegistros(list);
      return list;
    } catch (error) {
      console.error('Error inesperado:', error);
      return [];
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarRegistros();
    }, [])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarRegistros();
  };

  const registrosFiltrados = useMemo(() => {
    let filtrados = registros;

    if (fechaFiltro) {
      const yyyy = fechaFiltro.getFullYear();
      const mm = String(fechaFiltro.getMonth() + 1).padStart(2, '0');
      const dd = String(fechaFiltro.getDate()).padStart(2, '0');
      const fechaLocal = `${yyyy}-${mm}-${dd}`;

      filtrados = filtrados.filter((registro) => {
        if (!registro.fecha_registro) return false;
        return registro.fecha_registro.startsWith(fechaLocal);
      });
    }

    if (!busqueda.trim()) return filtrados;

    const texto = normalizarTexto(busqueda);

    return filtrados.filter((registro) => {
      const paciente = registro.pacientes || {};
      const usuario = registro.usuarios || {};

      const nombrePaciente = normalizarTexto(`${paciente.nombres || ''} ${paciente.apellidos || ''}`);
      const nombreUsuario = normalizarTexto(`${usuario.nombres || ''} ${usuario.apellidos || ''}`);
      const expediente = normalizarTexto(paciente.codigo_expediente || '');
      const motivo = normalizarTexto(registro.motivo_consulta || '');

      return (
        nombrePaciente.includes(texto) ||
        nombreUsuario.includes(texto) ||
        expediente.includes(texto) ||
        motivo.includes(texto)
      );
    });
  }, [registros, busqueda, fechaFiltro]);

  const formatearFechaHora = (fechaStr) => {
    if (!fechaStr) return '--/--/---- --:--';
    try {
      const fecha = new Date(fechaStr);
      return fecha.toLocaleString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return fechaStr;
    }
  };

  const formatearFechaFiltro = (fecha) => {
    if (!fecha) return '';
    try {
      return fecha.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch (e) {
      return '';
    }
  };

  const renderRegistroCard = ({ item }) => {
    const paciente = item.pacientes || {};
    const enfermera = item.usuarios || {};

    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
    const nombreEnfermera = `${enfermera.nombres || ''} ${enfermera.apellidos || ''}`.trim() || 'Personal de Enfermería';

    const iniciales = `${paciente.nombres ? paciente.nombres[0] : ''}${paciente.apellidos ? paciente.apellidos[0] : ''}`.toUpperCase() || 'P';

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.85}
        onPress={() => {
          setRegistroSeleccionado(item);
          setModalVisible(true);
        }}
      >
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
            <View style={styles.recordBadge}>
              <MaterialCommunityIcons name="clipboard-check" size={11} color="#ffffff" />
            </View>
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName} numberOfLines={1}>
                {nombrePaciente}
              </Text>
            </View>

            <View style={styles.nurseRow}>
              <MaterialCommunityIcons name="account-heart-outline" size={12} color="#0047a6" style={{ marginRight: 5 }} />
              <Text style={styles.nurseText} numberOfLines={1}>
                {nombreEnfermera}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.dateBadge}>
                <Feather name="calendar" size={11} color="#475569" style={{ marginRight: 4 }} />
                <Text style={styles.dateText}>{formatearFechaHora(item.fecha_registro)}</Text>
              </View>

              {item.presion_arterial ? (
                <View style={styles.vitalsBadge}>
                  <MaterialCommunityIcons name="gauge" size={11} color="#0047a6" style={{ marginRight: 3 }} />
                  <Text style={styles.vitalsText}>{item.presion_arterial}</Text>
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
      {fechaFiltro && (
        <View style={styles.activeFilterRow}>
          <View style={styles.activeFilterPill}>
            <Feather name="calendar" size={12} color="#0047a6" style={{ marginRight: 5 }} />
            <Text style={styles.activeFilterText}>Fecha: {formatearFechaFiltro(fechaFiltro)}</Text>
            <TouchableOpacity
              onPress={() => setFechaFiltro(null)}
              style={{ marginLeft: 6 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="x" size={13} color="#0047a6" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.resultsInfoRow}>
        <View style={styles.resultsCountBadge}>
          <MaterialCommunityIcons name="clipboard-pulse-outline" size={14} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{registrosFiltrados.length}</Text> {registrosFiltrados.length === 1 ? 'registro clínico encontrado' : 'registros clínicos encontrados'}
          </Text>
        </View>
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
              <MaterialCommunityIcons name="clipboard-pulse" size={12} color="#93c5fd" style={{ marginRight: 5 }} />
              <Text style={styles.heroSubtitle}>HISTORIAL DE SIGNOS VITALES</Text>
            </View>
            <Text style={styles.heroTitle}>Registro de Enfermería</Text>
            <Text style={styles.heroDescription}>Archivo de signos vitales tomados en clínica</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <View style={styles.heroChipActive}>
              <MaterialCommunityIcons name="clipboard-check-outline" size={13} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.heroChipTextActive}>
                {registros.length} {registros.length === 1 ? 'Registro Total' : 'Registros Totales'}
              </Text>
            </View>

            {fechaFiltro && (
              <View style={styles.heroChipFilter}>
                <Feather name="filter" size={12} color="#ffffff" style={{ marginRight: 5 }} />
                <Text style={styles.heroChipTextFilter}>Filtrado por fecha</Text>
              </View>
            )}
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

      {mostrarPicker && (
        <DateTimePicker
          value={fechaFiltro || new Date()}
          mode="date"
          display="default"
          onValueChange={(event, selectedDate) => {
            setMostrarPicker(false);
            if (selectedDate) {
              setFechaFiltro(selectedDate);
            }
          }}
          onDismiss={() => {
            setMostrarPicker(false);
          }}
        />
      )}

      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar paciente, expediente o enfermero..."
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

          <View style={styles.verticalDivider} />

          <TouchableOpacity
            onPress={() => setMostrarPicker(true)}
            style={[styles.datePickerButton, fechaFiltro && styles.datePickerButtonActive]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="calendar" size={17} color={fechaFiltro ? "#0047a6" : "#64748b"} />
          </TouchableOpacity>
        </View>
      </View>

      {cargando && !refrescando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando registros clínicos...</Text>
        </View>
      ) : registrosFiltrados.length === 0 ? (
        <View style={styles.emptyContainer}>
          {renderHeader()}
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name={busqueda || fechaFiltro ? "clipboard-search-outline" : "clipboard-text-off-outline"}
                size={46}
                color="#94a3b8"
              />
            </View>
            <Text style={styles.emptyTitle}>
              {busqueda || fechaFiltro ? 'Sin registros encontrados' : 'No hay registros'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {busqueda || fechaFiltro
                ? 'No se encontraron registros de signos vitales para los filtros seleccionados.'
                : 'Aún no se han guardado registros de toma de signos vitales.'}
            </Text>
            {(busqueda.length > 0 || fechaFiltro) && (
              <TouchableOpacity
                style={styles.emptyClearButton}
                onPress={() => {
                  setBusqueda('');
                  setFechaFiltro(null);
                }}
                activeOpacity={0.8}
              >
                <Feather name="rotate-ccw" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.emptyClearButtonText}>Restablecer filtros</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <FlatList
          data={registrosFiltrados}
          keyExtractor={(item) => item.id_registro_enfermeria.toString()}
          renderItem={renderRegistroCard}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[
            styles.listContent,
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

      <RegistroEnfermeriaDetalleModal
        visible={modalVisible}
        registro={registroSeleccionado}
        onClose={() => {
          setModalVisible(false);
          setRegistroSeleccionado(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // Hero Header (sin paddingTop fijo; viene de insets en JSX)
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
    paddingHorizontal: 20,
    zIndex: 1,
    paddingTop: 4,
  },
  heroTitleContainer: {
    marginBottom: 14,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 11,
    fontWeight: '700',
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
  heroChipActive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 3,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  heroChipTextActive: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0047a6',
  },
  heroChipFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroChipTextFilter: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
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
  verticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 8,
  },
  datePickerButton: {
    padding: 6,
    borderRadius: 8,
  },
  datePickerButtonActive: {
    backgroundColor: '#eff6ff',
  },

  // List header
  listHeaderComponent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
  },
  activeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  activeFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  activeFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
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
    fontSize: 13,
    color: '#64748b',
  },
  resultsCountBold: {
    fontWeight: '800',
    color: '#0047a6',
  },

  // Cards
  listContent: {},
  cardContainer: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 5,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ecfdf5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: -0.5,
  },
  recordBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  patientName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  nurseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  nurseText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  vitalsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  vitalsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  actionCol: {
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Estados
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 10,
  },
  emptyClearButton: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  emptyClearButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },
});