import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@web/navigation-hooks';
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
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import CitaDetalleModal from '../../components/citas/CitaDetalleModal';
import EditarCitaModal from '../../components/citas/EditarCitaModal';

export default function ConsultasScreen({ navigation }) {
  const { usuario, perfil } = useAuth();
  const insets = useSafeAreaInsets();

  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [idEspecialista, setIdEspecialista] = useState(null);
  const [cargandoPerfil, setCargandoPerfil] = useState(true);
  const [errorPerfil, setErrorPerfil] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [citaSeleccionada, setCitaSeleccionada] = useState(null);
  const [modalDetalleVisible, setModalDetalleVisible] = useState(false);
  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const hoyIso = new Date().toISOString().split('T')[0];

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

  // ========================================================
  // OBTENER ESPECIALISTA LOGUEADO
  // ========================================================
  const obtenerEspecialistaLogueado = async () => {
    setCargandoPerfil(true);
    setErrorPerfil(null);

    // ✅ PASO 1: validar rol ANTES de llamar a Supabase (evita warns/requests innecesarios)
    const rol = (perfil?.roles?.nombre || '').toUpperCase();
    if (rol && rol !== 'ESPECIALISTA' && rol !== 'MEDICO') {
      setErrorPerfil('Esta sección es exclusiva para especialistas.');
      setCargandoPerfil(false);
      setCargando(false);
      return null;
    }

    try {
      // ✅ PASO 2: usar primero `usuario` del contexto (ya hidratado), fallback a auth.getUser()
      let userId = usuario?.id || null;

      if (!userId) {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          // Sin sesión: NO es un error inesperado, solo salir silenciosamente
          setErrorPerfil('No hay sesión activa. Inicia sesión nuevamente.');
          return null;
        }
        userId = user.id;
      }

      // ✅ PASO 3: buscar especialista vinculado
      const { data: especialista, error: espError } = await supabase
        .from('especialistas')
        .select('id_especialista')
        .eq('id_usuario', userId)
        .maybeSingle();

      if (espError) {
        console.error('Error obteniendo especialista:', espError);
        setErrorPerfil('No se pudo cargar el perfil del especialista.');
        return null;
      }

      if (!especialista?.id_especialista) {
        // ✅ PASO 4: log informativo (no warn) porque es un caso esperado
        console.log('[ConsultasScreen] Usuario sin especialista vinculado (esperado para roles no médicos).');
        setErrorPerfil('Tu usuario no está vinculado a un especialista.');
        return null;
      }

      return especialista.id_especialista;
    } catch (error) {
      console.error('Error en obtenerEspecialistaLogueado:', error);
      setErrorPerfil('Error inesperado al cargar el perfil.');
      return null;
    } finally {
      setCargandoPerfil(false);
    }
  };

  // Re-ejecutar cuando cambie el usuario autenticado (login/logout)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const id = await obtenerEspecialistaLogueado();
      if (mounted && id) {
        setIdEspecialista(id);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [usuario?.id]);

  // ========================================================
  // CARGAR CITAS (FILTRADAS POR ESPECIALISTA LOGUEADO)
  // ========================================================
  const cargarCitas = async () => {
    try {
      if (!idEspecialista) {
        setCitas([]);
        return [];
      }

      const { data, error } = await supabase
        .from('citas')
        .select(`
          id_cita,
          id_paciente,
          id_especialista,
          fecha_cita,
          hora_inicio,
          hora_fin,
          motivo,
          observaciones,
          tipo_consulta,
          estado,
          pacientes (
            id_paciente,
            nombres,
            apellidos,
            codigo_expediente,
            telefono
          ),
          especialistas (
            id_especialista,
            nombres,
            apellidos,
            especialidades (
              nombre
            )
          )
        `)
        .eq('fecha_cita', hoyIso)
        .eq('id_especialista', idEspecialista)
        .order('hora_inicio', { ascending: true });

      if (error) {
        console.error('Error cargando consultas del día:', error);
        return [];
      }

      const list = data || [];
      setCitas(list);
      return list;
    } catch (error) {
      console.error('Error en cargarCitas:', error);
      return [];
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (idEspecialista) {
        cargarCitas();
      }
    }, [idEspecialista])
  );

  const onRefresh = async () => {
    setRefrescando(true);
    if (!idEspecialista) {
      const id = await obtenerEspecialistaLogueado();
      if (id) setIdEspecialista(id);
      else {
        setRefrescando(false);
        setCargando(false);
      }
      return;
    }
    cargarCitas();
  };

  const handleCambiarEstado = async (idCita, nuevoEstado) => {
    try {
      setCargandoDetalle(true);
      const { error } = await supabase
        .from('citas')
        .update({
          estado: nuevoEstado,
          updated_at: new Date().toISOString()
        })
        .eq('id_cita', idCita);

      if (error) throw error;

      setCitas(prev => prev.map(c => c.id_cita === idCita ? { ...c, estado: nuevoEstado } : c));
      setCitaSeleccionada(prev => prev ? { ...prev, estado: nuevoEstado } : null);
    } catch (error) {
      console.error('Error al actualizar estado:', error);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const citasFiltradas = useMemo(() => {
    let resultado = citas;

    if (busqueda.trim()) {
      const q = normalizarTexto(busqueda);
      resultado = resultado.filter(c => {
        const pacienteNombre = normalizarTexto(`${c.pacientes?.nombres || ''} ${c.pacientes?.apellidos || ''}`);
        const expediente = normalizarTexto(c.pacientes?.codigo_expediente || '');
        const doctorNombre = normalizarTexto(`${c.especialistas?.nombres || ''} ${c.especialistas?.apellidos || ''}`);
        const motivo = normalizarTexto(c.motivo || '');
        const especialidad = normalizarTexto(c.especialistas?.especialidades?.nombre || '');

        return (
          pacienteNombre.includes(q) ||
          expediente.includes(q) ||
          doctorNombre.includes(q) ||
          motivo.includes(q) ||
          especialidad.includes(q)
        );
      });
    }

    if (filtroEstado) {
      if (filtroEstado === 'ATENDIDA') {
        resultado = resultado.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA');
      } else if (filtroEstado === 'CANCELADA') {
        resultado = resultado.filter(c => c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO');
      } else {
        resultado = resultado.filter(c => c.estado === filtroEstado);
      }
    }

    return resultado;
  }, [citas, busqueda, filtroEstado]);

  const citasConfirmadas = useMemo(() => citas.filter(c => c.estado === 'CONFIRMADA').length, [citas]);
  const citasProgramadas = useMemo(() => citas.filter(c => c.estado === 'PROGRAMADA').length, [citas]);
  const citasAtendidas = useMemo(() => citas.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA').length, [citas]);
  const citasCanceladas = useMemo(() => citas.filter(c => c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO').length, [citas]);

  const formatHora = (hora) => {
    if (!hora) return '--:--';
    const partes = hora.split(':');
    const h = parseInt(partes[0], 10);
    const m = partes[1] || '00';
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  };

  const renderCitaCard = ({ item }) => {
    const paciente = item.pacientes || {};
    const doctor = item.especialistas || {};
    const especialidad = doctor.especialidades?.nombre || 'Consulta General';

    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
    const nombreDoctor = `${doctor.nombres || ''} ${doctor.apellidos || ''}`.trim() || 'Médico';
    const iniciales = `${paciente.nombres ? paciente.nombres[0] : ''}${paciente.apellidos ? paciente.apellidos[0] : ''}`.toUpperCase() || 'P';

    let estadoLabel = 'Programada';
    let estadoColor = '#0047a6';
    let estadoBg = '#eff6ff';
    let estadoBorder = '#bfdbfe';

    if (item.estado === 'CONFIRMADA') {
      estadoLabel = 'Lista en espera';
      estadoColor = '#059669';
      estadoBg = '#ecfdf5';
      estadoBorder = '#a7f3d0';
    } else if (item.estado === 'ATENDIDA' || item.estado === 'COMPLETADA') {
      estadoLabel = 'Atendida';
      estadoColor = '#475569';
      estadoBg = '#f1f5f9';
      estadoBorder = '#cbd5e1';
    } else if (item.estado === 'CANCELADA') {
      estadoLabel = 'Cancelada';
      estadoColor = '#dc2626';
      estadoBg = '#fef2f2';
      estadoBorder = '#fecaca';
    } else if (item.estado === 'NO_ASISTIO') {
      estadoLabel = 'No asistió';
      estadoColor = '#d97706';
      estadoBg = '#fffbeb';
      estadoBorder = '#fde68a';
    }

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.85}
        onPress={() => {
          setCitaSeleccionada(item);
          setModalDetalleVisible(true);
        }}
      >
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={[styles.avatarCircle, item.estado === 'CONFIRMADA' && styles.avatarCircleConfirmed]}>
              <Text style={[styles.avatarText, item.estado === 'CONFIRMADA' && styles.avatarTextConfirmed]}>
                {iniciales}
              </Text>
            </View>
            {item.estado === 'CONFIRMADA' && (
              <View style={styles.confirmedDotBadge}>
                <Feather name="check" size={10} color="#ffffff" />
              </View>
            )}
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName} numberOfLines={1}>
                {nombrePaciente}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: estadoBg, borderColor: estadoBorder }]}>
                <Text style={[styles.statusBadgeText, { color: estadoColor }]}>{estadoLabel}</Text>
              </View>
            </View>

            <View style={styles.doctorRow}>
              <FontAwesome5 name="user-md" size={11} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.doctorText} numberOfLines={1}>
                Dr/a. {nombreDoctor}
                <Text style={styles.specialtySubtext}> • {especialidad}</Text>
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.timeBadge}>
                <Feather name="clock" size={11} color="#0047a6" style={{ marginRight: 4 }} />
                <Text style={styles.timeText}>{formatHora(item.hora_inicio)}</Text>
              </View>

              {paciente.codigo_expediente ? (
                <View style={styles.expedienteBadge}>
                  <Feather name="folder" size={11} color="#475569" style={{ marginRight: 4 }} />
                  <Text style={styles.expedienteText}>{paciente.codigo_expediente}</Text>
                </View>
              ) : null}

              {item.tipo_consulta ? (
                <View style={styles.tipoBadge}>
                  <Text style={styles.tipoText}>{item.tipo_consulta}</Text>
                </View>
              ) : null}
            </View>

            {item.motivo ? (
              <Text style={styles.motivoText} numberOfLines={1}>
                {item.motivo}
              </Text>
            ) : null}
          </View>

          <View style={styles.actionCol}>
            {item.estado === 'CONFIRMADA' ? (
              <TouchableOpacity
                style={styles.atenderQuickBtn}
                onPress={() => {
                  navigation.navigate('AtenderConsulta', { id_cita: item.id_cita });
                }}
                activeOpacity={0.8}
              >
                <Feather name="activity" size={13} color="#ffffff" style={{ marginRight: 4 }} />
                <Text style={styles.atenderQuickBtnText}>Atender</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.chevronCircle}>
                <Feather name="chevron-right" size={16} color="#0047a6" />
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ✅ Header del FlatList SIN buscador (evita que se remonte y cierre el teclado)
  const renderHeader = () => (
    <View style={styles.listHeaderComponent}>
      <View style={styles.resultsInfoRow}>
        <View style={styles.resultsCountBadge}>
          <Feather name="clock" size={13} color="#0047a6" style={{ marginRight: 6 }} />
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{citasFiltradas.length}</Text> {citasFiltradas.length === 1 ? 'consulta agendada para hoy' : 'consultas agendadas para hoy'}
          </Text>
        </View>

        {filtroEstado ? (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setFiltroEstado('')}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterChipText}>{filtroEstado}</Text>
            <Feather name="x" size={12} color="#0047a6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  // ========================================================
  // PANTALLAS DE ESTADO
  // ========================================================
  if (cargandoPerfil) {
    return (
      <View style={styles.screenWrapper}>
        <StatusBar style="light" backgroundColor="#0047a6" />
        <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando perfil del especialista...</Text>
        </View>
      </View>
    );
  }

  if (!idEspecialista) {
    return (
      <View style={styles.screenWrapper}>
        <StatusBar style="light" backgroundColor="#0047a6" />
        <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
          <View style={styles.emptyIconCircle}>
            <MaterialCommunityIcons name="alert-circle-outline" size={46} color="#dc2626" />
          </View>
          <Text style={styles.emptyTitle}>No se pudo identificar al especialista</Text>
          <Text style={styles.emptySubtitle}>
            {errorPerfil || 'Verifica que tu usuario esté vinculado a un especialista.'}
          </Text>
          <TouchableOpacity
            style={styles.emptyClearButton}
            onPress={async () => {
              setCargandoPerfil(true);
              const id = await obtenerEspecialistaLogueado();
              if (id) {
                setIdEspecialista(id);
                setCargando(true);
              } else {
                setCargandoPerfil(false);
              }
            }}
            activeOpacity={0.8}
          >
            <Feather name="rotate-ccw" size={14} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.emptyClearButtonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* 1. HERO HEADER AZUL (con safe area) */}
      <View style={[styles.heroSection, { paddingTop: insets.top + 12 }]}>
        <View style={styles.heroGlowWide} pointerEvents="none" />
        <View style={styles.heroGlowRight} pointerEvents="none" />

        <View style={styles.heroContent}>
          <View style={styles.heroTitleContainer}>
            <View style={styles.heroBadgeRow}>
              <MaterialCommunityIcons name="stethoscope" size={12} color="#93c5fd" style={{ marginRight: 6 }} />
              <Text style={styles.heroSubtitle}>ATENCIÓN CLÍNICA DE HOY</Text>
            </View>
            <Text style={styles.heroTitle}>Consultas</Text>
            <Text style={styles.heroDescription}>Gestión y atención médica de pacientes agendados</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            <TouchableOpacity
              style={[styles.metricChip, !filtroEstado && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado('')}
            >
              <Text style={[styles.metricChipCount, !filtroEstado && styles.metricChipCountActive]}>
                {citas.length}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && styles.metricChipLabelActive]}>
                Todas Hoy
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'CONFIRMADA' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'CONFIRMADA' ? '' : 'CONFIRMADA')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#10b981' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'CONFIRMADA' && styles.metricChipCountActive]}>
                {citasConfirmadas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'CONFIRMADA' && styles.metricChipLabelActive]}>
                Listas en espera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'PROGRAMADA' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'PROGRAMADA' ? '' : 'PROGRAMADA')}
            >
              <View style={[styles.statusDotCore, { backgroundColor: '#38bdf8' }]} />
              <Text style={[styles.metricChipCount, filtroEstado === 'PROGRAMADA' && styles.metricChipCountActive]}>
                {citasProgramadas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'PROGRAMADA' && styles.metricChipLabelActive]}>
                Pendientes signos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.metricChip, filtroEstado === 'ATENDIDA' && styles.metricChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(filtroEstado === 'ATENDIDA' ? '' : 'ATENDIDA')}
            >
              <Feather name="check" size={12} color={filtroEstado === 'ATENDIDA' ? "#0047a6" : "#cbd5e1"} style={{ marginRight: 4 }} />
              <Text style={[styles.metricChipCount, filtroEstado === 'ATENDIDA' && styles.metricChipCountActive]}>
                {citasAtendidas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'ATENDIDA' && styles.metricChipLabelActive]}>
                Atendidas
              </Text>
            </TouchableOpacity>

            {citasCanceladas > 0 && (
              <TouchableOpacity
                style={[styles.metricChip, filtroEstado === 'CANCELADA' && styles.metricChipActive]}
                activeOpacity={0.8}
                onPress={() => setFiltroEstado(filtroEstado === 'CANCELADA' ? '' : 'CANCELADA')}
              >
                <Feather name="x" size={12} color={filtroEstado === 'CANCELADA' ? "#0047a6" : "#fca5a5"} style={{ marginRight: 4 }} />
                <Text style={[styles.metricChipCount, filtroEstado === 'CANCELADA' && styles.metricChipCountActive]}>
                  {citasCanceladas}
                </Text>
                <Text style={[styles.metricChipLabel, filtroEstado === 'CANCELADA' && styles.metricChipLabelActive]}>
                  Canceladas
                </Text>
              </TouchableOpacity>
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

      {/* 2. BARRA DE BÚSQUEDA (FUERA del FlatList → no cierra teclado) */}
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

      {/* 3. LISTA DE CONSULTAS */}
      {cargando && !refrescando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando consultas de hoy...</Text>
        </View>
      ) : citasFiltradas.length === 0 ? (
        <View style={styles.emptyContainer}>
          <FlatList
            data={[]}
            renderItem={null}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons
                    name={busqueda ? "clipboard-search-outline" : "clipboard-check-outline"}
                    size={46}
                    color={busqueda ? "#94a3b8" : "#10b981"}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {busqueda ? 'Sin coincidencias' : 'Sin consultas para este filtro'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {busqueda
                    ? `No se encontraron pacientes para "${busqueda}". Prueba con otro nombre o expediente.`
                    : 'No hay pacientes registrados con este estado para el día de hoy.'}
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
            }
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: 30 + Math.max(insets.bottom, 10) },
            ]}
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

      <EditarCitaModal
        visible={modalEditarVisible}
        cita={citaSeleccionada}
        onClose={() => {
          setModalEditarVisible(false);
          setModalDetalleVisible(true);
        }}
        onCitaEditada={(citaActualizada) => {
          cargarCitas();
          setModalEditarVisible(false);
          setModalDetalleVisible(true);
          setCitaSeleccionada(prev => ({ ...prev, ...citaActualizada }));
        }}
      />

      <CitaDetalleModal
        visible={modalDetalleVisible}
        cita={citaSeleccionada}
        onClose={() => setModalDetalleVisible(false)}
        onEdit={() => {
          setModalDetalleVisible(false);
          setModalEditarVisible(true);
        }}
        onCambiarEstado={handleCambiarEstado}
        onAtender={(cita) => {
          setModalDetalleVisible(false);
          navigation.navigate('AtenderConsulta', { id_cita: cita.id_cita });
        }}
        cargando={cargandoDetalle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // Hero Section (sin paddingTop fijo; viene de insets)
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

  // ✅ Search Bar FUERA del FlatList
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

  // Header del FlatList (solo contador y chip de filtro activo)
  listHeaderComponent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
  },
  resultsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  resultsCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultsCountText: {
    fontSize: 12,
    color: '#64748b',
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  activeFilterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },

  listContent: {
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  cardContainer: {
    marginHorizontal: 16,
    marginBottom: 9,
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
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  avatarCircleConfirmed: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  avatarTextConfirmed: {
    color: '#059669',
  },
  confirmedDotBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10b981',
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
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  patientName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    marginRight: 6,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  doctorText: {
    fontSize: 12,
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
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expedienteText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  tipoBadge: {
    backgroundColor: '#faf5ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tipoText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#7c3aed',
  },
  motivoText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  actionCol: {
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atenderQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  atenderQuickBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  chevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },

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
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  emptyClearButton: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 16,
    paddingVertical: 9,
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