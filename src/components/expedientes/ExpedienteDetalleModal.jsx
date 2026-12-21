import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Dimensions,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import ExpedienteModal from './ExpedienteModal';

const formatearFecha = (valor) => {
  if (!valor) return 'No registrado';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString('es-NI', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatearFechaHora = (valor) => {
  if (!valor) return 'No registrado';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleString('es-NI', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function DatoFila({ icono, etiqueta, valor, isMCI = false, colorIcono = '#0047a6' }) {
  return (
    <View style={styles.datoFila}>
      <View style={styles.datoIconoContainer}>
        {isMCI ? (
          <MaterialCommunityIcons name={icono} size={16} color={colorIcono} />
        ) : (
          <Feather name={icono} size={16} color={colorIcono} />
        )}
      </View>
      <View style={styles.datoTextContainer}>
        <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
        <Text style={styles.datoValor}>{valor || 'No registrado'}</Text>
      </View>
    </View>
  );
}

function ItemVacio({ texto }) {
  return (
    <View style={styles.emptyItemContainer}>
      <Feather name="inbox" size={28} color="#94a3b8" style={{ marginBottom: 6 }} />
      <Text style={styles.emptyItemText}>{texto}</Text>
    </View>
  );
}

export default function ExpedienteDetalleModal({
  visible,
  paciente,
  onClose,
  onActualizado
}) {
  const insets = useSafeAreaInsets();

  const [historial, setHistorial] = useState({
    antecedentes: [],
    consultas: [],
    enfermeria: [],
  });
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [expedienteActual, setExpedienteActual] = useState(paciente?.expediente || null);
  const [modalFormVisible, setModalFormVisible] = useState(false);
  const [pestanaActiva, setPestanaActiva] = useState('general');

  const cargarDatosExpediente = useCallback(async () => {
    if (!paciente?.id_paciente) return;

    setCargandoHistorial(true);
    try {
      const [expResp, antResp, conResp, enfResp] = await Promise.all([
        supabase
          .from('expedientes')
          .select('*')
          .eq('id_paciente', paciente.id_paciente)
          .maybeSingle(),

        supabase
          .from('antecedentes_paciente')
          .select('*')
          .eq('id_paciente', paciente.id_paciente)
          .order('fecha_registro', { ascending: false }),

        supabase
          .from('consultas')
          .select(`
            id_consulta,
            fecha_consulta,
            motivo_consulta,
            sintomas,
            diagnostico,
            tratamiento,
            indicaciones,
            observaciones,
            especialistas (
              nombres,
              apellidos,
              especialidades (nombre)
            )
          `)
          .eq('id_paciente', paciente.id_paciente)
          .order('fecha_consulta', { ascending: false }),

        supabase
          .from('registros_enfermeria')
          .select('*')
          .eq('id_paciente', paciente.id_paciente)
          .order('fecha_registro', { ascending: false }),
      ]);

      if (expResp.data) {
        setExpedienteActual(expResp.data);
      } else {
        setExpedienteActual(null);
      }

      setHistorial({
        antecedentes: antResp.data || [],
        consultas: conResp.data || [],
        enfermeria: enfResp.data || [],
      });
    } catch (error) {
      console.error('Error cargando historial de expediente:', error);
    } finally {
      setCargandoHistorial(false);
    }
  }, [paciente?.id_paciente]);

  useEffect(() => {
    if (visible && paciente) {
      setExpedienteActual(paciente.expediente || null);
      cargarDatosExpediente();
    }
  }, [visible, paciente, cargarDatosExpediente]);

  if (!paciente) return null;

  const nombreCompleto = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim();
  const tieneExpediente = Boolean(expedienteActual);

  const handleSaved = () => {
    cargarDatosExpediente();
    if (onActualizado) onActualizado();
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

        {/* Header Clínico Unificado (con safe area) */}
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
              <MaterialCommunityIcons name="folder-account-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>EXPEDIENTE CLÍNICO</Text>
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {paciente.codigo_expediente || 'Historial del Paciente'}
            </Text>
          </View>

          <View style={styles.headerRightSpacer} />
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingBottom: 40 + Math.max(insets.bottom, 10) }}
          showsVerticalScrollIndicator={false}
        >
          {/* Card Perfil del Paciente */}
          <View style={styles.profileCard}>
            <View style={styles.profileTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {((paciente.nombres?.[0] || '') + (paciente.apellidos?.[0] || '')).toUpperCase() || 'P'}
                </Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{nombreCompleto}</Text>
                <View style={styles.codeRow}>
                  <Text style={styles.profileCode}>
                    Expediente: <Text style={{ fontWeight: '800', color: '#0047a6' }}>{paciente.codigo_expediente || 'S/N'}</Text>
                  </Text>
                </View>

                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      tieneExpediente ? styles.badgeSuccess : styles.badgeWarning
                    ]}
                  >
                    <Feather
                      name={tieneExpediente ? 'check-circle' : 'alert-circle'}
                      size={12}
                      color={tieneExpediente ? '#059669' : '#b45309'}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.badgeText,
                        { color: tieneExpediente ? '#065f46' : '#92400e' }
                      ]}
                    >
                      {tieneExpediente ? 'Ficha médica activa' : 'Sin ficha médica'}
                    </Text>
                  </View>

                  {expedienteActual?.grupo_sanguineo && (
                    <View style={styles.bloodBadge}>
                      <MaterialCommunityIcons name="water" size={13} color="#dc2626" style={{ marginRight: 2 }} />
                      <Text style={styles.bloodBadgeText}>{expedienteActual.grupo_sanguineo}</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                tieneExpediente ? styles.actionBtnOutline : styles.actionBtnPrimary
              ]}
              onPress={() => setModalFormVisible(true)}
              activeOpacity={0.8}
            >
              <Feather
                name={tieneExpediente ? 'edit-2' : 'plus'}
                size={15}
                color={tieneExpediente ? '#0047a6' : '#ffffff'}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.actionBtnText,
                  tieneExpediente ? styles.actionBtnOutlineText : styles.actionBtnPrimaryText
                ]}
              >
                {tieneExpediente ? 'Editar Ficha Médica' : 'Crear Ficha Médica'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Selector de Pestañas */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContainer}
          >
            <TouchableOpacity
              style={[styles.tabButton, pestanaActiva === 'general' && styles.tabButtonActive]}
              onPress={() => setPestanaActiva('general')}
              activeOpacity={0.7}
            >
              <Feather
                name="user"
                size={14}
                color={pestanaActiva === 'general' ? '#0047a6' : '#64748b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, pestanaActiva === 'general' && styles.tabTextActive]}>
                Datos Personales
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, pestanaActiva === 'medica' && styles.tabButtonActive]}
              onPress={() => setPestanaActiva('medica')}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="clipboard-pulse-outline"
                size={15}
                color={pestanaActiva === 'medica' ? '#0047a6' : '#64748b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, pestanaActiva === 'medica' && styles.tabTextActive]}>
                Ficha Médica
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, pestanaActiva === 'consultas' && styles.tabButtonActive]}
              onPress={() => setPestanaActiva('consultas')}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="stethoscope"
                size={15}
                color={pestanaActiva === 'consultas' ? '#0047a6' : '#64748b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, pestanaActiva === 'consultas' && styles.tabTextActive]}>
                Consultas ({historial.consultas.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, pestanaActiva === 'enfermeria' && styles.tabButtonActive]}
              onPress={() => setPestanaActiva('enfermeria')}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name="heart-pulse"
                size={15}
                color={pestanaActiva === 'enfermeria' ? '#0047a6' : '#64748b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, pestanaActiva === 'enfermeria' && styles.tabTextActive]}>
                Signos Vitales ({historial.enfermeria.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, pestanaActiva === 'antecedentes' && styles.tabButtonActive]}
              onPress={() => setPestanaActiva('antecedentes')}
              activeOpacity={0.7}
            >
              <Feather
                name="clock"
                size={14}
                color={pestanaActiva === 'antecedentes' ? '#0047a6' : '#64748b'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabText, pestanaActiva === 'antecedentes' && styles.tabTextActive]}>
                Antecedentes ({historial.antecedentes.length})
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* 1. Datos Personales */}
          {pestanaActiva === 'general' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Feather name="user" size={17} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Datos Personales del Paciente</Text>
              </View>

              <DatoFila icono="calendar" etiqueta="Fecha de nacimiento" valor={formatearFecha(paciente.fecha_nacimiento)} />
              <DatoFila icono="user" etiqueta="Sexo" valor={paciente.sexo} />
              <DatoFila icono="phone" etiqueta="Teléfono" valor={paciente.telefono} />
              <DatoFila icono="mail" etiqueta="Correo electrónico" valor={paciente.correo} />
              <DatoFila icono="map-pin" etiqueta="Procedencia" valor={paciente.procedencia} />
              <DatoFila icono="home" etiqueta="Dirección de residencia" valor={paciente.direccion} />
              <DatoFila icono="briefcase" etiqueta="Ocupación" valor={paciente.ocupacion} />
              <DatoFila icono="heart" etiqueta="Estado civil" valor={paciente.estado_civil} />

              {paciente.es_menor_edad && (
                <View style={styles.tutorContainer}>
                  <Text style={styles.subSectionTitle}>Datos del Tutor / Responsable Legal</Text>
                  <DatoFila icono="user-check" etiqueta="Nombre completo del tutor" valor={paciente.nombre_tutor} />
                  <DatoFila icono="users" etiqueta="Parentesco" valor={paciente.parentesco_tutor} />
                  <DatoFila icono="phone-call" etiqueta="Teléfono del tutor" valor={paciente.telefono_tutor} />
                </View>
              )}
            </View>
          )}

          {/* 2. Ficha Médica General */}
          {pestanaActiva === 'medica' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="clipboard-pulse-outline" size={18} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Información Médica Registrada</Text>
              </View>

              {tieneExpediente ? (
                <>
                  <DatoFila
                    icono="water"
                    etiqueta="Grupo sanguíneo"
                    valor={expedienteActual.grupo_sanguineo}
                    isMCI
                    colorIcono="#dc2626"
                  />
                  <DatoFila
                    icono="alert-circle"
                    etiqueta="Alergias conocidas"
                    valor={expedienteActual.alergias}
                    colorIcono="#ea580c"
                  />
                  <DatoFila
                    icono="pill"
                    etiqueta="Medicamentos actuales"
                    valor={expedienteActual.medicamentos_actuales}
                    isMCI
                    colorIcono="#0047a6"
                  />
                  <DatoFila
                    icono="heart-pulse"
                    etiqueta="Enfermedades crónicas"
                    valor={expedienteActual.enfermedades_cronicas}
                    isMCI
                    colorIcono="#059669"
                  />
                  <DatoFila
                    icono="file-text"
                    etiqueta="Antecedentes importantes"
                    valor={expedienteActual.antecedentes_importantes}
                  />
                  <DatoFila
                    icono="message-square"
                    etiqueta="Observaciones generales"
                    valor={expedienteActual.observaciones}
                  />
                  <DatoFila
                    icono="clock"
                    etiqueta="Fecha de registro"
                    valor={formatearFechaHora(expedienteActual.created_at)}
                  />
                  <DatoFila
                    icono="refresh-cw"
                    etiqueta="Última actualización"
                    valor={formatearFechaHora(expedienteActual.updated_at)}
                  />
                </>
              ) : (
                <View style={styles.noRecordBox}>
                  <MaterialCommunityIcons name="file-document-plus-outline" size={44} color="#94a3b8" />
                  <Text style={styles.noRecordTitle}>Sin ficha médica registrada</Text>
                  <Text style={styles.noRecordDesc}>
                    Este paciente aún no tiene ficha clínica general registrada en el sistema.
                  </Text>
                  <TouchableOpacity
                    style={styles.createNowBtn}
                    onPress={() => setModalFormVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Feather name="plus" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.createNowText}>Crear Ficha Médica</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* 3. Consultas Médicas */}
          {pestanaActiva === 'consultas' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="stethoscope" size={18} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Historial de Consultas Médicas</Text>
              </View>

              {cargandoHistorial ? (
                <ActivityIndicator size="small" color="#0047a6" style={{ marginVertical: 20 }} />
              ) : historial.consultas.length === 0 ? (
                <ItemVacio texto="No hay consultas médicas registradas para este paciente." />
              ) : (
                historial.consultas.map((consulta) => {
                  const medico = consulta.especialistas
                    ? `Dr/a. ${consulta.especialistas.nombres} ${consulta.especialistas.apellidos}`
                    : 'Médico asignado';
                  const especialidad = consulta.especialistas?.especialidades?.nombre;

                  return (
                    <View style={styles.historyCard} key={consulta.id_consulta}>
                      <View style={styles.historyTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyTitle}>
                            {consulta.motivo_consulta || 'Consulta médica'}
                          </Text>
                          <Text style={styles.historyDoctor}>
                            {medico} {especialidad ? `• ${especialidad}` : ''}
                          </Text>
                        </View>
                        <View style={styles.historyDateBadge}>
                          <Text style={styles.historyDateText}>
                            {formatearFechaHora(consulta.fecha_consulta)}
                          </Text>
                        </View>
                      </View>

                      {consulta.sintomas ? (
                        <View style={styles.historyField}>
                          <Text style={styles.historyFieldLabel}>Síntomas:</Text>
                          <Text style={styles.historyFieldValue}>{consulta.sintomas}</Text>
                        </View>
                      ) : null}

                      {consulta.diagnostico ? (
                        <View style={styles.historyField}>
                          <Text style={styles.historyFieldLabel}>Diagnóstico:</Text>
                          <Text style={[styles.historyFieldValue, { fontWeight: '700', color: '#0047a6' }]}>
                            {consulta.diagnostico}
                          </Text>
                        </View>
                      ) : null}

                      {consulta.tratamiento ? (
                        <View style={styles.historyField}>
                          <Text style={styles.historyFieldLabel}>Tratamiento:</Text>
                          <Text style={styles.historyFieldValue}>{consulta.tratamiento}</Text>
                        </View>
                      ) : null}

                      {consulta.indicaciones ? (
                        <View style={styles.historyField}>
                          <Text style={styles.historyFieldLabel}>Indicaciones:</Text>
                          <Text style={styles.historyFieldValue}>{consulta.indicaciones}</Text>
                        </View>
                      ) : null}

                      {consulta.observaciones ? (
                        <View style={styles.historyField}>
                          <Text style={styles.historyFieldLabel}>Observaciones:</Text>
                          <Text style={styles.historyFieldValue}>{consulta.observaciones}</Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* 4. Registros de Signos Vitales */}
          {pestanaActiva === 'enfermeria' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="heart-pulse" size={18} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Controles de Signos Vitales</Text>
              </View>

              {cargandoHistorial ? (
                <ActivityIndicator size="small" color="#0047a6" style={{ marginVertical: 20 }} />
              ) : historial.enfermeria.length === 0 ? (
                <ItemVacio texto="No hay registros de signos vitales para este paciente." />
              ) : (
                historial.enfermeria.map((reg) => {
                  let imcBadge = null;
                  if (reg.peso && reg.talla) {
                    const tallaM = Number(reg.talla) / 100;
                    if (tallaM > 0) {
                      const imcVal = (Number(reg.peso) / (tallaM * tallaM)).toFixed(1);
                      let imcColor = '#059669';
                      let imcBg = '#ecfdf5';
                      let imcTexto = 'Normal';
                      if (imcVal < 18.5) {
                        imcColor = '#d97706';
                        imcBg = '#fffbeb';
                        imcTexto = 'Bajo peso';
                      } else if (imcVal >= 25 && imcVal < 30) {
                        imcColor = '#ea580c';
                        imcBg = '#fff7ed';
                        imcTexto = 'Sobrepeso';
                      } else if (imcVal >= 30) {
                        imcColor = '#dc2626';
                        imcBg = '#fef2f2';
                        imcTexto = 'Obesidad';
                      }
                      imcBadge = { val: imcVal, color: imcColor, bg: imcBg, texto: imcTexto };
                    }
                  }

                  return (
                    <View style={styles.historyCard} key={reg.id_registro_enfermeria}>
                      <View style={styles.historyTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyTitle}>
                            {reg.motivo_consulta || 'Control de Signos Vitales'}
                          </Text>
                        </View>
                        <View style={styles.historyDateBadge}>
                          <Text style={styles.historyDateText}>
                            {formatearFechaHora(reg.fecha_registro)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.vitalsGrid}>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>Peso</Text>
                          <Text style={styles.vitalValue}>{reg.peso != null ? `${reg.peso} kg` : '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>Talla</Text>
                          <Text style={styles.vitalValue}>{reg.talla != null ? `${reg.talla} cm` : '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>Temperatura</Text>
                          <Text style={styles.vitalValue}>{reg.temperatura != null ? `${reg.temperatura} °C` : '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>P. Arterial</Text>
                          <Text style={styles.vitalValue}>{reg.presion_arterial || '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>F. Cardíaca</Text>
                          <Text style={styles.vitalValue}>{reg.frecuencia_cardiaca != null ? `${reg.frecuencia_cardiaca} lpm` : '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>F. Respiratoria</Text>
                          <Text style={styles.vitalValue}>{reg.frecuencia_respiratoria != null ? `${reg.frecuencia_respiratoria} rpm` : '--'}</Text>
                        </View>
                        <View style={styles.vitalBox}>
                          <Text style={styles.vitalLabel}>Sat. Oxígeno</Text>
                          <Text style={styles.vitalValue}>{reg.saturacion_oxigeno != null ? `${reg.saturacion_oxigeno}%` : '--'}</Text>
                        </View>
                        {imcBadge && (
                          <View style={[styles.vitalBox, { backgroundColor: imcBadge.bg, borderColor: imcBadge.color }]}>
                            <Text style={[styles.vitalLabel, { color: imcBadge.color }]}>IMC ({imcBadge.texto})</Text>
                            <Text style={[styles.vitalValue, { color: imcBadge.color }]}>{imcBadge.val}</Text>
                          </View>
                        )}
                      </View>

                      {reg.observaciones ? (
                        <View style={[styles.historyField, { marginTop: 8 }]}>
                          <Text style={styles.historyFieldLabel}>Observaciones:</Text>
                          <Text style={styles.historyFieldValue}>{reg.observaciones}</Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* 5. Antecedentes Registrados */}
          {pestanaActiva === 'antecedentes' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Feather name="clock" size={17} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Antecedentes Clínicos del Paciente</Text>
              </View>

              {cargandoHistorial ? (
                <ActivityIndicator size="small" color="#0047a6" style={{ marginVertical: 20 }} />
              ) : historial.antecedentes.length === 0 ? (
                <ItemVacio texto="No hay antecedentes específicos registrados para este paciente." />
              ) : (
                historial.antecedentes.map((ant) => (
                  <View style={styles.historyCard} key={ant.id_antecedente || ant.id}>
                    <View style={styles.historyTop}>
                      <Text style={styles.historyTitle}>
                        {ant.tipo_antecedente || 'Antecedente'}
                      </Text>
                      <View style={styles.historyDateBadge}>
                        <Text style={styles.historyDateText}>
                          {formatearFechaHora(ant.fecha_registro || ant.created_at)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.historyFieldValue}>{ant.descripcion}</Text>
                  </View>
                ))
              )}
            </View>
          )}

        </ScrollView>

        {/* Modal Hijo para Editar/Crear Ficha Médica */}
        <ExpedienteModal
          visible={modalFormVisible}
          paciente={{ ...paciente, expediente: expedienteActual }}
          onClose={() => setModalFormVisible(false)}
          onSaved={handleSaved}
        />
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
    flex: 1,
    marginHorizontal: 8,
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
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  headerRightSpacer: {
    width: 38,
    height: 38,
  },
  content: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  profileCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0047a6',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  codeRow: {
    marginTop: 2,
  },
  profileCode: {
    fontSize: 12,
    color: '#64748b',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 6,
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  badgeWarning: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bloodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  bloodBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#dc2626',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  actionBtnOutline: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  actionBtnPrimary: {
    backgroundColor: '#0047a6',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionBtnOutlineText: {
    color: '#0047a6',
  },
  actionBtnPrimaryText: {
    color: '#ffffff',
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabButtonActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0047a6',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 16,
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
    marginBottom: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  datoFila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  datoIconoContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  datoTextContainer: {
    flex: 1,
  },
  datoEtiqueta: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  datoValor: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
    marginTop: 1,
  },
  tutorContainer: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
    marginBottom: 8,
  },
  noRecordBox: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  noRecordTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 8,
  },
  noRecordDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  createNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  createNowText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyItemContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  emptyItemText: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  historyDoctor: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  historyDateBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  historyDateText: {
    fontSize: 10,
    color: '#0047a6',
    fontWeight: '600',
  },
  historyField: {
    marginTop: 6,
  },
  historyFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  historyFieldValue: {
    fontSize: 13,
    color: '#1e293b',
    marginTop: 1,
  },
  vitalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  vitalBox: {
    width: '31%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  vitalLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  vitalValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
});