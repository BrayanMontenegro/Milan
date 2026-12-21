import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import SignosVitalesModal from '../../components/enfermeria/SignosVitalesModal';

export default function EnfermeriaScreen() {
  const { usuario } = useAuth();
  const insets = useSafeAreaInsets();

  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');

  const [citaSeleccionada, setCitaSeleccionada] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const obtenerFechaLocal = () => {
    const fecha = new Date();
    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${año}-${mes}-${dia}`;
  };

  const formatearFechaHoy = () => {
    try {
      const opciones = { weekday: 'long', day: 'numeric', month: 'long' };
      const str = new Date().toLocaleDateString('es-ES', opciones);
      return str.charAt(0).toUpperCase() + str.slice(1);
    } catch (e) {
      return 'Hoy';
    }
  };

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

  const cargarCitas = async () => {
    try {
      const hoy = obtenerFechaLocal();

      const { data, error } = await supabase
        .from('citas')
        .select(`
          id_cita,
          fecha_cita,
          hora_inicio,
          hora_fin,
          motivo,
          tipo_consulta,
          estado,
          observaciones,
          pacientes (
            id_paciente,
            codigo_expediente,
            nombres,
            apellidos,
            fecha_nacimiento,
            sexo,
            telefono
          ),
          especialistas (
            id_especialista,
            nombres,
            apellidos,
            especialidades (
              id_especialidad,
              nombre
            )
          )
        `)
        .eq('fecha_cita', hoy)
        .eq('estado', 'PROGRAMADA')
        .order('hora_inicio', { ascending: true });

      if (error) {
        console.error('Error cargando citas de enfermería:', error);
        return [];
      }

      const list = data || [];
      setCitas(list);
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
      cargarCitas();
    }, [])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarCitas();
  };

  const citasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return citas;

    const texto = normalizarTexto(busqueda);

    return citas.filter((cita) => {
      const paciente = cita.pacientes || {};
      const especialista = cita.especialistas || {};
      const especialidad = especialista.especialidades || {};

      const nombrePaciente = normalizarTexto(`${paciente.nombres || ''} ${paciente.apellidos || ''}`);
      const nombreEspecialista = normalizarTexto(`${especialista.nombres || ''} ${especialista.apellidos || ''}`);
      const expediente = normalizarTexto(paciente.codigo_expediente || '');
      const nombreEspecialidad = normalizarTexto(especialidad.nombre || '');
      const motivo = normalizarTexto(cita.motivo || '');

      return (
        nombrePaciente.includes(texto) ||
        nombreEspecialista.includes(texto) ||
        expediente.includes(texto) ||
        nombreEspecialidad.includes(texto) ||
        motivo.includes(texto)
      );
    });
  }, [citas, busqueda]);

  const formatearHora = (hora) => {
    if (!hora) return '--:--';
    const partes = hora.split(':');
    const horas = parseInt(partes[0], 10);
    const minutos = partes[1] || '00';
    const ampm = horas >= 12 ? 'PM' : 'AM';
    const horas12 = horas % 12 || 12;
    return `${horas12}:${minutos} ${ampm}`;
  };

  const renderCitaCard = ({ item }) => {
    const paciente = item.pacientes || {};
    const especialista = item.especialistas || {};
    const especialidad = especialista.especialidades || {};

    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
    const nombreEspecialista = `${especialista.nombres || ''} ${especialista.apellidos || ''}`.trim() || 'Médico';
    const nombreEspecialidad = especialidad.nombre || 'Consulta General';

    const iniciales = `${paciente.nombres ? paciente.nombres[0] : ''}${paciente.apellidos ? paciente.apellidos[0] : ''}`.toUpperCase() || 'P';

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.85}
        onPress={() => {
          setCitaSeleccionada(item);
          setModalVisible(true);
        }}
      >
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
            <View style={styles.pulseBadge}>
              <MaterialCommunityIcons name="heart-pulse" size={11} color="#ffffff" />
            </View>
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName} numberOfLines={1}>
                {nombrePaciente}
              </Text>
            </View>

            <View style={styles.doctorRow}>
              <FontAwesome5 name="user-md" size={11} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.doctorText} numberOfLines={1}>
                Dr/a. {nombreEspecialista}
                <Text style={styles.specialtySubtext}> • {nombreEspecialidad}</Text>
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.timeBadge}>
                <Feather name="clock" size={11} color="#0047a6" style={{ marginRight: 4 }} />
                <Text style={styles.timeText}>{formatearHora(item.hora_inicio)}</Text>
              </View>

              {paciente.codigo_expediente ? (
                <View style={styles.expedienteBadge}>
                  <Feather name="folder" size={11} color="#475569" style={{ marginRight: 4 }} />
                  <Text style={styles.expedienteText}>{paciente.codigo_expediente}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.actionCol}>
            <View style={styles.actionButton}>
              <MaterialCommunityIcons name="clipboard-pulse-outline" size={16} color="#0047a6" />
              <Feather name="chevron-right" size={14} color="#0047a6" style={{ marginLeft: 2 }} />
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
          <MaterialCommunityIcons name="heart-pulse" size={14} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{citasFiltradas.length}</Text> {citasFiltradas.length === 1 ? 'paciente pendiente de signos vitales' : 'pacientes pendientes de signos vitales'}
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
              <MaterialCommunityIcons name="heart-pulse" size={12} color="#93c5fd" style={{ marginRight: 5 }} />
              <Text style={styles.heroSubtitle}>CONTROL DE SIGNOS VITALES</Text>
            </View>
            <Text style={styles.heroTitle}>Enfermería</Text>
            <Text style={styles.heroDescription}>Toma y registro de signos vitales para citas de hoy</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <View style={styles.heroChipActive}>
              <View style={styles.heroChipDot} />
              <Text style={styles.heroChipTextActive}>
                {citas.length} {citas.length === 1 ? 'Pendiente Hoy' : 'Pendientes Hoy'}
              </Text>
            </View>

            <View style={styles.heroChipDate}>
              <Feather name="calendar" size={12} color="#ffffff" style={{ marginRight: 5 }} />
              <Text style={styles.heroChipTextDate}>{formatearFechaHoy()}</Text>
            </View>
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

      {/* Barra de Búsqueda fuera del FlatList */}
      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar paciente, médico o expediente..."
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

      {/* Lista de citas pendientes */}
      {cargando && !refrescando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando pacientes de hoy...</Text>
        </View>
      ) : citasFiltradas.length === 0 ? (
        <View style={styles.emptyContainer}>
          {renderHeader()}
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name={busqueda ? "clipboard-search-outline" : "heart-pulse"}
                size={46}
                color={busqueda ? "#94a3b8" : "#10b981"}
              />
            </View>
            <Text style={styles.emptyTitle}>
              {busqueda ? 'Sin coincidencias' : '¡Signos vitales al día!'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {busqueda
                ? `No encontramos pacientes con "${busqueda}". Prueba con otro nombre o expediente.`
                : 'Todas las citas de hoy cuentan con sus signos vitales registrados o aún no hay citas programadas.'}
            </Text>
            {busqueda.length > 0 && (
              <TouchableOpacity
                style={styles.emptyClearButton}
                onPress={() => setBusqueda('')}
                activeOpacity={0.8}
              >
                <Feather name="rotate-ccw" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.emptyClearButtonText}>Restablecer búsqueda</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <FlatList
          data={citasFiltradas}
          keyExtractor={(item) => item.id_cita.toString()}
          renderItem={renderCitaCard}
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

      <SignosVitalesModal
        visible={modalVisible}
        cita={citaSeleccionada}
        onClose={() => {
          setModalVisible(false);
          setCitaSeleccionada(null);
        }}
        onGuardado={() => {
          setModalVisible(false);
          setCitaSeleccionada(null);
          cargarCitas();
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
  heroChipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  heroChipTextActive: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0047a6',
  },
  heroChipDate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroChipTextDate: {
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

  // List header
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
    backgroundColor: '#e0f2fe',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#bae6fd',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0284c7',
    letterSpacing: -0.5,
  },
  pulseBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0047a6',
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
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  doctorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  specialtySubtext: {
    fontWeight: '400',
    color: '#64748b',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  expedienteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expedienteText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  actionCol: {
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f7ff',
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },

  // Estados vacío y carga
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