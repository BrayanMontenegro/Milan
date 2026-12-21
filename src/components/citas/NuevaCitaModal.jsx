import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Dimensions,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const mesesNombres = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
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

export default function NuevaCitaModal({ visible, onClose, onCitaCreada }) {
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(1);
  const totalSteps = 5;

  const formatTimeAMPM = (timeStr) => {
    if (!timeStr) return '';
    let [h, m] = timeStr.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12;
    return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
  };

  // Estado del formulario
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);
  const [especialidadSeleccionada, setEspecialidadSeleccionada] = useState(null);
  const [especialistaSeleccionado, setEspecialistaSeleccionado] = useState(null);
  const [fechaSeleccionada, setFechaSeleccionada] = useState('');
  const [horaSeleccionada, setHoraSeleccionada] = useState('');
  const [tipoConsulta, setTipoConsulta] = useState('PRIMERA_VEZ');
  const [motivo, setMotivo] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Estados de Búsqueda y Datos
  const [pacientes, setPacientes] = useState([]);
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [cargandoPacientes, setCargandoPacientes] = useState(false);

  const [especialidades, setEspecialidades] = useState([]);
  const [busquedaEspecialidad, setBusquedaEspecialidad] = useState('');
  const [cargandoEspecialidades, setCargandoEspecialidades] = useState(false);

  const [especialistas, setEspecialistas] = useState([]);
  const [busquedaEspecialista, setBusquedaEspecialista] = useState('');
  const [cargandoEspecialistas, setCargandoEspecialistas] = useState(false);

  const [horariosEspecialista, setHorariosEspecialista] = useState([]);
  const [citasExistentes, setCitasExistentes] = useState([]);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);

  const [guardando, setGuardando] = useState(false);

  // Selector de Mes y Año
  const [modalMesAnio, setModalMesAnio] = useState(false);
  const [tempYear, setTempYear] = useState(new Date().getFullYear());
  const [fechaReferencia, setFechaReferencia] = useState(new Date());
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(true);

  const generarFechasMes = (fechaRef) => {
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    const date = new Date(year, month, 1);
    const diasSemana = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const dias = [];
    const hoyIso = new Date().toISOString().split('T')[0];

    while (date.getMonth() === month) {
      const tzOffset = date.getTimezoneOffset() * 60000;
      const isoDate = new Date(date.getTime() - tzOffset).toISOString().split('T')[0];

      dias.push({
        isoDate,
        dia: date.getDate(),
        diaSemana: diasSemana[date.getDay()],
        diaIndex: date.getDay(),
        esHoy: isoDate === hoyIso,
      });
      date.setDate(date.getDate() + 1);
    }
    return dias;
  };

  const [fechasStrip, setFechasStrip] = useState(generarFechasMes(new Date()));

  const cambiarMes = (incremento) => {
    const hoy = new Date();
    const nueva = new Date(fechaReferencia);
    nueva.setMonth(nueva.getMonth() + incremento);

    if (
      nueva.getFullYear() < hoy.getFullYear() ||
      (nueva.getFullYear() === hoy.getFullYear() && nueva.getMonth() < hoy.getMonth())
    ) {
      return;
    }

    setFechaReferencia(nueva);
    setFechasStrip(generarFechasMes(nueva));
  };

  const seleccionarMesAnio = (mesIndex) => {
    const hoy = new Date();
    const nuevaFecha = new Date(tempYear, mesIndex, 1);

    if (
      nuevaFecha.getFullYear() < hoy.getFullYear() ||
      (nuevaFecha.getFullYear() === hoy.getFullYear() && nuevaFecha.getMonth() < hoy.getMonth())
    ) {
      return;
    }

    setFechaReferencia(nuevaFecha);
    setFechasStrip(generarFechasMes(nuevaFecha));
    setModalMesAnio(false);
  };

  useEffect(() => {
    if (visible) {
      setStep(1);
      setPacienteSeleccionado(null);
      setEspecialidadSeleccionada(null);
      setEspecialistaSeleccionado(null);
      setFechaSeleccionada('');
      setHoraSeleccionada('');
      setTipoConsulta('PRIMERA_VEZ');
      setMotivo('');
      setObservaciones('');
      setBusquedaPaciente('');
      setBusquedaEspecialidad('');
      setBusquedaEspecialista('');
      setHorariosEspecialista([]);
      setCitasExistentes([]);

      const hoy = new Date();
      setFechaReferencia(hoy);
      setFechasStrip(generarFechasMes(hoy));
      setIsCalendarExpanded(true);

      cargarPacientes();
      cargarEspecialidades();
      cargarEspecialistas();
    }
  }, [visible]);

  const cargarPacientes = async () => {
    setCargandoPacientes(true);
    try {
      const { data, error } = await supabase
        .from('pacientes')
        .select('*')
        .order('nombres', { ascending: true });
      if (!error) setPacientes(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setCargandoPacientes(false);
    }
  };

  const cargarEspecialidades = async () => {
    setCargandoEspecialidades(true);
    try {
      const { data, error } = await supabase
        .from('especialidades')
        .select('*')
        .order('nombre', { ascending: true });
      if (!error) setEspecialidades(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setCargandoEspecialidades(false);
    }
  };

  const cargarEspecialistas = async () => {
    setCargandoEspecialistas(true);
    try {
      const { data, error } = await supabase
        .from('especialistas')
        .select('*, especialidades(nombre)')
        .order('nombres', { ascending: true });
      if (!error) setEspecialistas(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setCargandoEspecialistas(false);
    }
  };

  useEffect(() => {
    if (especialistaSeleccionado) {
      cargarHorarios(especialistaSeleccionado.id_especialista);
    } else {
      setHorariosEspecialista([]);
    }
  }, [especialistaSeleccionado]);

  const cargarHorarios = async (idEspecialista) => {
    try {
      const { data, error } = await supabase
        .from('horarios_especialistas')
        .select('*')
        .eq('id_especialista', idEspecialista)
        .eq('activo', true);
      if (!error) setHorariosEspecialista(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (especialistaSeleccionado && fechaSeleccionada) {
      cargarCitasDia(especialistaSeleccionado.id_especialista, fechaSeleccionada);
    } else {
      setCitasExistentes([]);
    }
  }, [especialistaSeleccionado, fechaSeleccionada]);

  const cargarCitasDia = async (idEspecialista, fecha) => {
    setCargandoHorarios(true);
    try {
      const { data, error } = await supabase
        .from('citas')
        .select('hora_inicio, hora_fin, estado')
        .eq('id_especialista', idEspecialista)
        .eq('fecha_cita', fecha)
        .not('estado', 'in', '(CANCELADA,NO_ASISTIO)');

      if (error) {
        console.error('Error cargando citas del especialista:', error);
      } else {
        setCitasExistentes(data || []);
      }
    } catch (e) {
      console.error('Error en cargarCitasDia:', e);
    } finally {
      setCargandoHorarios(false);
    }
  };

  const handleNext = () => {
    if (step === 1 && !pacienteSeleccionado) {
      Alert.alert('Atención', 'Selecciona un paciente para continuar.');
      return;
    }
    if (step === 2 && !especialidadSeleccionada) {
      Alert.alert('Atención', 'Selecciona una especialidad médica.');
      return;
    }
    if (step === 3 && !especialistaSeleccionado) {
      Alert.alert('Atención', 'Selecciona un especialista médico.');
      return;
    }
    if (step === 4 && (!fechaSeleccionada || !horaSeleccionada)) {
      Alert.alert('Atención', 'Debes seleccionar una fecha y una hora disponible.');
      return;
    }
    if (step < totalSteps) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      onClose();
    }
  };

  const handleGuardar = async () => {
    if (!pacienteSeleccionado || !especialistaSeleccionado || !fechaSeleccionada || !horaSeleccionada) return;

    setGuardando(true);
    try {
      const calcularFin = (horaIni) => {
        let [h, m] = horaIni.split(':').map(Number);
        m += 30;
        if (m >= 60) {
          h += 1;
          m -= 60;
        }
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
      };

      const horaFin = calcularFin(horaSeleccionada);

      const { data: citasExistentesCheck, error: errCheck } = await supabase
        .from('citas')
        .select('id_cita, hora_inicio, hora_fin')
        .eq('id_especialista', especialistaSeleccionado.id_especialista)
        .eq('fecha_cita', fechaSeleccionada)
        .not('estado', 'in', '(CANCELADA,NO_ASISTIO)');

      if (!errCheck && citasExistentesCheck && citasExistentesCheck.length > 0) {
        const convertirMinutos = (hStr) => {
          if (!hStr) return 0;
          const [h, m] = hStr.slice(0, 5).split(':').map(Number);
          return h * 60 + m;
        };
        const nuevoIni = convertirMinutos(horaSeleccionada);
        const nuevoFin = convertirMinutos(horaFin);

        const yaOcupado = citasExistentesCheck.some(c => {
          const cIni = convertirMinutos(c.hora_inicio);
          const cFin = c.hora_fin ? convertirMinutos(c.hora_fin) : cIni + 30;
          return nuevoIni < cFin && nuevoFin > cIni;
        });

        if (yaOcupado) {
          Alert.alert(
            'Horario no disponible',
            'El horario seleccionado acaba de ser reservado por otra cita con este especialista. Por favor selecciona otro horario o fecha disponible.'
          );
          cargarCitasDia(especialistaSeleccionado.id_especialista, fechaSeleccionada);
          setGuardando(false);
          return;
        }
      }

      const nuevaCita = {
        id_paciente: pacienteSeleccionado.id_paciente,
        id_especialista: especialistaSeleccionado.id_especialista,
        fecha_cita: fechaSeleccionada,
        hora_inicio: horaSeleccionada,
        hora_fin: horaFin,
        motivo: motivo.trim() || null,
        tipo_consulta: tipoConsulta,
        observaciones: observaciones.trim() || null,
        estado: 'PROGRAMADA',
      };

      const { error } = await supabase.from('citas').insert([nuevaCita]);
      if (error) throw error;

      Alert.alert('Cita Programada', 'La cita ha sido registrada exitosamente en la agenda médica.');
      onCitaCreada();
      onClose();
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo agendar la cita. Inténtalo nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const stepsInfo = [
    { title: 'Seleccionar Paciente', sub: '¿Para quién es la cita médica?' },
    { title: 'Especialidad Médica', sub: 'Área o disciplina clínica requerida' },
    { title: 'Médico Especialista', sub: `Doctores de ${especialidadSeleccionada?.nombre || 'la especialidad'}` },
    { title: 'Fecha y Horario', sub: 'Disponibilidad y agenda de atención' },
    { title: 'Confirmar Cita', sub: 'Revisión final y detalles de la consulta' }
  ];

  // ========================================================
  // RENDER: Paso 1 (Paciente)
  // ========================================================
  const renderPasoPaciente = () => {
    const query = normalizarTexto(busquedaPaciente);
    const filtrados = pacientes.filter(p => {
      if (!query) return true;
      const nombreCompleto = normalizarTexto(`${p.nombres || ''} ${p.apellidos || ''}`);
      const expediente = normalizarTexto(p.codigo_expediente || '');
      const telefono = normalizarTexto(p.telefono || '');
      const identificacion = normalizarTexto(p.numero_identificacion || p.dni || p.identificacion || '');
      return (
        nombreCompleto.includes(query) ||
        expediente.includes(query) ||
        telefono.includes(query) ||
        identificacion.includes(query)
      );
    });

    return (
      <View style={styles.stepContainer}>
        <View style={styles.searchCard}>
          <Feather name="search" size={17} color="#0047a6" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por nombre o expediente..."
            value={busquedaPaciente}
            onChangeText={setBusquedaPaciente}
            placeholderTextColor="#94a3b8"
          />
          {busquedaPaciente.length > 0 && (
            <TouchableOpacity onPress={() => setBusquedaPaciente('')} style={{ padding: 4 }}>
              <Feather name="x" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {cargandoPacientes ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando pacientes...</Text>
          </View>
        ) : filtrados.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Feather name="user-x" size={26} color="#94a3b8" />
            </View>
            <Text style={styles.emptyTitle}>No se encontraron pacientes</Text>
            <Text style={styles.emptySub}>
              {busquedaPaciente ? 'No hay coincidencias con la búsqueda.' : 'No hay pacientes registrados en el sistema.'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtrados}
            keyExtractor={item => item.id_paciente.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = pacienteSeleccionado?.id_paciente === item.id_paciente;
              const iniciales = `${item.nombres?.charAt(0) || ''}${item.apellidos?.charAt(0) || ''}`.toUpperCase();

              return (
                <TouchableOpacity
                  style={[styles.itemCard, isSelected && styles.itemCardSelected]}
                  activeOpacity={0.85}
                  onPress={() => setPacienteSeleccionado(item)}
                >
                  <View style={[styles.avatarCircle, isSelected && styles.avatarCircleSelected]}>
                    <Text style={[styles.avatarText, isSelected && styles.avatarTextSelected]}>
                      {iniciales || 'P'}
                    </Text>
                  </View>

                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemTitle, isSelected && styles.itemTitleSelected]} numberOfLines={1}>
                      {item.nombres} {item.apellidos}
                    </Text>

                    <View style={styles.itemMetaRow}>
                      <View style={[styles.expedientePill, isSelected && styles.expedientePillSelected]}>
                        <Feather name="file-text" size={10} color={isSelected ? "#0047a6" : "#64748b"} style={{ marginRight: 3 }} />
                        <Text style={[styles.expedienteText, isSelected && styles.expedienteTextSelected]}>
                          {item.codigo_expediente || 'S/E'}
                        </Text>
                      </View>

                      {item.telefono ? (
                        <View style={styles.telefonoPill}>
                          <Feather name="phone" size={10} color="#64748b" style={{ marginRight: 3 }} />
                          <Text style={styles.telefonoText}>{item.telefono}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                    {isSelected ? (
                      <Feather name="check" size={13} color="#ffffff" />
                    ) : (
                      <View style={styles.checkCircleInner} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    );
  };

  // ========================================================
  // RENDER: Paso 2 (Especialidad)
  // ========================================================
  const renderPasoEspecialidad = () => {
    const query = normalizarTexto(busquedaEspecialidad);
    const filtrados = especialidades.filter(e => {
      if (!query) return true;
      return normalizarTexto(e.nombre || '').includes(query);
    });

    return (
      <View style={styles.stepContainer}>
        <View style={styles.searchCard}>
          <Feather name="search" size={17} color="#0047a6" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar especialidad médica..."
            value={busquedaEspecialidad}
            onChangeText={setBusquedaEspecialidad}
            placeholderTextColor="#94a3b8"
          />
          {busquedaEspecialidad.length > 0 && (
            <TouchableOpacity onPress={() => setBusquedaEspecialidad('')} style={{ padding: 4 }}>
              <Feather name="x" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {cargandoEspecialidades ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando especialidades...</Text>
          </View>
        ) : filtrados.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons name="stethoscope" size={26} color="#94a3b8" />
            </View>
            <Text style={styles.emptyTitle}>No hay especialidades</Text>
            <Text style={styles.emptySub}>No se encontraron áreas clínicas con ese término.</Text>
          </View>
        ) : (
          <FlatList
            data={filtrados}
            keyExtractor={item => item.id_especialidad.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = especialidadSeleccionada?.id_especialidad === item.id_especialidad;
              const doctoresCount = especialistas.filter(e => e.id_especialidad === item.id_especialidad).length;

              return (
                <TouchableOpacity
                  style={[styles.itemCard, isSelected && styles.itemCardSelected]}
                  activeOpacity={0.85}
                  onPress={() => {
                    setEspecialidadSeleccionada(item);
                    setEspecialistaSeleccionado(null);
                    setFechaSeleccionada('');
                    setHoraSeleccionada('');
                  }}
                >
                  <View style={[styles.specialtyIconCircle, isSelected && styles.specialtyIconCircleSelected]}>
                    <MaterialCommunityIcons
                      name="clipboard-pulse-outline"
                      size={20}
                      color={isSelected ? '#ffffff' : '#0047a6'}
                    />
                  </View>

                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemTitle, isSelected && styles.itemTitleSelected]}>
                      {item.nombre}
                    </Text>
                    <Text style={styles.itemSubText}>
                      {doctoresCount} {doctoresCount === 1 ? 'médico disponible' : 'médicos disponibles'}
                    </Text>
                  </View>

                  <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                    {isSelected ? (
                      <Feather name="check" size={13} color="#ffffff" />
                    ) : (
                      <View style={styles.checkCircleInner} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    );
  };

  // ========================================================
  // RENDER: Paso 3 (Especialista)
  // ========================================================
  const renderPasoEspecialista = () => {
    const query = normalizarTexto(busquedaEspecialista);
    const filtrados = especialistas.filter(e => {
      const coincideEspecialidad = e.id_especialidad === especialidadSeleccionada?.id_especialidad;
      if (!coincideEspecialidad) return false;
      if (!query) return true;
      const nombreCompleto = normalizarTexto(`${e.nombres || ''} ${e.apellidos || ''}`);
      return nombreCompleto.includes(query);
    });

    return (
      <View style={styles.stepContainer}>
        <View style={styles.searchCard}>
          <Feather name="search" size={17} color="#0047a6" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar doctor por nombre..."
            value={busquedaEspecialista}
            onChangeText={setBusquedaEspecialista}
            placeholderTextColor="#94a3b8"
          />
          {busquedaEspecialista.length > 0 && (
            <TouchableOpacity onPress={() => setBusquedaEspecialista('')} style={{ padding: 4 }}>
              <Feather name="x" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {cargandoEspecialistas ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando médicos...</Text>
          </View>
        ) : filtrados.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Feather name="user-check" size={26} color="#94a3b8" />
            </View>
            <Text style={styles.emptyTitle}>No hay especialistas</Text>
            <Text style={styles.emptySub}>
              No hay doctores disponibles para {especialidadSeleccionada?.nombre || 'esta especialidad'}.
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtrados}
            keyExtractor={item => item.id_especialista.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = especialistaSeleccionado?.id_especialista === item.id_especialista;

              return (
                <TouchableOpacity
                  style={[styles.itemCard, isSelected && styles.itemCardSelected]}
                  activeOpacity={0.85}
                  onPress={() => {
                    setEspecialistaSeleccionado(item);
                    if (!isSelected) {
                      setFechaSeleccionada('');
                      setHoraSeleccionada('');
                    }
                  }}
                >
                  <View style={[styles.doctorAvatarCircle, isSelected && styles.doctorAvatarCircleSelected]}>
                    <Feather
                      name="user-check"
                      size={18}
                      color={isSelected ? '#ffffff' : '#0047a6'}
                    />
                  </View>

                  <View style={styles.itemInfo}>
                    <Text style={[styles.itemTitle, isSelected && styles.itemTitleSelected]}>
                      Dr/a. {item.nombres} {item.apellidos}
                    </Text>
                    <View style={styles.itemMetaRow}>
                      <View style={styles.specialtyBadgePill}>
                        <Text style={styles.specialtyBadgeText}>
                          {item.especialidades?.nombre || especialidadSeleccionada?.nombre}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                    {isSelected ? (
                      <Feather name="check" size={13} color="#ffffff" />
                    ) : (
                      <View style={styles.checkCircleInner} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>
    );
  };

  // ========================================================
  // RENDER: Paso 4 (Fecha y Hora)
  // ========================================================
  const renderPasoFechaHora = () => {
    const horarios = [];
    if (fechaSeleccionada && horariosEspecialista.length > 0) {
      const diaSeleccionado = fechasStrip.find(d => d.isoDate === fechaSeleccionada);
      if (diaSeleccionado) {
        const horariosDelDia = horariosEspecialista.filter(
          h => Number(h.dia_semana) === Number(diaSeleccionado.diaIndex)
        );

        const convertirMinutos = (h) => {
          if (!h) return 0;
          const [hh, mm] = h.slice(0, 5).split(':').map(Number);
          return hh * 60 + mm;
        };

        const convertirHora = (mins) => {
          const h = Math.floor(mins / 60);
          const m = mins % 60;
          return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
        };

        const DURACION_MINUTOS = 30;

        const hoy = new Date();
        const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
        const esHoy = fechaSeleccionada === hoyIso;
        const minutoActual = hoy.getHours() * 60 + hoy.getMinutes();

        horariosDelDia.forEach(hd => {
          const inicio = convertirMinutos(hd.hora_inicio);
          const fin = convertirMinutos(hd.hora_fin);

          for (let m = inicio; m + DURACION_MINUTOS <= fin; m += DURACION_MINUTOS) {
            const horaIniStr = convertirHora(m);
            const horaFinStr = convertirHora(m + DURACION_MINUTOS);

            const esPasadoHoy = esHoy && m <= minutoActual;

            const ocupado = citasExistentes.some(c => {
              const cIni = convertirMinutos(c.hora_inicio);
              const cFin = c.hora_fin ? convertirMinutos(c.hora_fin) : cIni + DURACION_MINUTOS;
              return m < cFin && m + DURACION_MINUTOS > cIni;
            });

            if (!ocupado && !esPasadoHoy) {
              horarios.push({ inicio: horaIniStr, fin: horaFinStr });
            }
          }
        });
      }
    }

    const horariosUnicosMap = new Map();
    horarios.forEach(h => horariosUnicosMap.set(h.inicio, h));
    const horariosUnicos = Array.from(horariosUnicosMap.values()).sort((a, b) => a.inicio.localeCompare(b.inicio));

    return (
      <ScrollView
        style={styles.stepContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {isCalendarExpanded ? (
          <View style={styles.calendarCardContainer}>
            <View style={styles.calendarHeaderRow}>
              <TouchableOpacity
                onPress={() => {
                  setTempYear(fechaReferencia.getFullYear());
                  setModalMesAnio(true);
                }}
                style={styles.monthPillSelector}
                activeOpacity={0.8}
              >
                <Feather name="calendar" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.monthPillText}>
                  {mesesNombres[fechaReferencia.getMonth()]} {fechaReferencia.getFullYear()}
                </Text>
                <Feather name="chevron-down" size={13} color="#64748b" style={{ marginLeft: 4 }} />
              </TouchableOpacity>

              <View style={styles.monthNavControls}>
                <TouchableOpacity onPress={() => cambiarMes(-1)} style={styles.monthNavBtn}>
                  <Feather name="chevron-left" size={16} color="#334155" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => cambiarMes(1)} style={styles.monthNavBtn}>
                  <Feather name="chevron-right" size={16} color="#334155" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.daysHeaderRow}>
              {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
                <View key={d} style={styles.dayCol}>
                  <Text style={styles.daysHeaderText}>{d}</Text>
                </View>
              ))}
            </View>

            <View style={styles.monthMatrixContainer}>
              {(() => {
                const semanas = [];
                if (fechasStrip.length > 0) {
                  let semanaActual = [];
                  const primerDiaIndex = fechasStrip[0].diaIndex;
                  for (let i = 0; i < primerDiaIndex; i++) {
                    semanaActual.push(null);
                  }
                  fechasStrip.forEach(item => {
                    semanaActual.push(item);
                    if (semanaActual.length === 7) {
                      semanas.push(semanaActual);
                      semanaActual = [];
                    }
                  });
                  if (semanaActual.length > 0) {
                    while (semanaActual.length < 7) {
                      semanaActual.push(null);
                    }
                    semanas.push(semanaActual);
                  }
                }

                return semanas.map((semana, semanaIdx) => (
                  <View key={`semana-${semanaIdx}`} style={styles.weekRow}>
                    {semana.map((item, diaIdx) => {
                      if (!item) {
                        return <View key={`empty-${semanaIdx}-${diaIdx}`} style={styles.dayCol} />;
                      }

                      const isSelected = fechaSeleccionada === item.isoDate;
                      const tieneHorario = horariosEspecialista.some(
                        h => Number(h.dia_semana) === item.diaIndex && h.activo
                      );
                      const hoyIso = new Date().toISOString().split('T')[0];
                      const esPasado = new Date(item.isoDate + "T00:00:00") < new Date(hoyIso + "T00:00:00");
                      const isDisabled = esPasado || !tieneHorario;

                      return (
                        <View key={item.isoDate} style={styles.dayCol}>
                          <TouchableOpacity
                            style={styles.dayTouchable}
                            activeOpacity={0.7}
                            disabled={isDisabled}
                            onPress={() => {
                              setFechaSeleccionada(item.isoDate);
                              setHoraSeleccionada('');
                              setIsCalendarExpanded(false);
                            }}
                          >
                            <View style={[
                              styles.dayCircle,
                              item.esHoy && !isSelected && styles.dayCircleToday,
                              isSelected && styles.dayCircleSelected,
                              isDisabled && styles.dayCircleDisabled
                            ]}>
                              <Text style={[
                                styles.dayNumberText,
                                isSelected && styles.dayNumberTextSelected,
                                item.esHoy && !isSelected && styles.dayNumberTextToday,
                                isDisabled && styles.dayNumberTextDisabled
                              ]}>
                                {item.dia}
                              </Text>
                              {tieneHorario && !esPasado && !isSelected && (
                                <View style={styles.dotIndicatorSmall} />
                              )}
                            </View>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                ));
              })()}
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.compactDateCard}
            onPress={() => setIsCalendarExpanded(true)}
            activeOpacity={0.85}
          >
            <View style={styles.compactDateLeft}>
              <View style={styles.compactDateIconCircle}>
                <Feather name="calendar" size={18} color="#0047a6" />
              </View>
              <View>
                <Text style={styles.compactDateSubtitle}>Fecha seleccionada</Text>
                <Text style={styles.compactDateTitle}>
                  {(() => {
                    const d = fechasStrip.find(x => x.isoDate === fechaSeleccionada);
                    if (!d) return fechaSeleccionada;
                    const mesIdx = parseInt(fechaSeleccionada.split('-')[1], 10) - 1;
                    return `${d.diaSemana}, ${d.dia} de ${mesesNombres[mesIdx]}`;
                  })()}
                </Text>
              </View>
            </View>
            <View style={styles.changeDatePill}>
              <Text style={styles.changeDateText}>Cambiar</Text>
              <Feather name="chevron-down" size={13} color="#0047a6" style={{ marginLeft: 3 }} />
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.slotsSection}>
          <Text style={styles.sectionSubtitleText}>
            {fechaSeleccionada ? 'Horarios disponibles' : 'Selecciona una fecha para ver horarios'}
          </Text>

          {fechaSeleccionada ? (
            cargandoHorarios ? (
              <View style={styles.centerLoading}>
                <ActivityIndicator size="small" color="#0047a6" />
                <Text style={styles.loadingText}>Buscando horarios libres...</Text>
              </View>
            ) : horariosUnicos.length > 0 ? (
              <View style={styles.slotsGrid}>
                {horariosUnicos.map(item => {
                  const isSelected = horaSeleccionada === item.inicio;
                  return (
                    <TouchableOpacity
                      key={item.inicio}
                      style={[styles.slotChip, isSelected && styles.slotChipSelected]}
                      activeOpacity={0.8}
                      onPress={() => setHoraSeleccionada(item.inicio)}
                    >
                      <Feather
                        name="clock"
                        size={12}
                        color={isSelected ? "#ffffff" : "#0047a6"}
                        style={{ marginBottom: 3 }}
                      />
                      <Text style={[styles.slotTimeText, isSelected && styles.slotTimeTextSelected]}>
                        {formatTimeAMPM(item.inicio)}
                      </Text>
                      <Text style={[styles.slotDurationText, isSelected && styles.slotDurationTextSelected]}>
                        hasta {formatTimeAMPM(item.fin)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptySlotsCard}>
                <Feather name="clock" size={32} color="#94a3b8" />
                <Text style={styles.emptySlotsTitle}>Sin disponibilidad</Text>
                <Text style={styles.emptySlotsSub}>
                  El especialista no cuenta con horarios libres en este día.
                </Text>
              </View>
            )
          ) : (
            <View style={styles.emptySlotsCard}>
              <Feather name="calendar" size={32} color="#94a3b8" />
              <Text style={styles.emptySlotsTitle}>Elige un día</Text>
              <Text style={styles.emptySlotsSub}>
                Selecciona una fecha en el calendario para desplegar los bloques de consulta.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    );
  };

  // ========================================================
  // RENDER: Paso 5 (Confirmación)
  // ========================================================
  const renderPasoConfirmacion = () => {
    return (
      <ScrollView
        style={styles.stepContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 25 }}
      >
        <View style={styles.voucherCard}>
          <View style={styles.voucherHeader}>
            <View style={styles.voucherHeaderIcon}>
              <Feather name="calendar" size={14} color="#0047a6" />
            </View>
            <Text style={styles.voucherHeaderText}>Resumen de la Cita Médica</Text>
          </View>

          <View style={styles.voucherBody}>
            <View style={styles.voucherRow}>
              <View style={styles.voucherIconCol}>
                <Feather name="user" size={15} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.voucherLabel}>Paciente</Text>
                <Text style={styles.voucherValue}>
                  {pacienteSeleccionado?.nombres} {pacienteSeleccionado?.apellidos}
                </Text>
                <Text style={styles.voucherSub}>
                  Expediente: {pacienteSeleccionado?.codigo_expediente || 'Sin expediente'}
                </Text>
              </View>
            </View>

            <View style={styles.voucherDivider} />

            <View style={styles.voucherRow}>
              <View style={styles.voucherIconCol}>
                <Feather name="user-check" size={15} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.voucherLabel}>Doctor / Especialista</Text>
                <Text style={styles.voucherValue}>
                  Dr/a. {especialistaSeleccionado?.nombres} {especialistaSeleccionado?.apellidos}
                </Text>
                <Text style={styles.voucherSub}>
                  {especialidadSeleccionada?.nombre}
                </Text>
              </View>
            </View>

            <View style={styles.voucherDivider} />

            <View style={styles.voucherRow}>
              <View style={styles.voucherIconCol}>
                <Feather name="clock" size={15} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.voucherLabel}>Fecha y Horario</Text>
                <Text style={styles.voucherValue}>
                  {fechaSeleccionada ? fechaSeleccionada.split('-').reverse().join('/') : ''} • {formatTimeAMPM(horaSeleccionada)}
                </Text>
                <Text style={styles.voucherSub}>Duración estimada: 30 minutos</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardSectionTitle}>Detalles Clínicos</Text>

          <Text style={styles.fieldLabel}>Tipo de Consulta</Text>
          <View style={styles.tipoConsultaRow}>
            {[
              { id: 'PRIMERA_VEZ', label: 'Primera vez', icon: 'user-plus' },
              { id: 'SEGUIMIENTO', label: 'Seguimiento / Control', icon: 'rotate-cw' }
            ].map(tipo => {
              const isSelected = tipoConsulta === tipo.id;
              return (
                <TouchableOpacity
                  key={tipo.id}
                  style={[styles.tipoPillBtn, isSelected && styles.tipoPillBtnSelected]}
                  activeOpacity={0.8}
                  onPress={() => setTipoConsulta(tipo.id)}
                >
                  <Feather
                    name={tipo.icon}
                    size={13}
                    color={isSelected ? "#ffffff" : "#475569"}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.tipoPillText, isSelected && styles.tipoPillTextSelected]}>
                    {tipo.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Motivo de la Cita (Opcional)</Text>
          <TextInput
            style={styles.textAreaField}
            placeholder="Ingresar motivo o síntomas principales de la consulta..."
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={2}
            value={motivo}
            onChangeText={setMotivo}
            textAlignVertical="top"
          />

          <Text style={styles.fieldLabel}>Observaciones o Notas (Opcional)</Text>
          <TextInput
            style={[styles.textAreaField, { marginBottom: 0 }]}
            placeholder="Ingresar indicaciones previas, alergias o notas adicionales..."
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={2}
            value={observaciones}
            onChangeText={setObservaciones}
            textAlignVertical="top"
          />
        </View>
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.screenWrapper}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <RNStatusBar barStyle="light-content" translucent />

        {/* ========================================================
            HERO HEADER CLÍNICO AZUL (con safe area)
            ======================================================== */}
        <View style={[styles.heroHeader, { paddingTop: insets.top + 12 }]}>
          <View style={styles.heroGlowWide} pointerEvents="none" />
          <View style={styles.heroGlowRight} pointerEvents="none" />

          <View style={styles.heroTopBar}>
            <TouchableOpacity
              onPress={handleBack}
              style={styles.heroIconButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name={step > 1 ? "arrow-left" : "x"} size={20} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.heroCenterCol}>
              <Text style={styles.heroSubtitleText}>{stepsInfo[step - 1].sub}</Text>
              <Text style={styles.heroTitleText}>{stepsInfo[step - 1].title}</Text>
            </View>

            <View style={{ width: 36 }} />
          </View>

          {/* Stepper Clínico con Línea de Progreso */}
          <View style={styles.stepperContainer}>
            {[1, 2, 3, 4, 5].map(num => {
              const isPassed = step > num;
              const isCurrent = step === num;

              return (
                <React.Fragment key={num}>
                  <View style={[
                    styles.stepperDot,
                    isPassed && styles.stepperDotPassed,
                    isCurrent && styles.stepperDotCurrent
                  ]}>
                    {isPassed ? (
                      <Feather name="check" size={13} color="#0047a6" />
                    ) : (
                      <Text style={[
                        styles.stepperDotText,
                        isCurrent && styles.stepperDotTextCurrent
                      ]}>
                        {num}
                      </Text>
                    )}
                  </View>
                  {num < 5 && (
                    <View style={[
                      styles.stepperLine,
                      step > num && styles.stepperLinePassed
                    ]} />
                  )}
                </React.Fragment>
              );
            })}
          </View>

          {/* Transición Ondulada hacia el fondo blanco */}
          <View style={styles.heroWaveWrapper}>
            <Svg width="100%" height={20} viewBox="0 0 400 20" preserveAspectRatio="none">
              <Path
                fill="#f8fafc"
                d="M 0,10 C 120,2 250,18 400,10 L 400,20 L 0,20 Z"
              />
            </Svg>
          </View>
        </View>

        {/* ========================================================
            CONTENIDO DINÁMICO DEL PASO
            ======================================================== */}
        <View style={styles.mainContent}>
          {step === 1 && renderPasoPaciente()}
          {step === 2 && renderPasoEspecialidad()}
          {step === 3 && renderPasoEspecialista()}
          {step === 4 && renderPasoFechaHora()}
          {step === 5 && renderPasoConfirmacion()}
        </View>

        {/* ========================================================
            FOOTER DE NAVEGACIÓN (con safe area)
            ======================================================== */}
        <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
          <TouchableOpacity
            style={styles.footerBackBtn}
            onPress={handleBack}
            activeOpacity={0.8}
          >
            <Text style={styles.footerBackBtnText}>
              {step === 1 ? 'Cancelar' : 'Atrás'}
            </Text>
          </TouchableOpacity>

          {step < totalSteps ? (
            <TouchableOpacity
              style={styles.footerNextBtn}
              onPress={handleNext}
              activeOpacity={0.88}
            >
              <Text style={styles.footerNextBtnText}>
                {step === 1 ? 'Continuar a Especialidad' :
                  step === 2 ? 'Continuar a Médico' :
                    step === 3 ? 'Continuar a Fecha' : 'Revisar Cita'}
              </Text>
              <Feather name="arrow-right" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.footerConfirmBtn}
              onPress={handleGuardar}
              disabled={guardando}
              activeOpacity={0.88}
            >
              {guardando ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Text style={styles.footerConfirmBtnText}>Confirmar y Agendar Cita</Text>
                  <Feather name="check" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

      </KeyboardAvoidingView>

      {/* Modal Bottom Sheet - Selector de Mes y Año */}
      <Modal
        visible={modalMesAnio}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalMesAnio(false)}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalMesAnio(false)}>
          <View style={[styles.modalBottomContent, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Explorar Calendario</Text>
              <TouchableOpacity onPress={() => setModalMesAnio(false)} style={styles.modalCloseCircle}>
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.yearStepperRow}>
              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) - 1)}
                style={styles.yearStepBtn}
              >
                <Feather name="chevron-left" size={20} color="#0047a6" />
              </TouchableOpacity>
              <TextInput
                style={styles.yearTextInput}
                value={tempYear.toString()}
                keyboardType="numeric"
                maxLength={4}
                onChangeText={(txt) => setTempYear(txt.replace(/[^0-9]/g, ''))}
                onBlur={() => {
                  if (!tempYear || String(tempYear).length < 4) {
                    setTempYear(fechaReferencia.getFullYear());
                  } else {
                    setTempYear(parseInt(tempYear, 10));
                  }
                }}
              />
              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) + 1)}
                style={styles.yearStepBtn}
              >
                <Feather name="chevron-right" size={20} color="#0047a6" />
              </TouchableOpacity>
            </View>

            <View style={styles.monthsGrid}>
              {mesesNombres.map((mes, index) => {
                const isActive = index === fechaReferencia.getMonth() && tempYear === fechaReferencia.getFullYear();
                return (
                  <TouchableOpacity
                    key={mes}
                    style={[styles.monthGridBtn, isActive && styles.monthGridBtnActive]}
                    activeOpacity={0.8}
                    onPress={() => seleccionarMesAnio(index)}
                  >
                    <Text style={[styles.monthGridBtnText, isActive && styles.monthGridBtnTextActive]}>
                      {mes.substring(0, 3)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.volverAHoyBtn}
              activeOpacity={0.85}
              onPress={() => {
                const hoy = new Date();
                setFechaReferencia(hoy);
                setFechasStrip(generarFechasMes(hoy));
                setFechaSeleccionada('');
                setHoraSeleccionada('');
                setModalMesAnio(false);
              }}
            >
              <Feather name="calendar" size={16} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.volverAHoyBtnText}>Volver a la fecha actual (Hoy)</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </Modal>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },

  /* 1. Hero Header (sin paddingTop fijo; viene de insets) */
  heroHeader: {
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
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  heroIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenterCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  heroSubtitleText: {
    fontSize: 11.5,
    color: '#bae6fd',
    fontWeight: '500',
    marginBottom: 2,
    textAlign: 'center',
  },
  heroTitleText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
    textAlign: 'center',
  },

  /* Stepper */
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingBottom: 10,
  },
  stepperDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDotPassed: {
    backgroundColor: '#ffffff',
  },
  stepperDotCurrent: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  stepperDotText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  stepperDotTextCurrent: {
    color: '#0047a6',
    fontWeight: '800',
  },
  stepperLine: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    marginHorizontal: 4,
  },
  stepperLinePassed: {
    backgroundColor: '#ffffff',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 20,
    backgroundColor: '#0047a6',
  },

  /* 2. Main Content */
  mainContent: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  stepContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
  },

  /* Search Card */
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
    paddingVertical: 0,
  },

  /* List & Cards */
  listContent: {
    paddingBottom: 20,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 13,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 5,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  itemCardSelected: {
    borderColor: '#0047a6',
    backgroundColor: '#f0f7ff',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  avatarCircleSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  avatarText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0047a6',
  },
  avatarTextSelected: {
    color: '#ffffff',
  },
  specialtyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  specialtyIconCircleSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  doctorAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  doctorAvatarCircleSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  itemInfo: {
    flex: 1,
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 3,
  },
  itemTitleSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  itemSubText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  expedientePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expedientePillSelected: {
    backgroundColor: '#dbeafe',
  },
  expedienteText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  expedienteTextSelected: {
    color: '#0047a6',
    fontWeight: '700',
  },
  telefonoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  telefonoText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  specialtyBadgePill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  specialtyBadgeText: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '600',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: '#0047a6',
  },
  checkCircleInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#cbd5e1',
  },

  /* 3. Calendario & Horarios */
  calendarCardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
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
        elevation: 2,
      },
    }),
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthPillSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  monthPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  monthNavControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  daysHeaderText: {
    textAlign: 'center',
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  monthMatrixContainer: {
    width: '100%',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTouchable: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayCircleToday: {
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#0047a6',
  },
  dayCircleSelected: {
    backgroundColor: '#0047a6',
  },
  dayCircleDisabled: {
    opacity: 0.35,
  },
  dayNumberText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1e293b',
  },
  dayNumberTextSelected: {
    color: '#ffffff',
    fontWeight: '800',
  },
  dayNumberTextToday: {
    color: '#0047a6',
    fontWeight: '800',
  },
  dayNumberTextDisabled: {
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  dotIndicatorSmall: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047a6',
  },
  compactDateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  compactDateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  compactDateIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  compactDateSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  compactDateTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 1,
  },
  changeDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  changeDateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0047a6',
  },
  slotsSection: {
    marginTop: 4,
  },
  sectionSubtitleText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  slotChipSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  slotTimeText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  slotTimeTextSelected: {
    color: '#ffffff',
  },
  slotDurationText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748b',
    marginTop: 2,
  },
  slotDurationTextSelected: {
    color: '#bae6fd',
  },
  emptySlotsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  emptySlotsTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#334155',
    marginTop: 8,
    marginBottom: 4,
  },
  emptySlotsSub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17,
  },

  /* 4. Voucher & Formulario Confirmación */
  voucherCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  voucherHeader: {
    backgroundColor: '#eff6ff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#dbeafe',
  },
  voucherHeaderIcon: {
    marginRight: 7,
  },
  voucherHeaderText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
    letterSpacing: -0.2,
  },
  voucherBody: {
    padding: 14,
  },
  voucherRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  voucherIconCol: {
    width: 28,
    alignItems: 'center',
    marginTop: 2,
  },
  voucherLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  voucherValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  voucherSub: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
    marginTop: 1,
  },
  voucherDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  cardSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  tipoConsultaRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  tipoPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  tipoPillBtnSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  tipoPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  tipoPillTextSelected: {
    color: '#ffffff',
    fontWeight: '700',
  },
  textAreaField: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: '#0f172a',
    minHeight: 60,
    marginBottom: 12,
  },

  /* 5. Footer Navigation (sin paddingBottom fijo; viene de insets) */
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  footerBackBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBackBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  footerNextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  footerNextBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  footerConfirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  footerConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Loading & Empty States */
  centerLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 10,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },

  /* Modales Estilo Bottom Sheet (sin paddingBottom fijo; viene de insets) */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalBottomContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
    maxHeight: '82%',
  },
  modalDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    gap: 16,
  },
  yearStepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearTextInput: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    paddingHorizontal: 12,
    textAlign: 'center',
    minWidth: 80,
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  monthGridBtn: {
    width: '31%',
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  monthGridBtnActive: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  monthGridBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  monthGridBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  volverAHoyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  volverAHoyBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0047a6',
  },
});