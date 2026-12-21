import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Modal,
  TextInput,
  Dimensions,
  Platform,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { useFocusEffect } from '@web/navigation-hooks';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import HorarioModal from '../../components/horarios/HorarioModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DIAS_SEMANA = [
  { valor: 1, nombre: "Lunes", corto: "Lun" },
  { valor: 2, nombre: "Martes", corto: "Mar" },
  { valor: 3, nombre: "Miércoles", corto: "Mié" },
  { valor: 4, nombre: "Jueves", corto: "Jue" },
  { valor: 5, nombre: "Viernes", corto: "Vie" },
  { valor: 6, nombre: "Sábado", corto: "Sáb" },
  { valor: 0, nombre: "Domingo", corto: "Dom" },
];

const normalizarTexto = (str) => {
  if (!str) return '';
  return str
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export default function HorariosScreen({ navigation }) {
  const { usuario, perfil } = useAuth();
  const insets = useSafeAreaInsets();
  const rolUsuario = (perfil?.roles?.nombre || '').toUpperCase();
  const esAdmin = rolUsuario === 'ADMINISTRADOR' || rolUsuario === 'ADMIN';

  const [especialista, setEspecialista] = useState(null);
  const [todosEspecialistas, setTodosEspecialistas] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [diaFiltro, setDiaFiltro] = useState(null);

  const [diasAbiertos, setDiasAbiertos] = useState({});

  const [modalVisible, setModalVisible] = useState(false);
  const [horarioEditar, setHorarioEditar] = useState(null);
  const [modalEspecialistaVisible, setModalEspecialistaVisible] = useState(false);
  const [busquedaEspecialista, setBusquedaEspecialista] = useState('');

  const toggleDia = (valor) => {
    setDiasAbiertos(prev => ({
      ...prev,
      [valor]: !prev[valor],
    }));
  };

  const cargarTodosEspecialistas = async () => {
    try {
      const { data, error } = await supabase
        .from('especialistas')
        .select(`
          id_especialista,
          id_usuario,
          nombres,
          apellidos,
          codigo_profesional,
          activo,
          especialidades (
            id_especialidad,
            nombre
          )
        `)
        .eq('activo', true)
        .order('nombres', { ascending: true });

      if (error) throw error;
      setTodosEspecialistas(data || []);
      return data || [];
    } catch (err) {
      console.error('Error cargando lista de especialistas:', err);
      return [];
    }
  };

  const cargarDatos = async (espForzado = null) => {
    if (!usuario?.id) return;
    try {
      setCargando(true);

      const listaEspecialistas = await cargarTodosEspecialistas();

      let targetEsp = espForzado;

      if (!targetEsp) {
        const { data: espData, error: espError } = await supabase
          .from('especialistas')
          .select(`
            id_especialista,
            id_usuario,
            nombres,
            apellidos,
            codigo_profesional,
            especialidades (
              id_especialidad,
              nombre
            )
          `)
          .eq('id_usuario', usuario.id)
          .maybeSingle();

        if (espError) throw espError;

        if (espData) {
          targetEsp = espData;
        } else if (esAdmin && listaEspecialistas.length > 0) {
          targetEsp = listaEspecialistas[0];
        }
      }

      setEspecialista(targetEsp || null);

      if (targetEsp?.id_especialista) {
        const { data: horData, error: horError } = await supabase
          .from('horarios_especialistas')
          .select('*')
          .eq('id_especialista', targetEsp.id_especialista)
          .eq('activo', true)
          .order('dia_semana', { ascending: true })
          .order('hora_inicio', { ascending: true });

        if (horError) throw horError;
        setHorarios(horData || []);
      } else {
        setHorarios([]);
      }
    } catch (error) {
      console.error('Error cargando horarios:', error);
      Alert.alert('Error', 'No se pudo sincronizar la información de horarios.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [usuario, esAdmin])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarDatos(especialista);
  };

  const formatHora = (hora) => {
    if (!hora) return '--:--';
    const [h, m] = hora.slice(0, 5).split(':');
    let horas = parseInt(h, 10);
    const ampm = horas >= 12 ? 'PM' : 'AM';
    horas = horas % 12 || 12;
    return `${horas}:${m} ${ampm}`;
  };

  const calcularDuracionTurno = (inicio, fin) => {
    if (!inicio || !fin) return '';
    const [h1, m1] = inicio.slice(0, 5).split(':').map(Number);
    const [h2, m2] = fin.slice(0, 5).split(':').map(Number);
    const diff = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (diff <= 0) return '';
    const horas = Math.floor(diff / 60);
    const mins = diff % 60;
    if (mins === 0) return `${horas} hr${horas !== 1 ? 's' : ''}`;
    return `${horas}h ${mins}m`;
  };

  const handleDelete = (idHorario, diaNombre) => {
    Alert.alert(
      "Eliminar Turno",
      `¿Deseas remover este turno de atención del día ${diaNombre}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('horarios_especialistas')
                .update({ activo: false, updated_at: new Date().toISOString() })
                .eq('id_horario', idHorario);

              if (error) throw error;

              cargarDatos(especialista);
            } catch (error) {
              console.error('Error al eliminar horario:', error);
              Alert.alert('Error', 'No se pudo eliminar el horario seleccionado.');
            }
          }
        }
      ]
    );
  };

  const metricas = useMemo(() => {
    const totalTurnos = horarios.length;
    const diasConHorario = new Set(horarios.map(h => h.dia_semana)).size;

    let totalMinutos = 0;
    horarios.forEach(h => {
      if (h.hora_inicio && h.hora_fin) {
        const [h1, m1] = h.hora_inicio.slice(0, 5).split(':').map(Number);
        const [h2, m2] = h.hora_fin.slice(0, 5).split(':').map(Number);
        const diff = (h2 * 60 + m2) - (h1 * 60 + m1);
        if (diff > 0) totalMinutos += diff;
      }
    });

    const totalHoras = Math.round(totalMinutos / 60);

    return { totalTurnos, diasConHorario, totalHoras };
  }, [horarios]);

  const diasFiltrados = useMemo(() => {
    if (diaFiltro === null) return DIAS_SEMANA;
    return DIAS_SEMANA.filter(d => d.valor === diaFiltro);
  }, [diaFiltro]);

  const especialistasFiltrados = useMemo(() => {
    if (!busquedaEspecialista.trim()) return todosEspecialistas;
    const term = normalizarTexto(busquedaEspecialista);
    return todosEspecialistas.filter(esp => {
      const nombreCompleto = normalizarTexto(`${esp.nombres} ${esp.apellidos}`);
      const especialidad = normalizarTexto(esp.especialidades?.nombre || '');
      const codigo = normalizarTexto(esp.codigo_profesional || '');
      return nombreCompleto.includes(term) || especialidad.includes(term) || codigo.includes(term);
    });
  }, [todosEspecialistas, busquedaEspecialista]);

  const seleccionarEspecialista = (esp) => {
    setEspecialista(esp);
    setModalEspecialistaVisible(false);
    setBusquedaEspecialista('');
    cargarDatos(esp);
  };

  const renderDiaCard = ({ item: dia }) => {
    const horariosDia = horarios.filter(h => Number(h.dia_semana) === Number(dia.valor));
    const tieneHorarios = horariosDia.length > 0;
    const isExpanded = Boolean(diasAbiertos[dia.valor]);

    return (
      <View style={styles.diaCard}>
        <TouchableOpacity
          style={styles.diaHeader}
          activeOpacity={0.7}
          onPress={() => toggleDia(dia.valor)}
        >
          <View style={styles.diaHeaderLeft}>
            <View style={[styles.diaIconBox, tieneHorarios && styles.diaIconBoxActivo]}>
              <Feather
                name="calendar"
                size={18}
                color={tieneHorarios ? "#0047a6" : "#64748b"}
              />
            </View>
            <View style={styles.diaInfoCol}>
              <View style={styles.diaTitleRow}>
                <Text style={styles.diaNombre}>{dia.nombre}</Text>
                {tieneHorarios ? (
                  <View style={styles.badgeActivo}>
                    <View style={styles.puntoVerde} />
                    <Text style={styles.badgeActivoText}>{horariosDia.length} turno(s)</Text>
                  </View>
                ) : (
                  <View style={styles.badgeInactivo}>
                    <Text style={styles.badgeInactivoText}>Sin atención</Text>
                  </View>
                )}
              </View>
              <Text style={styles.diaSubtitulo}>
                {tieneHorarios
                  ? `${horariosDia.map(h => `${formatHora(h.hora_inicio)} - ${formatHora(h.hora_fin)}`).join('  |  ')}`
                  : 'Toca para ver o agregar horarios'}
              </Text>
            </View>
          </View>

          <View style={styles.chevronBox}>
            <Feather
              name={isExpanded ? "chevron-up" : "chevron-down"}
              size={20}
              color="#64748b"
            />
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.diaBody}>
            {horariosDia.length === 0 ? (
              <View style={styles.emptyDiaBox}>
                <Feather name="clock" size={24} color="#cbd5e1" style={{ marginBottom: 6 }} />
                <Text style={styles.emptyDiaText}>Sin turnos registrados para este día</Text>
                <TouchableOpacity
                  style={styles.btnAddFirst}
                  onPress={() => {
                    setHorarioEditar({ dia_semana: dia.valor });
                    setModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Feather name="plus-circle" size={15} color="#0047a6" style={{ marginRight: 6 }} />
                  <Text style={styles.btnAddFirstText}>Configurar horario para {dia.nombre}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.turnosContainer}>
                {horariosDia.map((h, idx) => {
                  const duracion = calcularDuracionTurno(h.hora_inicio, h.hora_fin);
                  return (
                    <View key={h.id_horario || idx} style={styles.turnoCard}>
                      <View style={styles.turnoLeft}>
                        <View style={styles.turnoClockCircle}>
                          <Feather name="clock" size={14} color="#0047a6" />
                        </View>
                        <View>
                          <Text style={styles.turnoHoras}>
                            {formatHora(h.hora_inicio)} - {formatHora(h.hora_fin)}
                          </Text>
                          {duracion ? (
                            <View style={styles.duracionBadge}>
                              <Feather name="activity" size={10} color="#0284c7" style={{ marginRight: 4 }} />
                              <Text style={styles.duracionBadgeText}>{duracion}</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>

                      <View style={styles.turnoActions}>
                        <TouchableOpacity
                          style={styles.actionBtnEdit}
                          onPress={() => {
                            setHorarioEditar(h);
                            setModalVisible(true);
                          }}
                          activeOpacity={0.7}
                        >
                          <Feather name="edit-2" size={14} color="#0047a6" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.actionBtnDelete}
                          onPress={() => handleDelete(h.id_horario, dia.nombre)}
                          activeOpacity={0.7}
                        >
                          <Feather name="trash-2" size={14} color="#dc2626" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                <TouchableOpacity
                  style={styles.btnAddExtra}
                  onPress={() => {
                    setHorarioEditar({ dia_semana: dia.valor });
                    setModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Feather name="plus" size={15} color="#0047a6" style={{ marginRight: 6 }} />
                  <Text style={styles.btnAddExtraText}>Agregar otro turno a {dia.nombre}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  if (cargando && !refrescando) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#0047a6" />
        <Text style={styles.loadingText}>Cargando horarios de atención...</Text>
      </View>
    );
  }

  if (!especialista) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" backgroundColor="#0047a6" />
        <View
          style={[
            styles.heroContainer,
            { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
          ]}
        >
          <View style={styles.heroGlowWide} />
          <View style={styles.heroContent}>
            <View style={styles.heroBadge}>
              <MaterialCommunityIcons name="clock-outline" size={12} color="#93c5fd" style={{ marginRight: 4 }} />
              <Text style={styles.heroBadgeText}>GESTIÓN CLÍNICA</Text>
            </View>
            <Text style={styles.heroTitle}>Horarios Médicos</Text>
            <Text style={styles.heroSubtitle}>Disponibilidad y turnos de consulta</Text>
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

        <View style={styles.emptyDoctorContainer}>
          <View style={styles.emptyIconCircle}>
            <FontAwesome5 name="user-md" size={36} color="#0047a6" />
          </View>
          <Text style={styles.emptyDoctorTitle}>Selección de Especialista</Text>
          <Text style={styles.emptyDoctorSub}>
            {esAdmin
              ? 'No hay especialista seleccionado actualmente. Toca a continuación para elegir un médico y configurar sus horarios.'
              : 'El módulo de horarios está disponible para el personal médico especialista registrado.'}
          </Text>

          {esAdmin && todosEspecialistas.length > 0 && (
            <TouchableOpacity
              style={styles.btnSelectDoc}
              onPress={() => setModalEspecialistaVisible(true)}
              activeOpacity={0.8}
            >
              <Feather name="users" size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.btnSelectDocText}>Seleccionar Especialista</Text>
            </TouchableOpacity>
          )}
        </View>

        <Modal
          visible={modalEspecialistaVisible}
          animationType="slide"
          onRequestClose={() => setModalEspecialistaVisible(false)}
        >
          <View style={styles.modalSelectorContainer}>
            <StatusBar style="light" backgroundColor="#0047a6" />
            <View
              style={[
                styles.modalSelectorHeader,
                { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
              ]}
            >
              <TouchableOpacity
                onPress={() => setModalEspecialistaVisible(false)}
                style={styles.closeBtnWhite}
                activeOpacity={0.7}
              >
                <Feather name="x" size={20} color="#ffffff" />
              </TouchableOpacity>
              <Text style={styles.modalSelectorTitle}>Especialistas Disponibles</Text>
              <View style={{ width: 36 }} />
            </View>

            <View style={styles.searchDoctorContainer}>
              <Feather name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchDoctorInput}
                placeholder="Buscar por nombre o especialidad..."
                placeholderTextColor="#94a3b8"
                value={busquedaEspecialista}
                onChangeText={setBusquedaEspecialista}
                autoCapitalize="none"
              />
              {busquedaEspecialista.length > 0 && (
                <TouchableOpacity onPress={() => setBusquedaEspecialista('')}>
                  <Feather name="x-circle" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={especialistasFiltrados}
              keyExtractor={(item) => item.id_especialista}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.docItem}
                  onPress={() => seleccionarEspecialista(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.docItemAvatar}>
                    <FontAwesome5 name="user-md" size={16} color="#0047a6" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.docItemName}>Dr/a. {item.nombres} {item.apellidos}</Text>
                    <Text style={styles.docItemSpecialty}>{item.especialidades?.nombre || 'General'}</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#94a3b8" />
                </TouchableOpacity>
              )}
            />
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      <View
        style={[
          styles.heroContainer,
          { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
        ]}
      >
        <View style={styles.heroGlowWide} />
        <View style={styles.heroGlowRight} />

        <View style={styles.heroContent}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <MaterialCommunityIcons name="clock-check-outline" size={12} color="#93c5fd" style={{ marginRight: 4 }} />
              <Text style={styles.heroBadgeText}>GESTIÓN DE DISPONIBILIDAD</Text>
            </View>

            {esAdmin && (
              <TouchableOpacity
                style={styles.btnCambiarDoctor}
                onPress={() => setModalEspecialistaVisible(true)}
                activeOpacity={0.75}
              >
                <FontAwesome5 name="user-md" size={11} color="#ffffff" style={{ marginRight: 5 }} />
                <Text style={styles.btnCambiarDoctorText}>Cambiar Médico</Text>
                <Feather name="chevron-down" size={12} color="#93c5fd" style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.heroTitle}>Horarios de Atención</Text>

          <View style={styles.heroDoctorBanner}>
            <View style={styles.doctorAvatarBox}>
              <FontAwesome5 name="stethoscope" size={14} color="#0047a6" />
            </View>
            <View style={styles.doctorMetaCol}>
              <Text style={styles.doctorMetaName} numberOfLines={1}>
                Dr/a. {especialista.nombres} {especialista.apellidos}
              </Text>
              <Text style={styles.doctorMetaSpecialty}>
                {especialista.especialidades?.nombre || 'Especialista'}
              </Text>
            </View>
          </View>

          <View style={styles.heroMetricsRow}>
            <View style={styles.metricChip}>
              <Text style={styles.metricValue}>{metricas.totalTurnos}</Text>
              <Text style={styles.metricLabel}>Turnos</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricChip}>
              <Text style={styles.metricValue}>{metricas.diasConHorario}</Text>
              <Text style={styles.metricLabel}>Días activos</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricChip}>
              <Text style={styles.metricValue}>{metricas.totalHoras} h</Text>
              <Text style={styles.metricLabel}>Semanales</Text>
            </View>
          </View>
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

      <View style={styles.topActionsBar}>
        <View style={styles.topActionsInfo}>
          <Text style={styles.topActionsTitle}>Horarios de la Semana</Text>
          <Text style={styles.topActionsSubtitle}>Turnos organizados por día</Text>
        </View>

        <TouchableOpacity
          style={styles.btnNuevoHorarioNormal}
          onPress={() => {
            setHorarioEditar({ dia_semana: diaFiltro !== null ? diaFiltro : 1 });
            setModalVisible(true);
          }}
          activeOpacity={0.8}
        >
          <Feather name="plus-circle" size={16} color="#ffffff" style={{ marginRight: 6 }} />
          <Text style={styles.btnNuevoHorarioNormalText}>Nuevo Horario</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          <TouchableOpacity
            style={[styles.filterChip, diaFiltro === null && styles.filterChipActivo]}
            onPress={() => {
              setDiaFiltro(null);
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, diaFiltro === null && styles.filterChipTextActivo]}>
              Todos
            </Text>
          </TouchableOpacity>

          {DIAS_SEMANA.map((dia) => {
            const activo = diaFiltro === dia.valor;
            const tieneTurnos = horarios.some(h => Number(h.dia_semana) === Number(dia.valor));
            return (
              <TouchableOpacity
                key={dia.valor}
                style={[
                  styles.filterChip,
                  activo && styles.filterChipActivo,
                  !activo && tieneTurnos && styles.filterChipConTurnos
                ]}
                onPress={() => {
                  const nuevoFiltro = activo ? null : dia.valor;
                  setDiaFiltro(nuevoFiltro);
                  if (nuevoFiltro !== null) {
                    setDiasAbiertos(prev => ({ ...prev, [dia.valor]: true }));
                  }
                }}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.filterChipText,
                  activo && styles.filterChipTextActivo,
                  !activo && tieneTurnos && styles.filterChipTextConTurnos
                ]}>
                  {dia.corto}
                </Text>
                {tieneTurnos && (
                  <View style={[styles.filterDot, activo && styles.filterDotActivo]} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={diasFiltrados}
        keyExtractor={(item) => item.valor.toString()}
        renderItem={renderDiaCard}
        contentContainerStyle={[
          styles.listContainer,
          { paddingBottom: 40 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={onRefresh}
            colors={['#0047a6']}
            tintColor="#0047a6"
          />
        }
      />

      <HorarioModal
        visible={modalVisible}
        horario={horarioEditar}
        idEspecialista={especialista.id_especialista}
        nombreEspecialista={`${especialista.nombres} ${especialista.apellidos}`}
        especialidad={especialista.especialidades?.nombre}
        onClose={() => setModalVisible(false)}
        onSaved={() => {
          setModalVisible(false);
          cargarDatos(especialista);
        }}
      />

      <Modal
        visible={modalEspecialistaVisible}
        animationType="slide"
        onRequestClose={() => setModalEspecialistaVisible(false)}
      >
        <View style={styles.modalSelectorContainer}>
          <StatusBar style="light" backgroundColor="#0047a6" />
          <View
            style={[
              styles.modalSelectorHeader,
              { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
            ]}
          >
            <TouchableOpacity
              onPress={() => setModalEspecialistaVisible(false)}
              style={styles.closeBtnWhite}
              activeOpacity={0.7}
            >
              <Feather name="x" size={20} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.modalSelectorTitle}>Seleccionar Especialista</Text>
            <View style={{ width: 36 }} />
          </View>

          <View style={styles.searchDoctorContainer}>
            <Feather name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchDoctorInput}
              placeholder="Buscar por nombre o especialidad..."
              placeholderTextColor="#94a3b8"
              value={busquedaEspecialista}
              onChangeText={setBusquedaEspecialista}
              autoCapitalize="none"
            />
            {busquedaEspecialista.length > 0 && (
              <TouchableOpacity onPress={() => setBusquedaEspecialista('')}>
                <Feather name="x-circle" size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={especialistasFiltrados}
            keyExtractor={(item) => item.id_especialista}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 30 + Math.max(insets.bottom, 10),
            }}
            renderItem={({ item }) => {
              const isSelected = item.id_especialista === especialista.id_especialista;
              return (
                <TouchableOpacity
                  style={[styles.docItem, isSelected && styles.docItemSeleccionado]}
                  onPress={() => seleccionarEspecialista(item)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.docItemAvatar, isSelected && styles.docItemAvatarSeleccionado]}>
                    <FontAwesome5
                      name="user-md"
                      size={16}
                      color={isSelected ? "#ffffff" : "#0047a6"}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.docItemName, isSelected && styles.docItemNameSeleccionado]}>
                      Dr/a. {item.nombres} {item.apellidos}
                    </Text>
                    <Text style={styles.docItemSpecialty}>
                      {item.especialidades?.nombre || 'General'}
                    </Text>
                  </View>
                  {isSelected ? (
                    <Feather name="check-circle" size={20} color="#0047a6" />
                  ) : (
                    <Feather name="chevron-right" size={18} color="#cbd5e1" />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },

  // HERO STYLES (sin paddingTop fijo; viene de insets en JSX)
  heroContainer: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 0,
  },
  heroContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  heroWaveWrapper: {
    width: '100%',
    overflow: 'hidden',
    marginTop: 12,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -50,
    left: -50,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    bottom: -40,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.6,
  },
  btnCambiarDoctor: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  btnCambiarDoctorText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  heroSubtitle: {
    fontSize: 14,
    color: '#bfdbfe',
  },
  heroDoctorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 14,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  doctorAvatarBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  doctorMetaCol: {
    flex: 1,
  },
  doctorMetaName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  doctorMetaSpecialty: {
    fontSize: 12,
    color: '#bfdbfe',
    fontWeight: '500',
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  metricChip: {
    alignItems: 'center',
    flex: 1,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  metricLabel: {
    fontSize: 11,
    color: '#bfdbfe',
    fontWeight: '600',
    marginTop: 1,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },

  // TOP ACTIONS BAR
  topActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topActionsInfo: {
    flex: 1,
    marginRight: 12,
  },
  topActionsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  topActionsSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  btnNuevoHorarioNormal: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 12,
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  btnNuevoHorarioNormalText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  // FILTER STRIP
  filterBarContainer: {
    paddingVertical: 6,
    marginBottom: 6,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  filterChipActivo: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  filterChipConTurnos: {
    borderColor: '#bfdbfe',
    backgroundColor: '#f8fafc',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActivo: {
    color: '#ffffff',
    fontWeight: '700',
  },
  filterChipTextConTurnos: {
    color: '#0047a6',
    fontWeight: '700',
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0047a6',
    marginLeft: 6,
  },
  filterDotActivo: {
    backgroundColor: '#ffffff',
  },

  // LIST & CARDS
  listContainer: {
    paddingHorizontal: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  diaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  diaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: '#ffffff',
  },
  diaHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  diaIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  diaIconBoxActivo: {
    backgroundColor: '#eff6ff',
  },
  diaInfoCol: {
    flex: 1,
  },
  diaTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  diaNombre: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  badgeActivo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  puntoVerde: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#059669',
    marginRight: 4,
  },
  badgeActivoText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#065f46',
  },
  badgeInactivo: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeInactivoText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
  },
  diaSubtitulo: {
    fontSize: 12,
    color: '#64748b',
  },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  diaBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  emptyDiaBox: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  emptyDiaText: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 10,
    fontStyle: 'italic',
  },
  btnAddFirst: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnAddFirstText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },
  turnosContainer: {
    paddingTop: 10,
    gap: 8,
  },
  turnoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  turnoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  turnoClockCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  turnoHoras: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  duracionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  duracionBadgeText: {
    fontSize: 11,
    color: '#0284c7',
    fontWeight: '600',
  },
  turnoActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtnEdit: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  actionBtnDelete: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  btnAddExtra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderStyle: 'dashed',
  },
  btnAddExtraText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },

  // EMPTY DOCTOR STATE
  emptyDoctorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  emptyDoctorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  emptyDoctorSub: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  btnSelectDoc: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  btnSelectDocText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },

  // MODAL SELECTOR — contenedor reemplaza SafeAreaView
  modalSelectorContainer: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  modalSelectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#0047a6',
  },
  closeBtnWhite: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSelectorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
  },
  searchDoctorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchDoctorInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 2,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  docItemSeleccionado: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  docItemAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  docItemAvatarSeleccionado: {
    backgroundColor: '#0047a6',
  },
  docItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  docItemNameSeleccionado: {
    color: '#0047a6',
  },
  docItemSpecialty: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
});