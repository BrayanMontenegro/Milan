import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
  Dimensions,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import DateTimePicker from '@web/date-picker';
import { supabase } from '../../database/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DIAS_SEMANA = [
  { valor: 1, nombre: 'Lunes', corto: 'Lun' },
  { valor: 2, nombre: 'Martes', corto: 'Mar' },
  { valor: 3, nombre: 'Miércoles', corto: 'Mié' },
  { valor: 4, nombre: 'Jueves', corto: 'Jue' },
  { valor: 5, nombre: 'Viernes', corto: 'Vie' },
  { valor: 6, nombre: 'Sábado', corto: 'Sáb' },
  { valor: 0, nombre: 'Domingo', corto: 'Dom' },
];

export default function HorarioModal({
  visible,
  horario,
  idEspecialista,
  nombreEspecialista,
  especialidad,
  onClose,
  onSaved,
}) {
  const insets = useSafeAreaInsets();

  const [diaSemana, setDiaSemana] = useState(1);
  const [horaInicio, setHoraInicio] = useState(new Date());
  const [horaFin, setHoraFin] = useState(new Date());

  const [showPickerInicio, setShowPickerInicio] = useState(false);
  const [showPickerFin, setShowPickerFin] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (visible) {
      if (horario) {
        if (horario.dia_semana !== undefined && horario.dia_semana !== null) {
          setDiaSemana(Number(horario.dia_semana));
        }

        const fechaBaseInicio = new Date();
        if (horario.hora_inicio) {
          const [hI, mI] = horario.hora_inicio.slice(0, 5).split(':');
          fechaBaseInicio.setHours(parseInt(hI, 10), parseInt(mI, 10), 0, 0);
        } else {
          fechaBaseInicio.setHours(8, 0, 0, 0);
        }
        setHoraInicio(fechaBaseInicio);

        const fechaBaseFin = new Date();
        if (horario.hora_fin) {
          const [hF, mF] = horario.hora_fin.slice(0, 5).split(':');
          fechaBaseFin.setHours(parseInt(hF, 10), parseInt(mF, 10), 0, 0);
        } else {
          fechaBaseFin.setHours(17, 0, 0, 0);
        }
        setHoraFin(fechaBaseFin);
      } else {
        setDiaSemana(1);
        const defaultInicio = new Date();
        defaultInicio.setHours(8, 0, 0, 0);
        setHoraInicio(defaultInicio);

        const defaultFin = new Date();
        defaultFin.setHours(17, 0, 0, 0);
        setHoraFin(defaultFin);
      }
    }
  }, [visible, horario]);

  const formatHoraUI = (date) => {
    if (!date) return '--:--';
    let horas = date.getHours();
    let minutos = date.getMinutes();
    const ampm = horas >= 12 ? 'PM' : 'AM';
    horas = horas % 12 || 12;
    return `${horas}:${String(minutos).padStart(2, '0')} ${ampm}`;
  };

  const duracionTexto = useMemo(() => {
    if (!horaInicio || !horaFin) return null;
    const startMins = horaInicio.getHours() * 60 + horaInicio.getMinutes();
    const endMins = horaFin.getHours() * 60 + horaFin.getMinutes();
    const diff = endMins - startMins;

    if (diff <= 0) {
      return { esValido: false, texto: 'La hora de inicio debe ser anterior a la hora de fin' };
    }

    const horas = Math.floor(diff / 60);
    const mins = diff % 60;
    let desc = '';
    if (horas > 0) {
      desc += `${horas} hr${horas !== 1 ? 's' : ''}`;
    }
    if (mins > 0) {
      desc += `${desc ? ' ' : ''}${mins} min`;
    }
    return { esValido: true, texto: `Tiempo de atención: ${desc}` };
  }, [horaInicio, horaFin]);

  const nombreDiaActual = DIAS_SEMANA.find(d => d.valor === diaSemana)?.nombre || 'Seleccionado';

  const formatHora12 = (horaStr) => {
    if (!horaStr) return '--:--';
    const [h, m] = horaStr.slice(0, 5).split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const horas12 = h % 12 || 12;
    return `${horas12}:${String(m).padStart(2, '0')} ${ampm}`;
  };

  const horaAMinutos = (horaStr) => {
    if (!horaStr) return 0;
    const [h, m] = horaStr.slice(0, 5).split(':').map(Number);
    return h * 60 + m;
  };

  const handleGuardar = async () => {
    if (!idEspecialista) {
      Alert.alert('Atención', 'No se identificó al especialista para asignar el horario.');
      return;
    }

    const formatTimeDB = (date) => {
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:00`;
    };

    const inicioStr = formatTimeDB(horaInicio);
    const finStr = formatTimeDB(horaFin);

    if (inicioStr >= finStr) {
      Alert.alert('Atención', 'La hora de inicio debe ser anterior a la hora de fin.');
      return;
    }

    try {
      setGuardando(true);

      const { data: horariosExistentes, error: checkError } = await supabase
        .from('horarios_especialistas')
        .select('id_horario, hora_inicio, hora_fin')
        .eq('id_especialista', idEspecialista)
        .eq('dia_semana', diaSemana)
        .eq('activo', true);

      if (checkError) throw checkError;

      const nuevoInicioMins = horaAMinutos(inicioStr);
      const nuevoFinMins = horaAMinutos(finStr);

      const otrosHorarios = (horariosExistentes || []).filter(
        (h) => !horario?.id_horario || h.id_horario !== horario.id_horario
      );

      const horarioDuplicado = otrosHorarios.find((h) => {
        const hInicio = horaAMinutos(h.hora_inicio);
        const hFin = horaAMinutos(h.hora_fin);
        return hInicio === nuevoInicioMins && hFin === nuevoFinMins;
      });

      if (horarioDuplicado) {
        setGuardando(false);
        Alert.alert(
          'Horario Repetido',
          `Ya existe un turno idéntico registrado de ${formatHora12(horarioDuplicado.hora_inicio)} a ${formatHora12(horarioDuplicado.hora_fin)} para el día ${nombreDiaActual}. No es posible registrar horarios repetidos.`
        );
        return;
      }

      const horarioSolapado = otrosHorarios.find((h) => {
        const hInicio = horaAMinutos(h.hora_inicio);
        const hFin = horaAMinutos(h.hora_fin);
        return nuevoInicioMins < hFin && nuevoFinMins > hInicio;
      });

      if (horarioSolapado) {
        setGuardando(false);
        Alert.alert(
          'Conflicto de Horario',
          `El horario seleccionado (${formatHora12(inicioStr)} - ${formatHora12(finStr)}) se solapa con un turno ya existente (${formatHora12(horarioSolapado.hora_inicio)} - ${formatHora12(horarioSolapado.hora_fin)}) para el día ${nombreDiaActual}.`
        );
        return;
      }

      if (horario?.id_horario) {
        const { error } = await supabase
          .from('horarios_especialistas')
          .update({
            dia_semana: diaSemana,
            hora_inicio: inicioStr,
            hora_fin: finStr,
            updated_at: new Date().toISOString()
          })
          .eq('id_horario', horario.id_horario)
          .eq('id_especialista', idEspecialista);

        if (error) throw error;
      } else {
        const { data: horarioInactivo } = await supabase
          .from('horarios_especialistas')
          .select('id_horario')
          .eq('id_especialista', idEspecialista)
          .eq('dia_semana', diaSemana)
          .eq('hora_inicio', inicioStr)
          .eq('hora_fin', finStr)
          .eq('activo', false)
          .limit(1)
          .maybeSingle();

        if (horarioInactivo?.id_horario) {
          const { error } = await supabase
            .from('horarios_especialistas')
            .update({
              activo: true,
              updated_at: new Date().toISOString()
            })
            .eq('id_horario', horarioInactivo.id_horario);

          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('horarios_especialistas')
            .insert({
              id_especialista: idEspecialista,
              dia_semana: diaSemana,
              hora_inicio: inicioStr,
              hora_fin: finStr,
              activo: true
            });

          if (error) throw error;
        }
      }

      onSaved();
    } catch (error) {
      console.error('Error guardando horario:', error);
      Alert.alert('Error', 'No se pudo guardar la configuración de horario. Intenta nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.screenContainer}>
        <RNStatusBar barStyle="light-content" translucent />

        {/* Cabecera Clínica (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={20} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.headerBadge}>
              <MaterialCommunityIcons name="clock-time-four-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>HORARIO DE ATENCIÓN</Text>
            </View>
            <Text style={styles.headerTitle}>
              {horario?.id_horario ? 'Editar Horario' : 'Nuevo Horario'}
            </Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Contenido Principal con Scroll (con safe area) */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: 24 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta del Especialista */}
          {nombreEspecialista ? (
            <View style={styles.doctorCard}>
              <View style={styles.doctorAvatar}>
                <FontAwesome5 name="user-md" size={18} color="#0047a6" />
              </View>
              <View style={styles.doctorInfo}>
                <Text style={styles.doctorLabel}>Especialista asignado</Text>
                <Text style={styles.doctorName} numberOfLines={1}>Dr/a. {nombreEspecialista}</Text>
                {especialidad ? (
                  <Text style={styles.doctorSpecialty}>{especialidad}</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Selector de Día de la Semana */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Feather name="calendar" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <Text style={styles.sectionTitle}>
                Día de atención: <Text style={styles.sectionHighlight}>{nombreDiaActual}</Text>
              </Text>
            </View>

            <View style={styles.diasGrid}>
              {DIAS_SEMANA.map((dia) => {
                const activo = diaSemana === dia.valor;
                return (
                  <TouchableOpacity
                    key={dia.valor}
                    style={[styles.diaChip, activo && styles.diaChipActivo]}
                    onPress={() => setDiaSemana(dia.valor)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.diaChipText, activo && styles.diaChipTextActivo]}>
                      {dia.nombre}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Horas Inicio y Fin */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Feather name="clock" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <Text style={styles.sectionTitle}>Horas de atención</Text>
            </View>

            <View style={styles.horasRow}>
              <TouchableOpacity
                style={styles.horaCard}
                onPress={() => setShowPickerInicio(true)}
                activeOpacity={0.8}
              >
                <View style={styles.horaHeader}>
                  <Text style={styles.horaLabel}>Hora de inicio</Text>
                  <Feather name="edit-2" size={13} color="#0047a6" />
                </View>
                <View style={styles.horaValueRow}>
                  <Feather name="clock" size={20} color="#0047a6" style={{ marginRight: 8 }} />
                  <Text style={styles.horaValueText}>{formatHoraUI(horaInicio)}</Text>
                </View>
                <Text style={styles.horaHelper}>Toca para cambiar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.horaCard}
                onPress={() => setShowPickerFin(true)}
                activeOpacity={0.8}
              >
                <View style={styles.horaHeader}>
                  <Text style={styles.horaLabel}>Hora de fin</Text>
                  <Feather name="edit-2" size={13} color="#0284c7" />
                </View>
                <View style={styles.horaValueRow}>
                  <Feather name="clock" size={20} color="#0284c7" style={{ marginRight: 8 }} />
                  <Text style={styles.horaValueText}>{formatHoraUI(horaFin)}</Text>
                </View>
                <Text style={styles.horaHelper}>Toca para cambiar</Text>
              </TouchableOpacity>
            </View>

            {duracionTexto && (
              <View style={[
                styles.duracionCard,
                !duracionTexto.esValido && styles.duracionCardError
              ]}>
                <Feather
                  name={duracionTexto.esValido ? "check-circle" : "alert-triangle"}
                  size={16}
                  color={duracionTexto.esValido ? "#059669" : "#dc2626"}
                  style={{ marginRight: 8 }}
                />
                <Text style={[
                  styles.duracionText,
                  !duracionTexto.esValido && styles.duracionTextError
                ]}>
                  {duracionTexto.texto}
                </Text>
              </View>
            )}
          </View>

          {/* Time Pickers Modales */}
          {showPickerInicio && (
            <DateTimePicker
              value={horaInicio}
              mode="time"
              is24Hour={false}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onValueChange={(event, selectedDate) => {
                if (Platform.OS === 'android') {
                  setShowPickerInicio(false);
                }
                if (selectedDate) setHoraInicio(selectedDate);
              }}
              onDismiss={() => setShowPickerInicio(false)}
            />
          )}

          {showPickerFin && (
            <DateTimePicker
              value={horaFin}
              mode="time"
              is24Hour={false}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onValueChange={(event, selectedDate) => {
                if (Platform.OS === 'android') {
                  setShowPickerFin(false);
                }
                if (selectedDate) setHoraFin(selectedDate);
              }}
              onDismiss={() => setShowPickerFin(false)}
            />
          )}
        </ScrollView>

        {/* Footer: Único botón principal (con safe area) */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
          <TouchableOpacity
            style={[styles.btnGuardar, (!duracionTexto?.esValido || guardando) && styles.btnGuardarDisabled]}
            onPress={handleGuardar}
            disabled={!duracionTexto?.esValido || guardando}
            activeOpacity={0.85}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.btnGuardarText}>
                  {horario?.id_horario ? 'Actualizar Horario' : 'Guardar Horario'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    // paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 14,
    backgroundColor: '#0047a6',
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  headerBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#bae6fd',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  content: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollInner: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  doctorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  doctorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  doctorInfo: {
    flex: 1,
  },
  doctorLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  doctorName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  doctorSpecialty: {
    fontSize: 13,
    color: '#0047a6',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionHighlight: {
    color: '#0047a6',
    fontWeight: '800',
  },
  diasGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  diaChip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  diaChipActivo: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  diaChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  diaChipTextActivo: {
    color: '#ffffff',
    fontWeight: '700',
  },
  horasRow: {
    flexDirection: 'row',
    gap: 12,
  },
  horaCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  horaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  horaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  horaValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  horaValueText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  horaHelper: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '500',
  },
  duracionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  duracionCardError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  duracionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065f46',
    flex: 1,
  },
  duracionTextError: {
    color: '#991b1b',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  btnGuardar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  btnGuardarDisabled: {
    opacity: 0.5,
  },
  btnGuardarText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});