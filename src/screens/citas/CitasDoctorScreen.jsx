import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  Keyboard,
  Alert,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import NuevaCitaModal from '../../components/citas/NuevaCitaModal';
import EditarCitaModal from '../../components/citas/EditarCitaModal';
import CitaDetalleModal from '../../components/citas/CitaDetalleModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ITEM_WIDTH = SCREEN_WIDTH / 6.5;

const getFechaLocalISO = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function CitasDoctorScreen({ navigation }) {
  const { usuario, perfil } = useAuth();
  const insets = useSafeAreaInsets();
  const rolUsuario = (perfil?.roles?.nombre || '').toUpperCase();
  const esAdmin = rolUsuario === 'ADMINISTRADOR' || rolUsuario === 'ADMIN';

  const [especialistaActual, setEspecialistaActual] = useState(null);
  const [todosEspecialistas, setTodosEspecialistas] = useState([]);
  const [idDoctorSeleccionado, setIdDoctorSeleccionado] = useState(null);

  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorEspecialista, setErrorEspecialista] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [fechaReferencia, setFechaReferencia] = useState(new Date());
  const [fechaFiltro, setFechaFiltro] = useState(() => getFechaLocalISO(new Date()));
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);
  const [modalMesAnio, setModalMesAnio] = useState(false);
  const [tempYear, setTempYear] = useState(new Date().getFullYear());

  const [modalEspecialista, setModalEspecialista] = useState(false);
  const [busquedaEspecialista, setBusquedaEspecialista] = useState('');

  const [modalNuevaCitaVisible, setModalNuevaCitaVisible] = useState(false);
  const [modalDetalleVisible, setModalDetalleVisible] = useState(false);
  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [citaSeleccionada, setCitaSeleccionada] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const flatListRef = useRef(null);

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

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

  const centrarDia = (dia, animado = true) => {
    if (!dia || dia < 1) return;
    const ejecutar = () => {
      try {
        if (flatListRef.current) {
          flatListRef.current.scrollToIndex({
            index: Math.max(0, dia - 1),
            animated: animado,
            viewPosition: 0.5,
          });
        }
      } catch (e) {
        try {
          const itemCenter = ((dia - 1) * ITEM_WIDTH) + (ITEM_WIDTH / 2);
          flatListRef.current?.scrollToOffset({
            offset: Math.max(0, itemCenter - (SCREEN_WIDTH / 2)),
            animated: animado,
          });
        } catch (err) { }
      }
    };

    ejecutar();
    requestAnimationFrame(ejecutar);
    setTimeout(ejecutar, 60);
    setTimeout(ejecutar, 180);
    setTimeout(ejecutar, 350);
  };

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

  const cargarTodosEspecialistas = async () => {
    try {
      const { data, error } = await supabase
        .from('especialistas')
        .select(`
          id_especialista,
          nombres,
          apellidos,
          id_especialidad,
          activo,
          especialidades (
            id_especialidad,
            nombre
          )
        `)
        .eq('activo', true)
        .order('nombres', { ascending: true });

      if (!error && data) {
        setTodosEspecialistas(data);
        return data;
      }
      return [];
    } catch (err) {
      console.error('Error cargando todos los especialistas:', err);
      return [];
    }
  };

  const cargarCitas = async (idDoctor) => {
    if (!idDoctor) {
      setCitas([]);
      setCargando(false);
      setRefrescando(false);
      return [];
    }

    try {
      setCargando(true);
      setErrorEspecialista(false);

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
        .eq('id_especialista', idDoctor)
        .order('fecha_cita', { ascending: false })
        .order('hora_inicio', { ascending: true });

      if (error) {
        console.error('Error cargando citas del doctor:', error);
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

  const inicializarDoctor = async () => {
    if (!usuario?.id) return;
    try {
      const doctores = await cargarTodosEspecialistas();

      const { data: miEsp, error: espError } = await supabase
        .from('especialistas')
        .select(`
          id_especialista,
          nombres,
          apellidos,
          id_especialidad,
          especialidades (
            id_especialidad,
            nombre
          )
        `)
        .eq('id_usuario', usuario.id)
        .maybeSingle();

      if (miEsp && miEsp.id_especialista) {
        setEspecialistaActual(miEsp);
        setIdDoctorSeleccionado(miEsp.id_especialista);
        await cargarCitas(miEsp.id_especialista);
      } else if (esAdmin && doctores.length > 0) {
        const primerDoc = doctores[0];
        setEspecialistaActual(primerDoc);
        setIdDoctorSeleccionado(primerDoc.id_especialista);
        await cargarCitas(primerDoc.id_especialista);
      } else {
        setErrorEspecialista(true);
        setCargando(false);
      }
    } catch (err) {
      console.error('Error al inicializar doctor:', err);
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      const hoy = new Date();
      const hoyIso = getFechaLocalISO(hoy);
      setFechaReferencia(hoy);
      setFechasStrip(generarFechasMes(hoy));
      setFechaFiltro(hoyIso);
      setBusqueda('');
      inicializarDoctor();
      centrarDia(hoy.getDate(), false);
      setTimeout(() => centrarDia(hoy.getDate(), false), 100);
      setTimeout(() => centrarDia(hoy.getDate(), true), 350);
    }, [usuario?.id])
  );

  const onRefresh = () => {
    setRefrescando(true);
    if (idDoctorSeleccionado) {
      cargarCitas(idDoctorSeleccionado);
    } else {
      inicializarDoctor();
    }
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
      Alert.alert('Error', `No se pudo cambiar el estado a ${nuevoEstado}.`);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const citasFiltradas = useMemo(() => {
    let resultado = citas;

    if (!busqueda.trim() && fechaFiltro) {
      resultado = resultado.filter(c => c.fecha_cita === fechaFiltro);
    }

    if (busqueda.trim()) {
      const q = normalizarTexto(busqueda);
      resultado = resultado.filter(c => {
        const pacienteNombre = normalizarTexto(`${c.pacientes?.nombres || ''} ${c.pacientes?.apellidos || ''}`);
        const expediente = normalizarTexto(c.pacientes?.codigo_expediente || '');
        const motivo = normalizarTexto(c.motivo || '');
        return pacienteNombre.includes(q) || expediente.includes(q) || motivo.includes(q);
      });
    }

    if (filtroEstado) {
      if (filtroEstado === 'ATENDIDA') {
        resultado = resultado.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA');
      } else {
        resultado = resultado.filter(c => c.estado === filtroEstado);
      }
    }

    return resultado;
  }, [citas, busqueda, fechaFiltro, filtroEstado]);

  const citasDelDia = useMemo(() => {
    if (!fechaFiltro) return citas;
    return citas.filter(c => c.fecha_cita === fechaFiltro);
  }, [citas, fechaFiltro]);

  const totalCitasDia = citasDelDia.length;
  const citasConfirmadas = useMemo(() => citasDelDia.filter(c => c.estado === 'CONFIRMADA').length, [citasDelDia]);
  const citasProgramadas = useMemo(() => citasDelDia.filter(c => c.estado === 'PROGRAMADA').length, [citasDelDia]);
  const citasAtendidas = useMemo(() => citasDelDia.filter(c => c.estado === 'ATENDIDA' || c.estado === 'COMPLETADA').length, [citasDelDia]);
  const citasCanceladas = useMemo(() => citasDelDia.filter(c => c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO').length, [citasDelDia]);

  const formatHora = (hora) => {
    if (!hora) return '--:--';
    const partes = hora.split(':');
    const h = parseInt(partes[0], 10);
    const m = partes[1] || '00';
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  };

  const formatearFechaCabecera = () => {
    if (!fechaFiltro) return 'Hoy';
    try {
      const [y, m, d] = fechaFiltro.split('-');
      const fecha = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
      const str = fecha.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
      return str.charAt(0).toUpperCase() + str.slice(1);
    } catch (e) {
      return fechaFiltro;
    }
  };

  const noEsHoy = useMemo(() => {
    const hoyIso = getFechaLocalISO(new Date());
    return fechaFiltro !== hoyIso;
  }, [fechaFiltro]);

  const renderCitaCard = ({ item }) => {
    const paciente = item.pacientes || {};
    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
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
      <View style={styles.calendarCard}>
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
            <Feather name="calendar" size={14} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.monthPillText}>
              {mesesNombres[fechaReferencia.getMonth()]} {fechaReferencia.getFullYear()}
            </Text>
            <Feather name="chevron-down" size={13} color="#64748b" style={{ marginLeft: 4 }} />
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
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather
                name={isCalendarExpanded ? "calendar" : "grid"}
                size={16}
                color={isCalendarExpanded ? "#0047a6" : "#334155"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {isCalendarExpanded ? (
          <View style={styles.expandedCalendarWrapper}>
            <View style={styles.daysHeaderGrid}>
              {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
                <Text key={d} style={styles.daysHeaderGridText}>{d}</Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {Array.from({ length: fechasStrip[0]?.diaIndex || 0 }).map((_, i) => (
                <View key={`empty-${i}`} style={styles.dayGridCellEmpty} />
              ))}

              {fechasStrip.map((item) => {
                const isSelected = fechaFiltro === item.isoDate;
                const tieneCitas = citas.some(c => c.fecha_cita === item.isoDate);

                return (
                  <TouchableOpacity
                    key={item.isoDate}
                    style={[
                      styles.dayGridCell,
                      item.esHoy && styles.dayGridCellToday,
                      isSelected && styles.dayGridCellSelected,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      Keyboard.dismiss();
                      setFechaFiltro(item.isoDate);
                      setBusqueda('');
                      setIsCalendarExpanded(false);
                      setTimeout(() => {
                        centrarDia(item.dia, true);
                      }, 100);
                    }}
                  >
                    <Text style={[
                      styles.dayGridNumber,
                      item.esHoy && styles.dayGridNumberToday,
                      isSelected && styles.dayGridNumberSelected,
                    ]}>
                      {item.dia}
                    </Text>
                    {tieneCitas && (
                      <View style={[styles.gridDotIndicator, isSelected && styles.gridDotIndicatorSelected]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            data={fechasStrip}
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
                  const itemCenter = (info.index * ITEM_WIDTH) + (ITEM_WIDTH / 2);
                  flatListRef.current?.scrollToOffset({
                    offset: Math.max(0, itemCenter - (SCREEN_WIDTH / 2)),
                    animated: false,
                  });
                }
              }, 80);
            }}
            getItemLayout={(data, index) => ({ length: ITEM_WIDTH, offset: ITEM_WIDTH * index, index })}
            contentContainerStyle={styles.calendarStripContent}
            renderItem={({ item }) => {
              const isSelected = fechaFiltro === item.isoDate;
              const tieneCitas = citas.some(c => c.fecha_cita === item.isoDate);

              return (
                <TouchableOpacity
                  style={[styles.dayStripItem, isSelected && styles.dayStripItemSelected]}
                  activeOpacity={0.8}
                  onPress={() => {
                    Keyboard.dismiss();
                    setFechaFiltro(item.isoDate);
                    setBusqueda('');
                    centrarDia(item.dia, true);
                  }}
                >
                  <Text style={[styles.dayStripWeek, isSelected && styles.dayStripWeekSelected]}>
                    {item.diaSemana}
                  </Text>
                  <View style={[
                    styles.dayStripCircle,
                    item.esHoy && styles.dayStripCircleToday,
                    isSelected && styles.dayStripCircleSelected,
                  ]}>
                    <Text style={[
                      styles.dayStripNumber,
                      isSelected && styles.dayStripNumberSelected,
                      !isSelected && item.esHoy && styles.dayStripNumberToday,
                    ]}>
                      {item.dia}
                    </Text>
                    {tieneCitas && (
                      <View style={[styles.stripDot, isSelected && styles.stripDotSelected]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>

      {filtroEstado ? (
        <View style={styles.resultsInfoRow}>
          <View style={styles.resultsCountBadge}>
            <Feather name="calendar" size={13} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.resultsCountText}>
              <Text style={styles.resultsCountBold}>{citasFiltradas.length}</Text> {citasFiltradas.length === 1 ? 'cita para' : 'citas para'} {busqueda.trim() ? 'la búsqueda' : formatearFechaCabecera()}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setFiltroEstado('')}
            activeOpacity={0.8}
          >
            <Text style={styles.activeFilterChipText}>{filtroEstado}</Text>
            <Feather name="x" size={12} color="#0047a6" style={{ marginLeft: 4 }} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.resultsInfoRow}>
          <View style={styles.resultsCountBadge}>
            <Feather name="calendar" size={13} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.resultsCountText}>
              <Text style={styles.resultsCountBold}>{citasFiltradas.length}</Text> {citasFiltradas.length === 1 ? 'cita para' : 'citas para'} {busqueda.trim() ? 'la búsqueda' : formatearFechaCabecera()}
            </Text>
          </View>
        </View>
      )}
    </View>
  );

  const nombreDoctorActual = especialistaActual
    ? `Dr/a. ${especialistaActual.nombres} ${especialistaActual.apellidos}`
    : 'Médico Asignado';
  const especialidadDoctorActual = especialistaActual?.especialidades?.nombre || 'Especialidad';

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
              <FontAwesome5 name="stethoscope" size={12} color="#93c5fd" style={{ marginRight: 6 }} />
              <Text style={styles.heroSubtitle}>AGENDA MÉDICA CLÍNICA</Text>
            </View>
            <Text style={styles.heroTitle}>Citas Doctor</Text>

            <TouchableOpacity
              style={styles.doctorPillHero}
              activeOpacity={esAdmin ? 0.8 : 1}
              onPress={() => {
                if (esAdmin) setModalEspecialista(true);
              }}
            >
              <View style={styles.doctorPillIconBox}>
                <FontAwesome5 name="user-md" size={12} color="#0047a6" />
              </View>
              <View style={styles.doctorPillTextBox}>
                <Text style={styles.doctorPillName} numberOfLines={1}>
                  {nombreDoctorActual}
                </Text>
                <Text style={styles.doctorPillSpecialty} numberOfLines={1}>
                  {especialidadDoctorActual}
                </Text>
              </View>
              {esAdmin && (
                <Feather name="chevron-down" size={14} color="#ffffff" style={{ marginLeft: 6 }} />
              )}
            </TouchableOpacity>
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
                {totalCitasDia}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && styles.metricChipLabelActive]}>
                Total Día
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
                Programadas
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

      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar paciente, expediente o motivo..."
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
          <Text style={styles.loadingText}>Cargando agenda médica...</Text>
        </View>
      ) : errorEspecialista && !esAdmin ? (
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <FontAwesome5 name="user-md" size={44} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>Sin perfil de especialista</Text>
          <Text style={styles.emptySubtitle}>
            Tu cuenta no tiene asignado un registro médico en el sistema. Contacta con administración.
          </Text>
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
                    name={busqueda ? "calendar-search" : "calendar-check-outline"}
                    size={46}
                    color={busqueda ? "#94a3b8" : "#10b981"}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {busqueda ? 'Sin coincidencias' : 'Sin citas para esta fecha'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {busqueda
                    ? `No se encontraron pacientes para "${busqueda}". Prueba con otro nombre o expediente.`
                    : `No hay consultas agendadas para el ${formatearFechaCabecera()}.`}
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

      <TouchableOpacity
        style={[styles.fab, { bottom: Math.max(insets.bottom, 10) + 14 }]}
        activeOpacity={0.85}
        onPress={() => setModalNuevaCitaVisible(true)}
      >
        <Feather name="plus" size={24} color="#ffffff" />
      </TouchableOpacity>

      <Modal visible={modalMesAnio} transparent={true} animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalMesAnio(false)}
        >
          <View style={styles.modalMonthCard}>
            <View style={styles.modalMonthHeader}>
              <Text style={styles.modalMonthTitle}>Seleccionar Mes y Año</Text>
              <TouchableOpacity
                onPress={() => setModalMesAnio(false)}
                style={styles.modalCloseCircle}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.yearRow}>
              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) - 1)}
                style={styles.yearNavBtn}
              >
                <Feather name="chevron-left" size={20} color="#0047a6" />
              </TouchableOpacity>
              <Text style={styles.yearText}>{tempYear}</Text>
              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) + 1)}
                style={styles.yearNavBtn}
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
                    style={[styles.monthGridItem, isActive && styles.monthGridItemActive]}
                    onPress={() => seleccionarMesAnio(index)}
                  >
                    <Text style={[styles.monthGridItemText, isActive && styles.monthGridItemTextActive]}>
                      {mes.substring(0, 3)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={modalEspecialista} transparent={true} animationType="slide">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalEspecialista(false)}
        >
          <View style={styles.modalDoctorSheet}>
            <View style={styles.modalDoctorHeader}>
              <View>
                <Text style={styles.modalDoctorTitle}>Seleccionar Especialista</Text>
                <Text style={styles.modalDoctorSubtitle}>Agenda médica a visualizar</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalEspecialista(false)}
                style={styles.modalCloseCircle}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchModalCard}>
              <Feather name="search" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchModalInput}
                placeholder="Buscar por nombre o especialidad..."
                value={busquedaEspecialista}
                onChangeText={setBusquedaEspecialista}
                placeholderTextColor="#94a3b8"
              />
            </View>

            <FlatList
              data={todosEspecialistas.filter(e => {
                const q = normalizarTexto(busquedaEspecialista);
                const nombre = normalizarTexto(`${e.nombres} ${e.apellidos}`);
                const esp = normalizarTexto(e.especialidades?.nombre || '');
                return nombre.includes(q) || esp.includes(q);
              })}
              keyExtractor={item => item.id_especialista.toString()}
              contentContainerStyle={{ paddingBottom: 20 }}
              renderItem={({ item }) => {
                const isSelected = idDoctorSeleccionado === item.id_especialista;
                return (
                  <TouchableOpacity
                    style={[styles.doctorItemRow, isSelected && styles.doctorItemRowSelected]}
                    onPress={() => {
                      setEspecialistaActual(item);
                      setIdDoctorSeleccionado(item.id_especialista);
                      setModalEspecialista(false);
                      setBusquedaEspecialista('');
                      cargarCitas(item.id_especialista);
                    }}
                  >
                    <View style={[styles.doctorItemAvatar, isSelected && styles.doctorItemAvatarSelected]}>
                      <FontAwesome5
                        name="user-md"
                        size={14}
                        color={isSelected ? "#ffffff" : "#0047a6"}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.doctorItemName, isSelected && styles.doctorItemNameSelected]}>
                        Dr/a. {item.nombres} {item.apellidos}
                      </Text>
                      <Text style={styles.doctorItemSpecialty}>
                        {item.especialidades?.nombre || 'Consulta General'}
                      </Text>
                    </View>
                    {isSelected && (
                      <Feather name="check" size={18} color="#0047a6" />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      <NuevaCitaModal
        visible={modalNuevaCitaVisible}
        onClose={() => setModalNuevaCitaVisible(false)}
        onCitaCreada={() => {
          setModalNuevaCitaVisible(false);
          if (idDoctorSeleccionado) cargarCitas(idDoctorSeleccionado);
        }}
      />

      <EditarCitaModal
        visible={modalEditarVisible}
        cita={citaSeleccionada}
        onClose={() => {
          setModalEditarVisible(false);
          setModalDetalleVisible(true);
        }}
        onCitaEditada={(citaActualizada) => {
          if (idDoctorSeleccionado) cargarCitas(idDoctorSeleccionado);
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
    fontSize: 24,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  doctorPillHero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  doctorPillIconBox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  doctorPillTextBox: {
    marginRight: 4,
  },
  doctorPillName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  doctorPillSpecialty: {
    fontSize: 10,
    color: '#dbeafe',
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
  calendarCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthPillSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  monthPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  monthRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hoyQuickBtn: {
    backgroundColor: '#0047a6',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 4,
  },
  hoyQuickBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  monthNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthNavBtnActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  calendarStripContent: {
    paddingVertical: 2,
  },
  dayStripItem: {
    alignItems: 'center',
    width: ITEM_WIDTH,
    paddingVertical: 4,
  },
  dayStripItemSelected: {
    borderRadius: 12,
  },
  dayStripWeek: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  dayStripWeekSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  dayStripCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    position: 'relative',
  },
  dayStripCircleToday: {
    borderWidth: 1.5,
    borderColor: '#0047a6',
  },
  dayStripCircleSelected: {
    backgroundColor: '#0047a6',
  },
  dayStripNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  dayStripNumberToday: {
    color: '#0047a6',
    fontWeight: '900',
  },
  dayStripNumberSelected: {
    color: '#ffffff',
    fontWeight: '900',
  },
  stripDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047a6',
  },
  stripDotSelected: {
    backgroundColor: '#ffffff',
  },

  expandedCalendarWrapper: {
    paddingTop: 4,
  },
  daysHeaderGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  daysHeaderGridText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    width: '14%',
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayGridCellEmpty: {
    width: '14.28%',
    height: 36,
  },
  dayGridCell: {
    width: '14.28%',
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    marginBottom: 4,
    position: 'relative',
  },
  dayGridCellToday: {
    borderWidth: 1.5,
    borderColor: '#0047a6',
  },
  dayGridCellSelected: {
    backgroundColor: '#0047a6',
  },
  dayGridNumber: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  dayGridNumberToday: {
    color: '#0047a6',
    fontWeight: '900',
  },
  dayGridNumberSelected: {
    color: '#ffffff',
    fontWeight: '800',
  },
  gridDotIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0047a6',
  },
  gridDotIndicatorSelected: {
    backgroundColor: '#ffffff',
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

  listContent: {},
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
    marginBottom: 4,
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
  chevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },

  fab: {
    position: 'absolute',
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#0047a6',
    justifyContent: 'center',
    alignItems: 'center',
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

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalMonthCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
  },
  modalMonthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalMonthTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalCloseCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  yearRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  yearNavBtn: {
    padding: 4,
  },
  yearText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthGridItem: {
    width: '31%',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  monthGridItemActive: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  monthGridItemText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  monthGridItemTextActive: {
    color: '#ffffff',
  },

  modalDoctorSheet: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
  },
  modalDoctorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalDoctorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalDoctorSubtitle: {
    fontSize: 12,
    color: '#64748b',
  },
  searchModalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  searchModalInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#0f172a',
  },
  doctorItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  doctorItemRowSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  doctorItemAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  doctorItemAvatarSelected: {
    backgroundColor: '#0047a6',
  },
  doctorItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  doctorItemNameSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  doctorItemSpecialty: {
    fontSize: 12,
    color: '#64748b',
  },
});