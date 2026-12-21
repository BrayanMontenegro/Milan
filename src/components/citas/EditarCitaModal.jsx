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
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DURACION_MINUTOS = 30;

const mesesNombres = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const diasSemanaNombres = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const formatTimeAMPM = (timeStr) => {
  if (!timeStr) return '';
  let [h, m] = timeStr.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
};

const formatearFechaLegible = (fechaIso) => {
  if (!fechaIso) return '';
  const partes = fechaIso.split('-').map(Number);
  if (partes.length === 3) {
    const d = new Date(partes[0], partes[1] - 1, partes[2]);
    const diaNombre = diasSemanaNombres[d.getDay()] || '';
    const mesNombre = mesesNombres[partes[1] - 1] || '';
    return `${diaNombre}, ${partes[2]} de ${mesNombre}`;
  }
  return fechaIso;
};

export default function EditarCitaModal({ visible, cita, onClose, onCitaEditada }) {
  const insets = useSafeAreaInsets();

  const [fechaSeleccionada, setFechaSeleccionada] = useState('');
  const [horaSeleccionada, setHoraSeleccionada] = useState('');
  const [tipoConsulta, setTipoConsulta] = useState('PRIMERA_VEZ');
  const [motivo, setMotivo] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const [horariosEspecialista, setHorariosEspecialista] = useState([]);
  const [citasExistentes, setCitasExistentes] = useState([]);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Selector Mes / Año
  const [modalMesAnio, setModalMesAnio] = useState(false);
  const [tempYear, setTempYear] = useState(new Date().getFullYear());
  const [fechaReferencia, setFechaReferencia] = useState(new Date());
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(true);
  const [fechasStrip, setFechasStrip] = useState([]);

  // Generador de días del mes
  const generarFechasMes = (fechaRef) => {
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    const date = new Date(year, month, 1);
    const dias = [];

    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

    while (date.getMonth() === month) {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const isoDate = `${yyyy}-${mm}-${dd}`;

      dias.push({
        isoDate,
        dia: date.getDate(),
        diaSemana: diasSemanaNombres[date.getDay()],
        diaIndex: date.getDay(),
        esHoy: isoDate === hoyIso,
      });
      date.setDate(date.getDate() + 1);
    }
    return dias;
  };

  useEffect(() => {
    if (visible && cita) {
      setFechaSeleccionada(cita.fecha_cita || '');
      setHoraSeleccionada(cita.hora_inicio || '');
      setTipoConsulta(cita.tipo_consulta || 'PRIMERA_VEZ');
      setMotivo(cita.motivo || cita.motivo_consulta || '');
      setObservaciones(cita.observaciones || '');

      let editDate = new Date();
      if (cita.fecha_cita) {
        const parts = cita.fecha_cita.split('-').map(Number);
        if (parts.length === 3) {
          editDate = new Date(parts[0], parts[1] - 1, parts[2]);
        }
      }

      setFechaReferencia(editDate);
      setFechasStrip(generarFechasMes(editDate));
      setIsCalendarExpanded(true);

      const idEspecialista = cita.id_especialista || cita.especialistas?.id_especialista;
      if (idEspecialista) {
        cargarHorarios(idEspecialista);
      }
    }
  }, [visible, cita]);

  const cargarHorarios = async (idEspecialista) => {
    try {
      const { data, error } = await supabase
        .from('horarios_especialistas')
        .select('*')
        .eq('id_especialista', idEspecialista)
        .eq('activo', true);
      if (!error) setHorariosEspecialista(data || []);
    } catch (e) {
      console.error('Error cargando horarios del especialista:', e);
    }
  };

  useEffect(() => {
    const idEspecialista = cita?.id_especialista || cita?.especialistas?.id_especialista;
    if (idEspecialista && fechaSeleccionada) {
      cargarCitasDia(idEspecialista, fechaSeleccionada);
    } else {
      setCitasExistentes([]);
    }
  }, [cita, fechaSeleccionada]);

  const cargarCitasDia = async (idEspecialista, fecha) => {
    setCargandoHorarios(true);
    try {
      const { data, error } = await supabase
        .from('citas')
        .select('hora_inicio, hora_fin, estado, id_cita')
        .eq('id_especialista', idEspecialista)
        .eq('fecha_cita', fecha)
        .not('estado', 'in', '(CANCELADA,NO_ASISTIO)');

      if (error) {
        console.error('Error cargando citas del día:', error);
      } else {
        const filtered = (data || []).filter(c => c.id_cita !== cita.id_cita);
        setCitasExistentes(filtered);
      }
    } catch (e) {
      console.error('Error cargando citas del día:', e);
    } finally {
      setCargandoHorarios(false);
    }
  };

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

  const handleGuardar = async () => {
    if (!fechaSeleccionada || !horaSeleccionada) {
      Alert.alert('Atención', 'Por favor selecciona una fecha y horario para la cita.');
      return;
    }

    setGuardando(true);
    try {
      const calcularFin = (horaIni) => {
        let [h, m] = horaIni.split(':').map(Number);
        m += DURACION_MINUTOS;
        if (m >= 60) {
          h += Math.floor(m / 60);
          m = m % 60;
        }
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
      };

      const horaFin = calcularFin(horaSeleccionada);

      const idEspecialista = cita?.id_especialista || cita?.especialistas?.id_especialista;
      const { data: citasExistentesCheck, error: errCheck } = await supabase
        .from('citas')
        .select('id_cita, hora_inicio, hora_fin')
        .eq('id_especialista', idEspecialista)
        .eq('fecha_cita', fechaSeleccionada)
        .neq('id_cita', cita.id_cita)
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
          const cFin = c.hora_fin ? convertirMinutos(c.hora_fin) : cIni + DURACION_MINUTOS;
          return nuevoIni < cFin && nuevoFin > cIni;
        });

        if (yaOcupado) {
          Alert.alert(
            'Horario no disponible',
            'El horario seleccionado ya está ocupado por otra cita con este especialista. Por favor elige otro horario disponible.'
          );
          if (idEspecialista) {
            cargarCitasDia(idEspecialista, fechaSeleccionada);
          }
          setGuardando(false);
          return;
        }
      }

      const citaActualizada = {
        fecha_cita: fechaSeleccionada,
        hora_inicio: horaSeleccionada,
        hora_fin: horaFin,
        motivo: motivo.trim() || null,
        tipo_consulta: tipoConsulta,
        observaciones: observaciones.trim() || null,
      };

      const { error } = await supabase
        .from('citas')
        .update(citaActualizada)
        .eq('id_cita', cita.id_cita);

      if (error) throw error;

      Alert.alert('Cita Actualizada', 'Los cambios en la cita se han guardado exitosamente.', [
        {
          text: 'Aceptar',
          onPress: () => {
            if (onCitaEditada) onCitaEditada(citaActualizada);
          }
        }
      ]);
    } catch (error) {
      console.error('Error actualizando cita:', error);
      Alert.alert('Error', 'No se pudieron guardar los cambios en la cita. Intenta nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  // ========================================================
  // RENDER: Sección Fecha y Horario
  // ========================================================
  const renderFechaHora = () => {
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

            const esOriginal = cita?.hora_inicio === horaIniStr && cita?.fecha_cita === fechaSeleccionada;
            const esPasadoHoy = esHoy && m <= minutoActual && !esOriginal;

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

    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

    return (
      <View style={styles.sectionCard}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardHeaderIconCircle}>
            <Feather name="calendar" size={15} color="#0047a6" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardHeaderTitle}>Fecha y Horario de Atención</Text>
            <Text style={styles.cardHeaderSub}>Modifica el día o el turno de la consulta</Text>
          </View>
        </View>

        {isCalendarExpanded ? (
          <View style={styles.calendarContainer}>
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
              {diasSemanaNombres.map(d => (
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
                      const esPasado = item.isoDate < hoyIso;
                      const esCitaOriginal = cita?.fecha_cita === item.isoDate;
                      const isDisabled = esPasado && !esCitaOriginal;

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
                              {tieneHorario && !isDisabled && !isSelected && (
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
                <Feather name="calendar" size={17} color="#0047a6" />
              </View>
              <View>
                <Text style={styles.compactDateSubtitle}>Fecha seleccionada</Text>
                <Text style={styles.compactDateTitle}>
                  {formatearFechaLegible(fechaSeleccionada)}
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
            {fechaSeleccionada ? 'Bloques de Consulta Disponibles' : 'Selecciona una fecha'}
          </Text>

          {fechaSeleccionada ? (
            cargandoHorarios ? (
              <View style={styles.centerLoading}>
                <ActivityIndicator size="small" color="#0047a6" />
                <Text style={styles.loadingText}>Buscando horarios libres...</Text>
              </View>
            ) : horariosUnicos.length > 0 ? (
              <View style={styles.slotsContainer}>
                {(() => {
                  const rows = [];
                  for (let i = 0; i < horariosUnicos.length; i += 2) {
                    rows.push(horariosUnicos.slice(i, i + 2));
                  }

                  return rows.map((row, rowIndex) => (
                    <View key={`slot-row-${rowIndex}`} style={styles.slotsRow}>
                      {row.map(item => {
                        const isSelected = horaSeleccionada === item.inicio;
                        const isOriginal = cita?.hora_inicio === item.inicio && cita?.fecha_cita === fechaSeleccionada;

                        return (
                          <TouchableOpacity
                            key={item.inicio}
                            style={[
                              styles.slotChip,
                              isSelected && styles.slotChipSelected,
                              isOriginal && !isSelected && styles.slotChipOriginal
                            ]}
                            activeOpacity={0.8}
                            onPress={() => setHoraSeleccionada(item.inicio)}
                          >
                            <View style={styles.slotHeaderRow}>
                              <Feather
                                name="clock"
                                size={11}
                                color={isSelected ? "#ffffff" : isOriginal ? "#0047a6" : "#64748b"}
                                style={{ marginRight: 4 }}
                              />
                              {isOriginal && (
                                <Text style={[styles.originalBadgeText, isSelected && { color: '#ffffff' }]}>
                                  Actual
                                </Text>
                              )}
                            </View>
                            <Text style={[styles.slotTimeText, isSelected && styles.slotTimeTextSelected]}>
                              {formatTimeAMPM(item.inicio)}
                            </Text>
                            <Text style={[styles.slotDurationText, isSelected && styles.slotDurationTextSelected]}>
                              hasta {formatTimeAMPM(item.fin)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      {row.length === 1 && (
                        <View style={styles.slotChipPlaceholder} pointerEvents="none" />
                      )}
                    </View>
                  ));
                })()}
              </View>
            ) : (
              <View style={styles.emptySlotsCard}>
                <Feather name="clock" size={28} color="#94a3b8" />
                <Text style={styles.emptySlotsTitle}>Sin disponibilidad</Text>
                <Text style={styles.emptySlotsSub}>
                  El doctor no cuenta con horarios libres en la fecha seleccionada.
                </Text>
              </View>
            )
          ) : (
            <View style={styles.emptySlotsCard}>
              <Feather name="calendar" size={28} color="#94a3b8" />
              <Text style={styles.emptySlotsTitle}>Elige un día</Text>
              <Text style={styles.emptySlotsSub}>
                Selecciona una fecha en el calendario para consultar los horarios médicos.
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const pacienteNombres = `${cita?.pacientes?.nombres || ''} ${cita?.pacientes?.apellidos || ''}`.trim();
  const pacienteIniciales = `${cita?.pacientes?.nombres?.charAt(0) || ''}${cita?.pacientes?.apellidos?.charAt(0) || ''}`.toUpperCase() || 'P';
  const doctorNombres = `Dr/a. ${cita?.especialistas?.nombres || ''} ${cita?.especialistas?.apellidos || ''}`.trim();
  const especialidad = cita?.especialidades?.nombre || cita?.especialistas?.especialidades?.nombre || 'Especialista';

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
        <RNStatusBar barStyle="dark-content" translucent />

        {/* ========================================================
            1. HEADER BAR SUPERIOR (con safe area)
            ======================================================== */}
        <View style={[styles.headerBar, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtnCircle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={19} color="#334155" />
          </TouchableOpacity>

          <View style={styles.headerTitleCenter}>
            <Text style={styles.headerTitle}>Editar Cita</Text>
            <Text style={styles.headerSubtitle}>Modificar programación y detalles</Text>
          </View>

          <View style={styles.refPill}>
            <Text style={styles.refPillText}>
              {cita?.id_cita ? `#${String(cita.id_cita).slice(0, 6).toUpperCase()}` : 'CITA'}
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 20 + Math.max(insets.bottom, 10) }
          ]}
        >
          {/* ========================================================
              2. RESUMEN CLÍNICO: PACIENTE Y ESPECIALISTA
              ======================================================== */}
          {cita && (
            <View style={styles.voucherCard}>
              <View style={styles.voucherTop}>
                <View style={styles.voucherPartyRow}>
                  <View style={styles.patientAvatar}>
                    <Text style={styles.patientAvatarText}>{pacienteIniciales}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.voucherPartyLabel}>Paciente</Text>
                    <Text style={styles.voucherPartyName} numberOfLines={1}>
                      {pacienteNombres || 'Paciente sin nombre'}
                    </Text>
                    {cita.pacientes?.telefono && (
                      <Text style={styles.voucherPartyMeta}>
                        Tel: {cita.pacientes.telefono}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.voucherDivider} />

                <View style={styles.voucherPartyRow}>
                  <View style={styles.doctorAvatar}>
                    <MaterialCommunityIcons name="stethoscope" size={18} color="#0047a6" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.voucherPartyLabel}>Médico Especialista</Text>
                    <Text style={styles.voucherPartyName} numberOfLines={1}>
                      {doctorNombres}
                    </Text>
                    <View style={styles.specialtyBadgePill}>
                      <Text style={styles.specialtyBadgeText}>{especialidad}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.voucherBanner}>
                <Feather name="info" size={13} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.voucherBannerText}>
                  Horario actual: {cita.fecha_cita ? cita.fecha_cita.split('-').reverse().join('/') : ''} a las {formatTimeAMPM(cita.hora_inicio)}
                </Text>
              </View>
            </View>
          )}

          {/* ========================================================
              3. FECHA Y HORARIO
              ======================================================== */}
          {renderFechaHora()}

          {/* ========================================================
              4. DETALLES CLÍNICOS ADICIONALES
              ======================================================== */}
          <View style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderIconCircle}>
                <Feather name="clipboard" size={15} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardHeaderTitle}>Detalles de la Consulta</Text>
                <Text style={styles.cardHeaderSub}>Tipo de consulta, motivo y notas médicas</Text>
              </View>
            </View>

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
              placeholder="Instrucciones previas, consideraciones o indicaciones..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={2}
              value={observaciones}
              onChangeText={setObservaciones}
              textAlignVertical="top"
            />
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>

        {/* ========================================================
            5. FOOTER DE ACCIONES (con safe area)
            ======================================================== */}
        <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
          <TouchableOpacity
            style={styles.btnCancel}
            onPress={onClose}
            disabled={guardando}
            activeOpacity={0.8}
          >
            <Text style={styles.btnCancelText}>Descartar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnSave}
            onPress={handleGuardar}
            disabled={guardando}
            activeOpacity={0.88}
          >
            {guardando ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Feather name="check" size={17} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.btnSaveText}>Guardar Cambios</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

      </KeyboardAvoidingView>

      {/* ========================================================
          6. MODAL BOTTOM SHEET: SELECTOR DE MES Y AÑO
          ======================================================== */}
      <Modal
        visible={modalMesAnio}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalMesAnio(false)}
        >
          <View style={styles.modalMonthCard}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalTitle}>Seleccionar Mes</Text>
                <Text style={styles.modalSubtitle}>Navega rápidamente en el calendario</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseCircle}
                onPress={() => setModalMesAnio(false)}
              >
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.yearControlRow}>
              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) - 1)}
                style={styles.yearArrowBtn}
              >
                <Feather name="chevron-left" size={18} color="#334155" />
              </TouchableOpacity>

              <View style={styles.yearDisplayBox}>
                <Feather name="calendar" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                <TextInput
                  style={styles.yearInput}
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
              </View>

              <TouchableOpacity
                onPress={() => setTempYear(prev => parseInt(prev, 10) + 1)}
                style={styles.yearArrowBtn}
              >
                <Feather name="chevron-right" size={18} color="#334155" />
              </TouchableOpacity>
            </View>

            <View style={styles.monthsGrid}>
              {mesesNombres.map((mes, index) => {
                const isActive = index === fechaReferencia.getMonth() && tempYear === fechaReferencia.getFullYear();
                return (
                  <TouchableOpacity
                    key={mes}
                    style={[styles.monthGridItem, isActive && styles.monthGridItemActive]}
                    activeOpacity={0.8}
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

    </Modal>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // 1. Header Bar (sin paddingTop fijo; viene de insets)
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  closeBtnCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  refPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  refPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
    letterSpacing: 0.4,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },

  // 2. Voucher Resumen Card
  voucherCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  voucherTop: {
    padding: 16,
  },
  voucherPartyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0047a6',
  },
  doctorAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voucherPartyLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  voucherPartyName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 1,
  },
  voucherPartyMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  voucherDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
  specialtyBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 3,
  },
  specialtyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0047a6',
  },
  voucherBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderTopWidth: 1,
    borderTopColor: '#dbeafe',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  voucherBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0047a6',
  },

  // Sección y Tarjetas
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardHeaderIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  cardHeaderSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },

  // Calendario
  calendarContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 14,
  },
  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthPillSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  monthPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },
  monthNavControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingBottom: 6,
  },
  daysHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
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
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayCircleToday: {
    borderWidth: 1.5,
    borderColor: '#0047a6',
    backgroundColor: '#f8fafc',
  },
  dayCircleSelected: {
    backgroundColor: '#0047a6',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.35,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  dayCircleDisabled: {
    opacity: 0.35,
  },
  dayNumberText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  dayNumberTextSelected: {
    color: '#ffffff',
    fontWeight: '700',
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

  // Banner compacto de fecha
  compactDateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  compactDateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactDateIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  compactDateSubtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  compactDateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0047a6',
    marginTop: 1,
  },
  changeDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  changeDateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },

  // Sección de Horarios
  slotsSection: {
    marginTop: 4,
  },
  sectionSubtitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  centerLoading: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  loadingText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  slotsContainer: {
    width: '100%',
    marginTop: 4,
  },
  slotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  slotChip: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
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
  slotChipPlaceholder: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
    elevation: 0,
  },
  slotChipSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  slotChipOriginal: {
    borderColor: '#bfdbfe',
    backgroundColor: '#eff6ff',
  },
  slotHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  originalBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0047a6',
    textTransform: 'uppercase',
  },
  slotTimeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  slotTimeTextSelected: {
    color: '#ffffff',
  },
  slotDurationText: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  slotDurationTextSelected: {
    color: '#e2e8f0',
  },
  emptySlotsCard: {
    alignItems: 'center',
    paddingVertical: 24,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
  },
  emptySlotsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginTop: 6,
  },
  emptySlotsSub: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 2,
  },

  // Campos de texto y selección
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tipoConsultaRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  tipoPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    minHeight: 65,
    marginBottom: 8,
  },

  // 5. Footer de Acciones (sin paddingBottom fijo; viene de insets)
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  btnCancel: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  btnSave: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  btnSaveText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },

  // 6. Modal Bottom Sheet Mes/Año
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalMonthCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 6,
    marginBottom: 16,
  },
  yearArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  yearDisplayBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  yearInput: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0047a6',
    textAlign: 'center',
    minWidth: 70,
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  monthGridItem: {
    width: '31%',
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  monthGridItemActive: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  monthGridItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  monthGridItemTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
});