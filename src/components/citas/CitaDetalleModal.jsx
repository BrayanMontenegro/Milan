import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons } from '@web/icons';

const formatTimeAMPM = (timeStr) => {
  if (!timeStr) return '';
  let [h, m] = timeStr.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
};

const formatearFechaLarga = (fecha) => {
  if (!fecha) return 'No registrada';
  const partes = fecha.split('-');
  if (partes.length === 3) {
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    const anio = partes[0];
    const mesIndex = parseInt(partes[1], 10) - 1;
    const dia = parseInt(partes[2], 10);
    const dateObj = new Date(parseInt(anio, 10), mesIndex, dia);
    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const diaSemana = diasSemana[dateObj.getDay()] || '';
    const mes = meses[mesIndex] || partes[1];
    return `${diaSemana}, ${dia} de ${mes} de ${anio}`;
  }
  return fecha;
};

export default function CitaDetalleModal({
  visible,
  cita,
  onClose,
  onEdit,
  onCambiarEstado,
  onAtender,
  cargando
}) {
  const [modalEstadoVisible, setModalEstadoVisible] = useState(false);
  const insets = useSafeAreaInsets();

  const ESTADOS = [
    {
      value: 'PROGRAMADA',
      label: 'Programada',
      icon: 'clock',
      color: '#0047a6',
      bg: '#eff6ff',
      border: '#bfdbfe',
      desc: 'Cita en agenda médica pendiente de atención'
    },
    {
      value: 'CONFIRMADA',
      label: 'Confirmada',
      icon: 'check-circle',
      color: '#0284c7',
      bg: '#f0f9ff',
      border: '#bae6fd',
      desc: 'Paciente confirmó su asistencia'
    },
    {
      value: 'ATENDIDA',
      label: 'Atendida',
      icon: 'check',
      color: '#059669',
      bg: '#ecfdf5',
      border: '#a7f3d0',
      desc: 'Consulta brindada por el especialista'
    },
    {
      value: 'CANCELADA',
      label: 'Cancelada',
      icon: 'x-circle',
      color: '#dc2626',
      bg: '#fef2f2',
      border: '#fecaca',
      desc: 'Cita anulada o desestimada'
    },
    {
      value: 'NO_ASISTIO',
      label: 'No Asistió',
      icon: 'user-x',
      color: '#d97706',
      bg: '#fffbeb',
      border: '#fde68a',
      desc: 'Paciente no se presentó a su consulta'
    },
  ];

  const handleSeleccionarEstado = (nuevoEstado) => {
    setModalEstadoVisible(false);
    if (cita && nuevoEstado !== cita.estado && onCambiarEstado) {
      onCambiarEstado(cita.id_cita, nuevoEstado);
    }
  };

  const getStatusConfig = (estado) => {
    const found = ESTADOS.find(e => e.value === estado);
    if (found) return found;
    return {
      value: estado,
      label: estado || 'Sin estado',
      icon: 'info',
      color: '#475569',
      bg: '#f1f5f9',
      border: '#e2e8f0',
      desc: ''
    };
  };

  const handleLlamar = (numero) => {
    if (!numero) return;
    const limpio = numero.replace(/\D/g, '');
    Linking.openURL(`tel:${limpio}`).catch(() => {
      Alert.alert('Aviso', 'No se pudo iniciar la llamada.');
    });
  };

  const handleWhatsApp = (numero) => {
    if (!numero) return;
    const limpio = numero.replace(/\D/g, '');
    Linking.openURL(`https://wa.me/505${limpio}`).catch(() => {
      Alert.alert('Aviso', 'No se pudo abrir WhatsApp.');
    });
  };

  const statusConfig = cita ? getStatusConfig(cita.estado) : null;
  const pacienteNombres = `${cita?.pacientes?.nombres || ''} ${cita?.pacientes?.apellidos || ''}`.trim();
  const pacienteIniciales = `${cita?.pacientes?.nombres?.charAt(0) || ''}${cita?.pacientes?.apellidos?.charAt(0) || ''}`.toUpperCase() || 'P';
  const doctorNombres = `Dr/a. ${cita?.especialistas?.nombres || ''} ${cita?.especialistas?.apellidos || ''}`.trim();
  const especialidad = cita?.especialidades?.nombre || cita?.especialistas?.especialidades?.nombre || 'Medicina General';
  const telefono = cita?.pacientes?.telefono;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.screenWrapper}>
        <RNStatusBar barStyle="dark-content" translucent />

        {/* ========================================================
            1. HEADER BAR SUPERIOR (con safe area)
            ======================================================== */}
        <View style={[styles.headerBar, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtnCircle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={19} color="#334155" />
          </TouchableOpacity>

          <View style={styles.headerTitleCenter}>
            <Text style={styles.headerTitle}>Detalles de la Cita</Text>
            <Text style={styles.headerSubtitle}>Gestión y seguimiento clínico</Text>
          </View>

          <View style={styles.refPill}>
            <Text style={styles.refPillText}>
              {cita?.id_cita ? `#${String(cita.id_cita).slice(0, 6).toUpperCase()}` : 'CITA'}
            </Text>
          </View>
        </View>

        {cargando ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando información de la cita...</Text>
          </View>
        ) : !cita ? (
          <View style={styles.centerContainer}>
            <View style={styles.emptyIconCircle}>
              <Feather name="alert-circle" size={32} color="#dc2626" />
            </View>
            <Text style={styles.emptyTitle}>Cita no encontrada</Text>
            <Text style={styles.emptySubtitle}>No se pudo cargar la información de la cita solicitada.</Text>
            <TouchableOpacity style={styles.emptyBackBtn} onPress={onClose}>
              <Text style={styles.emptyBackBtnText}>Volver a la agenda</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* ========================================================
                  2. HERO CARD: HORARIO Y ESTADO DE LA CITA
                  ======================================================== */}
              <View style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                  {/* Badge de Horario */}
                  <View style={styles.timeBadgeBlock}>
                    <Feather name="clock" size={14} color="#0047a6" style={{ marginBottom: 2 }} />
                    <Text style={styles.heroTimeStart}>{formatTimeAMPM(cita.hora_inicio)}</Text>
                    {cita.hora_fin && (
                      <Text style={styles.heroTimeEnd}>hasta {formatTimeAMPM(cita.hora_fin)}</Text>
                    )}
                  </View>

                  {/* Estado Clínico Interactivo */}
                  <View style={styles.heroStatusCol}>
                    <Text style={styles.statusSectionLabel}>Estado de la Cita</Text>
                    <TouchableOpacity
                      style={[
                        styles.statusPillInteractive,
                        { backgroundColor: statusConfig.bg, borderColor: statusConfig.border }
                      ]}
                      activeOpacity={0.8}
                      onPress={() => {
                        if (onCambiarEstado) setModalEstadoVisible(true);
                      }}
                      disabled={!onCambiarEstado}
                    >
                      <View style={[styles.statusDot, { backgroundColor: statusConfig.color }]} />
                      <Text style={[styles.statusPillText, { color: statusConfig.color }]}>
                        {statusConfig.label}
                      </Text>
                      {onCambiarEstado && (
                        <Feather name="chevron-down" size={14} color={statusConfig.color} style={{ marginLeft: 4 }} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Accesos Rápidos de Comunicación si el paciente tiene teléfono */}
                {telefono ? (
                  <View style={styles.quickContactRow}>
                    <TouchableOpacity
                      style={styles.quickContactBtn}
                      activeOpacity={0.8}
                      onPress={() => handleLlamar(telefono)}
                    >
                      <Feather name="phone-call" size={13} color="#0047a6" style={{ marginRight: 6 }} />
                      <Text style={styles.quickContactBtnText}>Llamar al Paciente</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.quickContactBtn, styles.quickContactBtnWa]}
                      activeOpacity={0.8}
                      onPress={() => handleWhatsApp(telefono)}
                    >
                      <MaterialCommunityIcons name="whatsapp" size={15} color="#059669" style={{ marginRight: 6 }} />
                      <Text style={[styles.quickContactBtnText, { color: '#059669' }]}>WhatsApp</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {/* ========================================================
                  3. TARJETA: PACIENTE
                  ======================================================== */}
              <View style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderIconCircle}>
                    <Feather name="user" size={14} color="#0047a6" />
                  </View>
                  <Text style={styles.cardHeaderTitle}>Información del Paciente</Text>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.patientMainRow}>
                    <View style={styles.patientAvatar}>
                      <Text style={styles.patientAvatarText}>{pacienteIniciales}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.patientFullName}>{pacienteNombres || 'Paciente sin nombre'}</Text>
                      <View style={styles.patientMetaRow}>
                        <View style={styles.metaExpedientePill}>
                          <Feather name="file-text" size={10} color="#0047a6" style={{ marginRight: 3 }} />
                          <Text style={styles.metaExpedienteText}>
                            {cita.pacientes?.codigo_expediente || 'Sin expediente'}
                          </Text>
                        </View>
                        {telefono && (
                          <View style={styles.metaTelefonoPill}>
                            <Feather name="phone" size={10} color="#64748b" style={{ marginRight: 3 }} />
                            <Text style={styles.metaTelefonoText}>{telefono}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* ========================================================
                  4. TARJETA: MÉDICO Y ESPECIALIDAD
                  ======================================================== */}
              <View style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderIconCircle}>
                    <MaterialCommunityIcons name="stethoscope" size={15} color="#0047a6" />
                  </View>
                  <Text style={styles.cardHeaderTitle}>Atención Médica</Text>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.doctorMainRow}>
                    <View style={styles.doctorAvatar}>
                      <Feather name="user-check" size={18} color="#0047a6" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.doctorFullName}>{doctorNombres || 'Doctor no asignado'}</Text>
                      <View style={styles.doctorSpecialtyRow}>
                        <View style={styles.specialtyBadgePill}>
                          <Text style={styles.specialtyBadgeText}>{especialidad}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* ========================================================
                  5. TARJETA: PROGRAMACIÓN Y TIPO DE CONSULTA
                  ======================================================== */}
              <View style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderIconCircle}>
                    <Feather name="calendar" size={14} color="#0047a6" />
                  </View>
                  <Text style={styles.cardHeaderTitle}>Programación de la Cita</Text>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.detailItemRow}>
                    <View style={styles.detailIconWrapper}>
                      <Feather name="calendar" size={14} color="#64748b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailItemLabel}>Fecha de la Cita</Text>
                      <Text style={styles.detailItemValue}>{formatearFechaLarga(cita.fecha_cita)}</Text>
                    </View>
                  </View>

                  <View style={styles.cardDivider} />

                  <View style={styles.detailItemRow}>
                    <View style={styles.detailIconWrapper}>
                      <Feather name="clock" size={14} color="#64748b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailItemLabel}>Horario de Atención</Text>
                      <Text style={styles.detailItemValue}>
                        {formatTimeAMPM(cita.hora_inicio)} {cita.hora_fin ? `hasta ${formatTimeAMPM(cita.hora_fin)}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardDivider} />

                  <View style={styles.detailItemRow}>
                    <View style={styles.detailIconWrapper}>
                      <Feather name="tag" size={14} color="#64748b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailItemLabel}>Tipo de Consulta</Text>
                      <View style={styles.tipoConsultaBadge}>
                        <Text style={styles.tipoConsultaBadgeText}>
                          {cita.tipo_consulta ? cita.tipo_consulta.replace('_', ' ') : 'General'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* ========================================================
                  6. TARJETA: MOTIVO Y OBSERVACIONES
                  ======================================================== */}
              {(cita.motivo_consulta || cita.motivo || cita.observaciones) && (
                <View style={styles.sectionCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardHeaderIconCircle}>
                      <Feather name="clipboard" size={14} color="#0047a6" />
                    </View>
                    <Text style={styles.cardHeaderTitle}>Detalles Clínicos</Text>
                  </View>

                  <View style={styles.cardBody}>
                    {(cita.motivo_consulta || cita.motivo) ? (
                      <View style={styles.clinicalBlock}>
                        <Text style={styles.clinicalLabel}>Motivo de la Consulta</Text>
                        <Text style={styles.clinicalText}>
                          {cita.motivo_consulta || cita.motivo}
                        </Text>
                      </View>
                    ) : null}

                    {cita.observaciones ? (
                      <View style={[styles.clinicalBlock, (cita.motivo_consulta || cita.motivo) && { marginTop: 12 }]}>
                        <Text style={styles.clinicalLabel}>Observaciones y Notas</Text>
                        <Text style={styles.clinicalText}>
                          {cita.observaciones}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              )}

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* ========================================================
                7. FOOTER DE ACCIONES PRINCIPALES (con safe area)
                ======================================================== */}
            <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
              <TouchableOpacity
                style={styles.btnChangeStatus}
                activeOpacity={0.8}
                onPress={() => setModalEstadoVisible(true)}
              >
                <Feather name="refresh-cw" size={15} color="#334155" style={{ marginRight: 6 }} />
                <Text style={styles.btnChangeStatusText}>Cambiar Estado</Text>
              </TouchableOpacity>

              {cita.estado === 'CONFIRMADA' && onAtender && (
                <TouchableOpacity
                  style={styles.btnAtender}
                  activeOpacity={0.85}
                  onPress={() => onAtender(cita)}
                >
                  <MaterialCommunityIcons name="stethoscope" size={17} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.btnAtenderText}>Atender</Text>
                </TouchableOpacity>
              )}

              {onEdit && (
                <TouchableOpacity
                  style={styles.btnEdit}
                  activeOpacity={0.88}
                  onPress={() => onEdit(cita)}
                >
                  <Feather name="edit-2" size={15} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.btnEditText}>Editar Cita</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* ========================================================
                8. MODAL BOTTOM SHEET: SELECCIÓN DE ESTADO CLÍNICO
                ======================================================== */}
            <Modal
              visible={modalEstadoVisible}
              transparent={true}
              animationType="fade"
              onRequestClose={() => setModalEstadoVisible(false)}
              statusBarTranslucent
              navigationBarTranslucent
            >
              <TouchableOpacity
                style={styles.modalOverlay}
                activeOpacity={1}
                onPress={() => setModalEstadoVisible(false)}
              >
                <View style={[styles.modalBottomContent, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
                  <View style={styles.modalDragHandle} />

                  <View style={styles.modalHeaderRow}>
                    <View>
                      <Text style={styles.modalTitle}>Estado de la Cita</Text>
                      <Text style={styles.modalSubtitle}>Selecciona el nuevo estado de atención</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setModalEstadoVisible(false)}
                      style={styles.modalCloseCircle}
                    >
                      <Feather name="x" size={18} color="#64748b" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.estadosList}>
                    {ESTADOS.filter(e => e.value !== 'ATENDIDA' || cita.estado === 'ATENDIDA').map((estado) => {
                      const isSelected = estado.value === cita.estado;

                      return (
                        <TouchableOpacity
                          key={estado.value}
                          style={[
                            styles.estadoOptionItem,
                            isSelected && { backgroundColor: estado.bg, borderColor: estado.border }
                          ]}
                          activeOpacity={0.8}
                          onPress={() => handleSeleccionarEstado(estado.value)}
                        >
                          <View style={styles.estadoOptionLeft}>
                            <View style={[styles.estadoIconCircle, { backgroundColor: estado.bg }]}>
                              <Feather name={estado.icon} size={15} color={estado.color} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.estadoOptionLabel, isSelected && { color: estado.color, fontWeight: '800' }]}>
                                {estado.label}
                              </Text>
                              {estado.desc ? (
                                <Text style={styles.estadoOptionDesc}>{estado.desc}</Text>
                              ) : null}
                            </View>
                          </View>

                          <View style={[styles.estadoCheckCircle, isSelected && { backgroundColor: estado.color, borderColor: estado.color }]}>
                            {isSelected ? (
                              <Feather name="check" size={12} color="#ffffff" />
                            ) : (
                              <View style={styles.estadoCheckInner} />
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </TouchableOpacity>
            </Modal>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  /* 1. Header Bar (sin paddingTop fijo, viene de insets) */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  closeBtnCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCenter: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  refPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  refPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },

  /* Loading & Error */
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyBackBtn: {
    backgroundColor: '#0047a6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBackBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* 2. Scroll & Hero Card */
  scrollContent: {
    padding: 16,
    paddingBottom: 25,
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeBadgeBlock: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 110,
  },
  heroTimeStart: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0047a6',
  },
  heroTimeEnd: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  heroStatusCol: {
    alignItems: 'flex-end',
    flex: 1,
    marginLeft: 12,
  },
  statusSectionLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  statusPillInteractive: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  quickContactRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  quickContactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  quickContactBtnWa: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  quickContactBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },

  /* 3. Section Cards */
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardHeaderIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cardHeaderTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  cardBody: {
    padding: 14,
  },

  /* Paciente Card */
  patientMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  patientAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0047a6',
  },
  patientFullName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  patientMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaExpedientePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metaExpedienteText: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '700',
  },
  metaTelefonoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metaTelefonoText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },

  /* Doctor Card */
  doctorMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doctorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  doctorFullName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  doctorSpecialtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '700',
  },

  /* Programación Details */
  detailItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  detailIconWrapper: {
    width: 28,
    alignItems: 'center',
    marginTop: 2,
  },
  detailItemLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 2,
  },
  detailItemValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  tipoConsultaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 2,
  },
  tipoConsultaBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'capitalize',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },

  /* Clinical Blocks */
  clinicalBlock: {
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  clinicalLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  clinicalText: {
    fontSize: 13,
    color: '#1e293b',
    lineHeight: 18,
    fontWeight: '500',
  },

  /* 4. Footer Actions (sin paddingBottom fijo) */
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  btnChangeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  btnChangeStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  btnAtender: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  btnAtenderText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  btnEdit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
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
  btnEditText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* 5. Modal Bottom Sheet: Estados (sin paddingBottom fijo) */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalBottomContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '80%',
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
  modalSubtitle: {
    fontSize: 12,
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
  estadosList: {
    gap: 6,
  },
  estadoOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  estadoOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  estadoIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  estadoOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  estadoOptionDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  estadoCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  estadoCheckInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#cbd5e1',
  },
});