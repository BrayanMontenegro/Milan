import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
  Modal,
  Dimensions,
  Platform,
  Alert,
  Keyboard,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, Ionicons } from '@web/icons';
import { supabase } from '../../database/supabase';
import NuevaCitaModal from '../../components/citas/NuevaCitaModal';
import EditarCitaModal from '../../components/citas/EditarCitaModal';
import CitaDetalleModal from '../../components/citas/CitaDetalleModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ITEM_WIDTH = 48;
const ITEM_MARGIN_RIGHT = 8;
const ITEM_TOTAL_SPACE = ITEM_WIDTH + ITEM_MARGIN_RIGHT;

const getFechaLocalISO = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function CitasScreen({ navigation }) {
  const [citas, setCitas] = useState([]);
  const [citasFiltradas, setCitasFiltradas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [todosEspecialistas, setTodosEspecialistas] = useState([]);

  // Filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState(''); // '', 'PROGRAMADA', 'COMPLETADA', 'CANCELADA'

  // Filtros de especialista
  const [especialistaFiltro, setEspecialistaFiltro] = useState(null);
  const [modalEspecialista, setModalEspecialista] = useState(false);
  const [busquedaEspecialista, setBusquedaEspecialista] = useState('');

  // Selector de Mes y Año
  const [modalMesAnio, setModalMesAnio] = useState(false);
  const [tempYear, setTempYear] = useState(new Date().getFullYear());
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);

  // Modales de Cita
  const [modalNuevaCitaVisible, setModalNuevaCitaVisible] = useState(false);
  const [citaSeleccionada, setCitaSeleccionada] = useState(null);
  const [modalDetalleVisible, setModalDetalleVisible] = useState(false);
  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  // Sincronizar barra de estado del sistema (batería, hora, señal en blanco con fondo #0047a6)
  useFocusEffect(
    useCallback(() => {
      RNStatusBar.setBarStyle('light-content', true);
      if (Platform.OS === 'android') {
        RNStatusBar.setBackgroundColor('#0047a6', true);
      }
      return () => {
        RNStatusBar.setBarStyle('dark-content', true);
        if (Platform.OS === 'android') {
          RNStatusBar.setBackgroundColor('#f8fafc', true);
        }
      };
    }, [])
  );

  // Generar fechas por mes
  const [fechaReferencia, setFechaReferencia] = useState(new Date());

  const generarFechasMes = (fechaRef) => {
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    const hoyStr = getFechaLocalISO(new Date());
    const diasSemana = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const dias = [];
    const totalDias = new Date(year, month + 1, 0).getDate();

    for (let d = 1; d <= totalDias; d++) {
      const date = new Date(year, month, d);
      const isoDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

      dias.push({
        isoDate,
        dia: d,
        diaSemana: diasSemana[date.getDay()],
        diaIndex: date.getDay(),
        esHoy: isoDate === hoyStr,
      });
    }
    return dias;
  };

  const [fechasStrip, setFechasStrip] = useState(() => generarFechasMes(new Date()));
  const [fechaFiltro, setFechaFiltro] = useState(() => getFechaLocalISO(new Date())); // Por defecto hoy local

  const [calendarViewportWidth, setCalendarViewportWidth] = useState(SCREEN_WIDTH - 60);
  const flatListRef = useRef(null);

  const centrarDia = useCallback((diaNumero, animated = true) => {
    if (!diaNumero || diaNumero < 1 || !flatListRef.current) return;
    const dayIndex = diaNumero - 1;
    try {
      flatListRef.current.scrollToIndex({
        index: dayIndex,
        viewPosition: 0.5,
        animated,
      });
    } catch (e) {
      try {
        const viewport = calendarViewportWidth > 0 ? calendarViewportWidth : (SCREEN_WIDTH - 60);
        const itemCenter = 4 + (dayIndex * ITEM_TOTAL_SPACE) + (ITEM_WIDTH / 2);
        const targetOffset = Math.max(0, itemCenter - (viewport / 2));
        flatListRef.current?.scrollToOffset({
          offset: targetOffset,
          animated,
        });
      } catch (err) { }
    }
  }, [calendarViewportWidth]);

  const cambiarMes = (incremento) => {
    const nueva = new Date(fechaReferencia);
    nueva.setMonth(nueva.getMonth() + incremento);
    setFechaReferencia(nueva);
    const nuevasFechas = generarFechasMes(nueva);
    setFechasStrip(nuevasFechas);

    const hoy = new Date();
    const esMesActual = nueva.getFullYear() === hoy.getFullYear() && nueva.getMonth() === hoy.getMonth();
    const diaObjetivo = esMesActual ? hoy.getDate() : 1;
    const y = nueva.getFullYear();
    const m = String(nueva.getMonth() + 1).padStart(2, '0');
    const d = String(diaObjetivo).padStart(2, '0');
    setFechaFiltro(`${y}-${m}-${d}`);

    setTimeout(() => {
      centrarDia(diaObjetivo, true);
    }, 80);
  };

  const seleccionarMesAnio = (mesIndex) => {
    const nuevaFecha = new Date(tempYear, mesIndex, 1);
    setFechaReferencia(nuevaFecha);
    const nuevasFechas = generarFechasMes(nuevaFecha);
    setFechasStrip(nuevasFechas);
    setModalMesAnio(false);

    const hoy = new Date();
    const esMesActual = tempYear === hoy.getFullYear() && mesIndex === hoy.getMonth();
    const diaObjetivo = esMesActual ? hoy.getDate() : 1;
    const y = tempYear;
    const m = String(mesIndex + 1).padStart(2, '0');
    const d = String(diaObjetivo).padStart(2, '0');
    setFechaFiltro(`${y}-${m}-${d}`);

    setTimeout(() => {
      centrarDia(diaObjetivo, false);
    }, 80);
  };

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const cargarCitas = async () => {
    try {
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
        .order('fecha_cita', { ascending: false })
        .order('hora_inicio', { ascending: true });

      if (error) {
        console.error("Error cargando citas:", error);
        return;
      }

      const list = data || [];
      setCitas(list);
      return list;
    } catch (error) {
      console.error("Error:", error);
      return [];
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useEffect(() => {
    cargarCitas();
    const cargarEspecialistas = async () => {
      try {
        const { data, error } = await supabase
          .from('especialistas')
          .select('id_especialista, nombres, apellidos, especialidades(nombre)')
          .eq('activo', true)
          .order('nombres', { ascending: true });

        if (!error) setTodosEspecialistas(data || []);
      } catch (error) {
        console.error("Error cargando especialistas:", error);
      }
    };
    cargarEspecialistas();
  }, []);

  const handleCambiarEstado = async (idCita, nuevoEstado) => {
    try {
      setCargandoDetalle(true);
      const { error } = await supabase
        .from('citas')
        .update({ estado: nuevoEstado })
        .eq('id_cita', idCita);

      if (error) throw error;

      setCitas(prev => prev.map(c => c.id_cita === idCita ? { ...c, estado: nuevoEstado } : c));
      setCitaSeleccionada(prev => prev ? { ...prev, estado: nuevoEstado } : null);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', `No se pudo cambiar el estado a ${nuevoEstado}.`);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const yaSeCentroInicialRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      yaSeCentroInicialRef.current = false;
      const hoy = new Date();
      const hoyIso = getFechaLocalISO(hoy);

      setFechaReferencia(hoy);
      setFechasStrip(generarFechasMes(hoy));
      setFechaFiltro(hoyIso);
      setBusqueda('');

      const hoyDia = hoy.getDate();
      setTimeout(() => centrarDia(hoyDia, false), 50);
      setTimeout(() => centrarDia(hoyDia, true), 200);
    }, [centrarDia])
  );

  // Asegurar centrado una sola vez al terminar de cargar los datos iniciales
  useEffect(() => {
    if (!cargando && !yaSeCentroInicialRef.current) {
      yaSeCentroInicialRef.current = true;
      const dia = parseInt(fechaFiltro.split('-')[2], 10);
      if (dia) {
        setTimeout(() => {
          centrarDia(dia, false);
        }, 50);
      }
    }
  }, [cargando]);

  const handleBusquedaChange = (texto) => {
    setBusqueda(texto);
    if (texto.trim() === '') {
      const hoy = new Date();
      const hoyIso = getFechaLocalISO(hoy);
      setFechaFiltro(hoyIso);
      setFechaReferencia(prev => {
        if (prev.getMonth() !== hoy.getMonth() || prev.getFullYear() !== hoy.getFullYear()) {
          setFechasStrip(generarFechasMes(hoy));
          setTimeout(() => {
            centrarDia(hoy.getDate(), true);
          }, 120);
          return hoy;
        } else {
          setTimeout(() => {
            centrarDia(hoy.getDate(), true);
          }, 50);
          return prev;
        }
      });
    }
  };

  // Efecto para aplicar todos los filtros combinados
  useEffect(() => {
    let resultado = citas;

    const removeAccents = (str) => {
      return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    };

    if (busqueda.trim()) {
      const textoMin = removeAccents(busqueda.toLowerCase());
      resultado = resultado.filter(c => {
        const pacienteNombre = removeAccents(`${c.pacientes?.nombres || ''} ${c.pacientes?.apellidos || ''}`.toLowerCase());
        const pacienteCodigo = removeAccents(`${c.pacientes?.codigo_expediente || ''}`.toLowerCase());
        const especialistaNombre = removeAccents(`${c.especialistas?.nombres || ''} ${c.especialistas?.apellidos || ''}`.toLowerCase());

        return pacienteNombre.includes(textoMin) ||
          pacienteCodigo.includes(textoMin) ||
          especialistaNombre.includes(textoMin);
      });

      // Mover el calendario al primer resultado
      if (resultado.length > 0 && resultado[0].fecha_cita) {
        const primeraFecha = resultado[0].fecha_cita;
        if (primeraFecha !== fechaFiltro) {
          setTimeout(() => {
            setFechaFiltro(primeraFecha);
            const [y, m, d] = primeraFecha.split('-');
            const diaNum = parseInt(d, 10);
            const dateObj = new Date(parseInt(y, 10), parseInt(m, 10) - 1, diaNum);

            setFechaReferencia(prev => {
              if (prev.getMonth() !== dateObj.getMonth() || prev.getFullYear() !== dateObj.getFullYear()) {
                setFechasStrip(generarFechasMes(dateObj));
                setTimeout(() => {
                  centrarDia(diaNum, true);
                }, 120);
                return dateObj;
              } else {
                setTimeout(() => {
                  centrarDia(diaNum, true);
                }, 50);
                return prev;
              }
            });
          }, 0);
        }
      }
    } else {
      // Si el usuario no está buscando por texto, filtramos por la fecha seleccionada
      if (fechaFiltro) {
        resultado = resultado.filter(c => c.fecha_cita === fechaFiltro);
      }
    }

    if (especialistaFiltro) {
      resultado = resultado.filter(c => c.especialistas?.id_especialista === especialistaFiltro);
    }

    if (filtroEstado) {
      if (filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') {
        resultado = resultado.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA');
      } else {
        resultado = resultado.filter(c => c.estado === filtroEstado);
      }
    }

    setCitasFiltradas(resultado);
  }, [busqueda, fechaFiltro, citas, especialistaFiltro, filtroEstado]);

  const onRefresh = () => {
    setRefrescando(true);
    cargarCitas();
  };

  // Métricas calculadas para la fecha seleccionada
  const citasBaseFecha = useMemo(() => {
    let base = citas;
    if (!busqueda.trim() && fechaFiltro) {
      base = base.filter(c => c.fecha_cita === fechaFiltro);
    }
    if (especialistaFiltro) {
      base = base.filter(c => c.especialistas?.id_especialista === especialistaFiltro);
    }
    return base;
  }, [citas, busqueda, fechaFiltro, especialistaFiltro]);

  const totalCitasFecha = citasBaseFecha.length;
  const citasProgramadas = citasBaseFecha.filter(c => c.estado === 'PROGRAMADA').length;
  const citasCompletadas = citasBaseFecha.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA').length;
  const citasCanceladas = citasBaseFecha.filter(c => c.estado === 'CANCELADA').length;

  const diasConCitasSet = useMemo(() => {
    const s = new Set();
    citas.forEach(c => {
      if (c.fecha_cita) s.add(c.fecha_cita);
    });
    return s;
  }, [citas]);

  const especialistaSeleccionadoObj = todosEspecialistas.find(e => e.id_especialista === especialistaFiltro);

  const formatFecha = (fechaStr) => {
    if (!fechaStr) return '';
    const [year, month, day] = fechaStr.split('-');
    return `${day}/${month}/${year}`;
  };

  const formatHoraAmPm = (horaStr) => {
    if (!horaStr) return '';
    const partes = horaStr.split(':');
    let horas = parseInt(partes[0], 10);
    const minutos = partes[1] || '00';
    const ampm = horas >= 12 ? 'PM' : 'AM';
    horas = horas % 12;
    horas = horas ? horas : 12;
    return `${horas}:${minutos} ${ampm}`;
  };

  const formatearFechaLargaHeader = (fechaStr) => {
    if (!fechaStr) return '';
    const [year, month, day] = fechaStr.split('-');
    const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    return `${dias[date.getDay()]}, ${parseInt(day, 10)} de ${meses[date.getMonth()]}`;
  };

  const renderItem = ({ item }) => {
    let estadoColor = '#0047a6';
    let estadoBg = '#eff6ff';
    let dotColor = '#0047a6';
    let estadoLabel = 'Programada';

    if (item.estado === 'PROGRAMADA') {
      estadoColor = '#0047a6';
      estadoBg = '#eff6ff';
      dotColor = '#0047a6';
      estadoLabel = 'Programada';
    } else if (item.estado === 'COMPLETADA' || item.estado === 'ATENDIDA') {
      estadoColor = '#059669';
      estadoBg = '#ecfdf5';
      dotColor = '#059669';
      estadoLabel = 'Atendida';
    } else if (item.estado === 'CANCELADA') {
      estadoColor = '#dc2626';
      estadoBg = '#fef2f2';
      dotColor = '#dc2626';
      estadoLabel = 'Cancelada';
    }

    const especialidadDoctor = item.especialistas?.especialidades?.nombre;

    return (
      <TouchableOpacity
        style={styles.citaCard}
        activeOpacity={0.88}
        onPress={() => {
          Keyboard.dismiss();
          setCitaSeleccionada(item);
          setModalDetalleVisible(true);
        }}
      >
        <View style={styles.cardMainRow}>
          {/* Bloque de Hora */}
          <View style={styles.timeBadgeContainer}>
            <View style={styles.timeBadgeBox}>
              <Feather name="clock" size={13} color="#0047a6" style={{ marginBottom: 2 }} />
              <Text style={styles.timeTextStart}>{formatHoraAmPm(item.hora_inicio)}</Text>
              {item.hora_fin && (
                <Text style={styles.timeTextEnd}>{formatHoraAmPm(item.hora_fin)}</Text>
              )}
            </View>
          </View>

          {/* Información Central de la Cita */}
          <View style={styles.citaInfoCol}>
            {/* Paciente y Estado */}
            <View style={styles.pacienteRow}>
              <Text style={styles.pacienteNombre} numberOfLines={1}>
                {item.pacientes?.nombres} {item.pacientes?.apellidos}
              </Text>
              <View style={[styles.statusBadgePill, { backgroundColor: estadoBg }]}>
                <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
                <Text style={[styles.statusText, { color: estadoColor }]}>{estadoLabel}</Text>
              </View>
            </View>

            {/* Expediente y Tipo de Consulta */}
            <View style={styles.metaRow}>
              <View style={styles.expedienteBadge}>
                <Feather name="file-text" size={10} color="#0047a6" style={{ marginRight: 3 }} />
                <Text style={styles.expedienteBadgeText}>
                  {item.pacientes?.codigo_expediente || 'S/E'}
                </Text>
              </View>

              {item.tipo_consulta && (
                <View style={styles.tipoConsultaBadge}>
                  <Text style={styles.tipoConsultaText}>{item.tipo_consulta}</Text>
                </View>
              )}
            </View>

            {/* Doctor y Especialidad */}
            <View style={styles.doctorRow}>
              <Feather name="user-check" size={12} color="#0047a6" style={{ marginRight: 5 }} />
              <Text style={styles.doctorText} numberOfLines={1}>
                Dr/a. {item.especialistas?.nombres} {item.especialistas?.apellidos}
                {especialidadDoctor ? ` • ${especialidadDoctor}` : ''}
              </Text>
            </View>

            {/* Motivo de la Cita (Si existe) */}
            {item.motivo ? (
              <View style={styles.motivoRow}>
                <Feather name="activity" size={11} color="#64748b" style={{ marginRight: 4 }} />
                <Text style={styles.motivoText} numberOfLines={1}>
                  {item.motivo}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Flecha Chevron */}
          <View style={styles.chevronCol}>
            <Feather name="chevron-right" size={18} color="#94a3b8" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const hoyIso = getFechaLocalISO(new Date());
  const noEsHoy = fechaFiltro !== hoyIso;

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* ========================================================
          1. HERO HEADER AZUL (Continuación de cabecera clínica)
          ======================================================== */}
      <View style={styles.heroSection}>
        <View style={styles.heroGlowWide} pointerEvents="none" />
        <View style={styles.heroGlowRight} pointerEvents="none" />

        <View style={styles.heroContent}>
          {/* Título de la Sección */}
          <View style={styles.heroTitleContainer}>
            <Text style={styles.heroSubtitle}>Agenda Médica</Text>
            <Text style={styles.heroTitle}>Control de Citas</Text>
          </View>

          {/* Chips Interactivos de Estado (Filtros Rápidos) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.metricsScrollView}
          >
            {/* Todas */}
            <TouchableOpacity
              style={[
                styles.metricChip,
                !filtroEstado && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado('')}
            >
              <Feather
                name="calendar"
                size={13}
                color={!filtroEstado ? "#0047a6" : "#bae6fd"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, !filtroEstado && styles.metricChipCountActive]}>
                {totalCitasFecha}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && styles.metricChipLabelActive]}>
                Todas
              </Text>
            </TouchableOpacity>

            {/* Programadas */}
            <TouchableOpacity
              style={[
                styles.metricChip,
                filtroEstado === 'PROGRAMADA' && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado(filtroEstado === 'PROGRAMADA' ? '' : 'PROGRAMADA')}
            >
              <Feather
                name="clock"
                size={13}
                color={filtroEstado === 'PROGRAMADA' ? "#0284c7" : "#7dd3fc"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, filtroEstado === 'PROGRAMADA' && styles.metricChipCountActive]}>
                {citasProgramadas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'PROGRAMADA' && styles.metricChipLabelActive]}>
                Programadas
              </Text>
            </TouchableOpacity>

            {/* Atendidas */}
            <TouchableOpacity
              style={[
                styles.metricChip,
                (filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado((filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') ? '' : 'ATENDIDA')}
            >
              <Feather
                name="check-circle"
                size={13}
                color={(filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') ? "#059669" : "#86efac"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, (filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') && styles.metricChipCountActive]}>
                {citasCompletadas}
              </Text>
              <Text style={[styles.metricChipLabel, (filtroEstado === 'ATENDIDA' || filtroEstado === 'COMPLETADA') && styles.metricChipLabelActive]}>
                Atendidas
              </Text>
            </TouchableOpacity>

            {/* Canceladas */}
            <TouchableOpacity
              style={[
                styles.metricChip,
                filtroEstado === 'CANCELADA' && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado(filtroEstado === 'CANCELADA' ? '' : 'CANCELADA')}
            >
              <Feather
                name="x-circle"
                size={13}
                color={filtroEstado === 'CANCELADA' ? "#dc2626" : "#fca5a5"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, filtroEstado === 'CANCELADA' && styles.metricChipCountActive]}>
                {citasCanceladas}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'CANCELADA' && styles.metricChipLabelActive]}>
                Canceladas
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Transición Ondulada SVG hacia el fondo */}
        <View style={styles.heroWaveWrapper}>
          <Svg width="100%" height={24} viewBox="0 0 400 24" preserveAspectRatio="none">
            <Path
              fill="#f8fafc"
              d="M 0,12 C 110,4 230,24 400,14 L 400,24 L 0,24 Z"
            />
          </Svg>
        </View>
      </View>

      {/* ========================================================
          2. CONTENIDO PRINCIPAL: CALENDARIO, BÚSQUEDA Y LISTA (SCROLLABLE)
          ======================================================== */}
      <View style={styles.mainContainer}>
        <FlatList
          data={cargando ? [] : citasFiltradas}
          keyExtractor={(item) => item.id_cita.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={onRefresh}
              colors={["#0047a6"]}
              tintColor="#0047a6"
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeaderWrapper}>
              {/* TARJETA DEL CALENDARIO MODERNO */}
              <View style={styles.calendarCard}>
                {/* Header del Calendario (Mes / Año y Controles) */}
                <View style={styles.monthHeaderRow}>
                  <TouchableOpacity
                    onPress={() => {
                      Keyboard.dismiss();
                      setTempYear(fechaReferencia.getFullYear());
                      setModalMesAnio(true);
                    }}
                    style={styles.monthPillSelector}
                    activeOpacity={0.8}
                  >
                    <Feather name="calendar" size={15} color="#0047a6" style={{ marginRight: 6 }} />
                    <Text style={styles.monthPillText}>
                      {mesesNombres[fechaReferencia.getMonth()]} {fechaReferencia.getFullYear()}
                    </Text>
                    <Feather name="chevron-down" size={14} color="#64748b" style={{ marginLeft: 4 }} />
                  </TouchableOpacity>

                  <View style={styles.monthRightControls}>
                    {noEsHoy && (
                      <TouchableOpacity
                        style={styles.hoyQuickBtn}
                        activeOpacity={0.8}
                        onPress={() => {
                          Keyboard.dismiss();
                          const hoy = new Date();
                          const hoyIso = getFechaLocalISO(hoy);
                          setFechaReferencia(hoy);
                          setFechasStrip(generarFechasMes(hoy));
                          setFechaFiltro(hoyIso);
                          setBusqueda('');
                          centrarDia(hoy.getDate(), true);
                        }}
                      >
                        <Text style={styles.hoyQuickBtnText}>Hoy</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      onPress={() => {
                        Keyboard.dismiss();
                        cambiarMes(-1);
                      }}
                      style={styles.monthNavBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Feather name="chevron-left" size={18} color="#334155" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        Keyboard.dismiss();
                        cambiarMes(1);
                      }}
                      style={styles.monthNavBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Feather name="chevron-right" size={18} color="#334155" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.monthNavBtn, isCalendarExpanded && styles.monthNavBtnActive]}
                      onPress={() => {
                        Keyboard.dismiss();
                        const nextState = !isCalendarExpanded;
                        setIsCalendarExpanded(nextState);
                        if (!nextState && fechaFiltro) {
                          const diaSeleccionado = parseInt(fechaFiltro.split('-')[2], 10);
                          setTimeout(() => {
                            centrarDia(diaSeleccionado, false);
                          }, 50);
                        }
                      }}
                    >
                      <Feather
                        name={isCalendarExpanded ? "minimize-2" : "grid"}
                        size={15}
                        color={isCalendarExpanded ? "#0047a6" : "#334155"}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Vista Expandida en Cuadrícula Mensual */}
                {isCalendarExpanded ? (
                  <View style={styles.expandedCalendarContainer}>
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

                              const isSelected = fechaFiltro === item.isoDate;
                              const tieneCitas = diasConCitasSet.has(item.isoDate);

                              return (
                                <View key={item.isoDate} style={styles.dayCol}>
                                  <TouchableOpacity
                                    style={styles.dayTouchable}
                                    activeOpacity={0.8}
                                    onPress={() => {
                                      Keyboard.dismiss();
                                      setFechaFiltro(item.isoDate);
                                      setBusqueda('');
                                      setIsCalendarExpanded(false);
                                      setTimeout(() => {
                                        centrarDia(item.dia, false);
                                      }, 50);
                                    }}
                                  >
                                    <View style={[
                                      styles.dayCircleExpanded,
                                      item.esHoy && styles.dayCircleToday,
                                      isSelected && styles.dayCircleSelected
                                    ]}>
                                      <Text style={[
                                        styles.dayNumberText,
                                        item.esHoy && styles.dayNumberTodayText,
                                        isSelected && styles.dayTextSelected
                                      ]}>
                                        {item.dia}
                                      </Text>
                                      {tieneCitas && (
                                        <View style={[
                                          styles.dotIndicator,
                                          isSelected && styles.dotIndicatorSelected
                                        ]} />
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
                  /* Vista Horizontal de Días (Strip) */
                  <FlatList
                    ref={flatListRef}
                    horizontal
                    nestedScrollEnabled={true}
                    showsHorizontalScrollIndicator={false}
                    data={fechasStrip}
                    extraData={fechaFiltro}
                    keyExtractor={(item) => item.isoDate}
                    initialNumToRender={32}
                    maxToRenderPerBatch={32}
                    windowSize={11}
                    onScrollToIndexFailed={(info) => {
                      setTimeout(() => {
                        try {
                          flatListRef.current?.scrollToIndex({
                            index: info.index,
                            viewPosition: 0.5,
                            animated: false,
                          });
                        } catch (e) {
                          const itemCenter = 4 + (info.index * ITEM_TOTAL_SPACE) + (ITEM_WIDTH / 2);
                          const viewport = calendarViewportWidth > 0 ? calendarViewportWidth : (SCREEN_WIDTH - 60);
                          flatListRef.current?.scrollToOffset({
                            offset: Math.max(0, itemCenter - (viewport / 2)),
                            animated: false,
                          });
                        }
                      }, 80);
                    }}
                    onLayout={(e) => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 0) {
                        setCalendarViewportWidth(prev => (Math.abs(prev - w) > 2 ? w : prev));
                      }
                    }}
                    getItemLayout={(data, index) => ({
                      length: ITEM_TOTAL_SPACE,
                      offset: 4 + (ITEM_TOTAL_SPACE * index),
                      index,
                    })}
                    contentContainerStyle={styles.calendarListContent}
                    renderItem={({ item }) => {
                      const isSelected = fechaFiltro === item.isoDate;
                      const tieneCitas = diasConCitasSet.has(item.isoDate);
                      return (
                        <TouchableOpacity
                          style={[
                            styles.dayItemPill,
                            isSelected && styles.dayItemPillSelected,
                            item.esHoy && !isSelected && styles.dayItemPillToday
                          ]}
                          activeOpacity={0.8}
                          onPress={() => {
                            if (fechaFiltro !== item.isoDate) {
                              setFechaFiltro(item.isoDate);
                              if (busqueda !== '') {
                                setBusqueda('');
                              }
                              centrarDia(item.dia, true);
                            }
                          }}
                        >
                          <Text style={[
                            styles.dayNameText,
                            isSelected && styles.dayNameTextSelected,
                            item.esHoy && !isSelected && styles.dayNameTextToday
                          ]}>
                            {item.diaSemana}
                          </Text>

                          <Text style={[
                            styles.dayNumberText,
                            isSelected && styles.dayNumberTextSelected,
                            item.esHoy && !isSelected && styles.dayNumberTodayText
                          ]}>
                            {item.dia}
                          </Text>

                          {tieneCitas && (
                            <View style={[
                              styles.dotIndicatorStrip,
                              isSelected && styles.dotIndicatorStripSelected
                            ]} />
                          )}
                        </TouchableOpacity>
                      );
                    }}
                  />
                )}
              </View>

              {/* BARRA DE BÚSQUEDA Y FILTRO DE ESPECIALISTA */}
              <View style={styles.searchCard}>
                <View style={styles.searchInputRow}>
                  <Feather name="search" size={17} color="#0047a6" style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar por paciente, expediente o doctor..."
                    value={busqueda}
                    onChangeText={handleBusquedaChange}
                    placeholderTextColor="#94a3b8"
                    onFocus={() => {
                      if (isCalendarExpanded) {
                        setIsCalendarExpanded(false);
                      }
                    }}
                  />
                  {busqueda.length > 0 && (
                    <TouchableOpacity
                      onPress={() => {
                        handleBusquedaChange('');
                        Keyboard.dismiss();
                      }}
                      style={{ padding: 4 }}
                    >
                      <Feather name="x" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Fila de Selector de Especialista y Reset */}
                <View style={styles.filterOptionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.especialistaFilterBtn,
                      especialistaFiltro && styles.especialistaFilterBtnActive
                    ]}
                    activeOpacity={0.8}
                    onPress={() => {
                      Keyboard.dismiss();
                      setModalEspecialista(true);
                    }}
                  >
                    <Feather
                      name="user-check"
                      size={13}
                      color={especialistaFiltro ? "#0047a6" : "#64748b"}
                      style={{ marginRight: 5 }}
                    />
                    <Text
                      style={[
                        styles.especialistaFilterText,
                        especialistaFiltro && styles.especialistaFilterTextActive
                      ]}
                      numberOfLines={1}
                    >
                      {especialistaSeleccionadoObj
                        ? `Dr/a. ${especialistaSeleccionadoObj.nombres.split(' ')[0]} ${especialistaSeleccionadoObj.apellidos.split(' ')[0]}`
                        : "Todos los especialistas"}
                    </Text>
                    <Feather
                      name="chevron-down"
                      size={13}
                      color={especialistaFiltro ? "#0047a6" : "#94a3b8"}
                      style={{ marginLeft: 4 }}
                    />
                  </TouchableOpacity>

                  {(especialistaFiltro || filtroEstado || busqueda) && (
                    <TouchableOpacity
                      style={styles.resetFiltersBtn}
                      onPress={() => {
                        Keyboard.dismiss();
                        setEspecialistaFiltro(null);
                        setFiltroEstado('');
                        setBusqueda('');
                      }}
                    >
                      <Feather name="refresh-ccw" size={11} color="#dc2626" style={{ marginRight: 3 }} />
                      <Text style={styles.resetFiltersText}>Limpiar</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Resumen de Resultados / Encabezado de la Lista */}
              <View style={styles.resultsInfoRow}>
                <Text style={styles.resultsCounterText}>
                  {busqueda.trim()
                    ? `${citasFiltradas.length} ${citasFiltradas.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}`
                    : `${formatearFechaLargaHeader(fechaFiltro)} • ${citasFiltradas.length} ${citasFiltradas.length === 1 ? 'cita' : 'citas'}`}
                </Text>
                <TouchableOpacity onPress={onRefresh} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name="rotate-cw" size={13} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>
          }
          ListEmptyComponent={
            cargando ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#0047a6" />
                <Text style={styles.loadingText}>Cargando agenda médica...</Text>
              </View>
            ) : (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons name="calendar-blank-outline" size={32} color="#94a3b8" />
                </View>
                <Text style={styles.emptyTitle}>No hay citas para esta fecha</Text>
                <Text style={styles.emptySubtitle}>
                  {busqueda.trim() || especialistaFiltro || filtroEstado
                    ? 'No se encontraron citas con los filtros o términos seleccionados.'
                    : 'No hay citas médicas registradas en la agenda para el día seleccionado.'}
                </Text>
              </View>
            )
          }
        />
      </View>

      {/* FAB - Floating Action Button (Agendar Cita) */}
      <TouchableOpacity
        style={styles.fabButton}
        activeOpacity={0.88}
        onPress={() => {
          Keyboard.dismiss();
          setModalNuevaCitaVisible(true);
        }}
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </TouchableOpacity>

      {/* ========================================================
          3. MODALES DE SELECCIÓN Y GESTIÓN DE CITAS
          ======================================================== */}

      {/* Modal Bottom Sheet - Selector de Especialista */}
      <Modal visible={modalEspecialista} transparent={true} animationType="fade" onRequestClose={() => setModalEspecialista(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalEspecialista(false)}>
          <View style={styles.modalBottomContent}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Filtrar por Especialista</Text>
              <TouchableOpacity onPress={() => setModalEspecialista(false)} style={styles.modalCloseCircle}>
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchRow}>
              <Feather name="search" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Buscar especialista por nombre..."
                placeholderTextColor="#94a3b8"
                value={busquedaEspecialista}
                onChangeText={setBusquedaEspecialista}
              />
            </View>

            <FlatList
              data={[
                { id_especialista: null, nombres: 'Todos los especialistas', apellidos: '' },
                ...todosEspecialistas
              ].filter(e =>
                `${e.nombres} ${e.apellidos}`.toLowerCase().includes(busquedaEspecialista.toLowerCase())
              )}
              keyExtractor={item => item.id_especialista ? item.id_especialista.toString() : 'todos'}
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 340 }}
              renderItem={({ item }) => {
                const isSelected = especialistaFiltro === item.id_especialista;
                return (
                  <TouchableOpacity
                    style={[styles.modalOptionItem, isSelected && styles.modalOptionItemSelected]}
                    onPress={() => {
                      setEspecialistaFiltro(item.id_especialista);
                      setModalEspecialista(false);
                      setBusquedaEspecialista('');
                    }}
                  >
                    <View style={styles.modalOptionLeft}>
                      <View style={[styles.modalAvatarMini, isSelected && styles.modalAvatarMiniSelected]}>
                        <Text style={[styles.modalAvatarMiniText, isSelected && { color: '#ffffff' }]}>
                          {item.id_especialista ? item.nombres.charAt(0).toUpperCase() : '★'}
                        </Text>
                      </View>
                      <View>
                        <Text style={[styles.modalOptionTitle, isSelected && styles.modalOptionTitleSelected]}>
                          {item.id_especialista ? `Dr/a. ${item.nombres} ${item.apellidos}` : 'Todos los especialistas'}
                        </Text>
                        {item.especialidades?.nombre && (
                          <Text style={styles.modalOptionSubtitle}>{item.especialidades.nombre}</Text>
                        )}
                      </View>
                    </View>
                    {isSelected && (
                      <View style={styles.modalCheckCircle}>
                        <Feather name="check" size={14} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Bottom Sheet - Selector de Mes y Año */}
      <Modal visible={modalMesAnio} transparent={true} animationType="fade" onRequestClose={() => setModalMesAnio(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalMesAnio(false)}>
          <View style={styles.modalBottomContent}>
            <View style={styles.modalDragHandle} />

            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Explorar Calendario</Text>
              <TouchableOpacity onPress={() => setModalMesAnio(false)} style={styles.modalCloseCircle}>
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* Selector de Año */}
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

            {/* Cuadrícula de 12 Meses */}
            <View style={styles.monthsGrid}>
              {mesesNombres.map((mes, index) => {
                const isActive = index === fechaReferencia.getMonth() && tempYear === fechaReferencia.getFullYear();

                const mesTieneCitas = citas.some(c => {
                  if (!c.fecha_cita) return false;
                  const dateParts = c.fecha_cita.split('-');
                  if (dateParts.length === 3) {
                    return parseInt(dateParts[0], 10) === parseInt(tempYear, 10) &&
                      parseInt(dateParts[1], 10) === index + 1;
                  }
                  return false;
                });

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
                    {mesTieneCitas && (
                      <View style={[styles.monthDotIndicator, isActive && { backgroundColor: '#ffffff' }]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Botón Volver a Hoy */}
            <TouchableOpacity
              style={styles.volverAHoyBtn}
              activeOpacity={0.85}
              onPress={() => {
                const hoy = new Date();
                const hoyIso = getFechaLocalISO(hoy);
                setFechaReferencia(hoy);
                setFechasStrip(generarFechasMes(hoy));
                setFechaFiltro(hoyIso);
                setModalMesAnio(false);
                centrarDia(hoy.getDate(), true);
              }}
            >
              <Feather name="calendar" size={16} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.volverAHoyBtnText}>Volver a la fecha actual (Hoy)</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Nueva Cita */}
      <NuevaCitaModal
        visible={modalNuevaCitaVisible}
        onClose={() => setModalNuevaCitaVisible(false)}
        onCitaCreada={() => {
          cargarCitas();
        }}
      />

      {/* Modal Editar Cita */}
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

      {/* Modal Detalle Cita */}
      <CitaDetalleModal
        visible={modalDetalleVisible}
        cita={citaSeleccionada}
        onClose={() => setModalDetalleVisible(false)}
        onEdit={(cita) => {
          setModalDetalleVisible(false);
          setModalEditarVisible(true);
        }}
        onCambiarEstado={handleCambiarEstado}
        cargando={cargandoDetalle}
      />
    </View>
  );
}

// =========================================================================
// Estilos Modernos y Clínicos para Citas
// =========================================================================

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },

  /* 1. Hero Section */
  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingTop: 8,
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
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  heroTitleContainer: {
    marginBottom: 14,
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

  /* 2. Main Container */
  mainContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 8,
  },

  /* Tarjeta de Calendario */
  calendarCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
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
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthPillSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
    flexShrink: 1,
    marginRight: 6,
  },
  monthPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
    letterSpacing: -0.2,
  },
  monthRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  hoyQuickBtn: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  hoyQuickBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  monthNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavBtnActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  calendarListContent: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  dayItemPill: {
    width: ITEM_WIDTH,
    height: 62,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginRight: ITEM_MARGIN_RIGHT,
  },
  dayItemPillSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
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
  dayItemPillToday: {
    borderColor: '#0047a6',
    borderWidth: 1.5,
  },
  dayNameText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 2,
  },
  dayNameTextSelected: {
    color: '#bae6fd',
    fontWeight: '700',
  },
  dayNameTextToday: {
    color: '#0047a6',
  },
  dayNumberText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  dayNumberTextSelected: {
    color: '#ffffff',
  },
  dayNumberTodayText: {
    color: '#0047a6',
    fontWeight: '800',
  },
  dotIndicatorStrip: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#0047a6',
    marginTop: 2,
  },
  dotIndicatorStripSelected: {
    backgroundColor: '#fbbf24',
  },

  /* Calendario Expandido */
  expandedCalendarContainer: {
    paddingTop: 6,
    paddingBottom: 2,
  },
  daysHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  daysHeaderText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '700',
    textAlign: 'center',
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
  dayCircleExpanded: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayCircleSelected: {
    backgroundColor: '#0047a6',
  },
  dayCircleToday: {
    borderWidth: 1.5,
    borderColor: '#0047a6',
    backgroundColor: '#eff6ff',
  },
  dayTextSelected: {
    color: '#ffffff',
    fontWeight: '800',
  },
  dotIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047a6',
  },
  dotIndicatorSelected: {
    backgroundColor: '#fbbf24',
  },

  /* Tarjeta de Búsqueda y Filtros */
  searchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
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
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
    height: '100%',
    paddingVertical: 0,
  },
  filterOptionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  especialistaFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    maxWidth: 220,
  },
  especialistaFilterBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  especialistaFilterText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  especialistaFilterTextActive: {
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

  /* Encabezado de Resultados */
  resultsInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  resultsCounterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },

  /* Lista de Citas */
  listHeaderWrapper: {
    paddingBottom: 4,
  },
  listContainer: {
    paddingBottom: 95,
    flexGrow: 1,
  },
  citaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 13,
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
  timeBadgeContainer: {
    marginRight: 12,
  },
  timeBadgeBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 68,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  timeTextStart: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0047a6',
  },
  timeTextEnd: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 1,
  },
  citaInfoCol: {
    flex: 1,
  },
  pacienteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pacienteNombre: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    marginRight: 8,
    letterSpacing: -0.2,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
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
  metaRow: {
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
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0047a6',
  },
  tipoConsultaBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tipoConsultaText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  doctorText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
    flex: 1,
  },
  motivoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  motivoText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
    flex: 1,
  },
  chevronCol: {
    paddingLeft: 6,
  },

  /* FAB Button */
  fabButton: {
    position: 'absolute',
    bottom: 26,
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

  /* Estados de Carga y Vacío */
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
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },

  /* Modales Estilo Bottom Sheet */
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
    paddingBottom: Platform.OS === 'ios' ? 35 : 20,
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
  modalSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
  },
  modalOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalOptionItemSelected: {
    backgroundColor: '#eff6ff',
  },
  modalOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalAvatarMini: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  modalAvatarMiniSelected: {
    backgroundColor: '#0047a6',
  },
  modalAvatarMiniText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0047a6',
  },
  modalOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  modalOptionTitleSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  modalOptionSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  modalCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Year Stepper Modal */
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
  monthDotIndicator: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047a6',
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
