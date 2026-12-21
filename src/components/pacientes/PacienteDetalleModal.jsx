import React, { useEffect, useState } from 'react';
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
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, Ionicons, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import PacienteFormModal from './PacienteFormModal';

const formatearFechaLarga = (fecha) => {
  if (!fecha) return "No registrada";
  const partes = fecha.split('-');
  if (partes.length === 3) {
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    const anio = partes[0];
    const mesIndex = parseInt(partes[1], 10) - 1;
    const dia = parseInt(partes[2], 10);
    const mes = meses[mesIndex] || partes[1];
    return `${dia} de ${mes}, ${anio}`;
  }
  return fecha;
};

const calcularEdad = (fechaNacimiento) => {
  if (!fechaNacimiento) return null;
  const nacimiento = new Date(`${fechaNacimiento}T00:00:00`);
  if (Number.isNaN(nacimiento.getTime())) return null;

  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const mes = hoy.getMonth() - nacimiento.getMonth();

  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
    edad--;
  }
  return edad;
};

export default function PacienteDetalleModal({ pacienteId, visible, onClose, onStateChanged }) {
  const insets = useSafeAreaInsets();

  const { perfil } = useAuth();
  const nombreRol = (perfil?.roles?.nombre || '').toUpperCase();
  const esEnfermeria = nombreRol === 'ENFERMERIA';

  const [paciente, setPaciente] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    if (visible && pacienteId) {
      cargarDetalle();
    } else {
      setPaciente(null);
    }
  }, [visible, pacienteId]);

  const cargarDetalle = async () => {
    try {
      setCargando(true);
      const { data, error } = await supabase
        .from('pacientes')
        .select('*')
        .eq('id_paciente', pacienteId)
        .single();

      if (error) throw error;
      setPaciente(data);
    } catch (error) {
      console.error("Error al cargar detalle:", error);
      Alert.alert("Error", "No se pudo cargar la información del paciente.");
      onClose();
    } finally {
      setCargando(false);
    }
  };

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'P';
  };

  const handleLlamar = (numero) => {
    if (!numero) return;
    const limpio = numero.replace(/\D/g, '');
    Linking.openURL(`tel:${limpio}`).catch(() => {
      Alert.alert("Aviso", "No se pudo iniciar la llamada.");
    });
  };

  const handleWhatsApp = (numero) => {
    if (!numero) return;
    const limpio = numero.replace(/\D/g, '');
    Linking.openURL(`https://wa.me/505${limpio}`).catch(() => {
      Alert.alert("Aviso", "No se pudo abrir WhatsApp.");
    });
  };

  const handleCorreo = (email) => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`).catch(() => {
      Alert.alert("Aviso", "No se pudo abrir el correo.");
    });
  };

  const toggleEstado = async () => {
    if (!paciente) return;

    const nuevoEstado = !paciente.activo;

    Alert.alert(
      "Confirmar cambio de estado",
      `¿Desea cambiar el estado del paciente a ${nuevoEstado ? 'Activo' : 'Inactivo'}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: nuevoEstado ? "Sí, Activar" : "Sí, Desactivar",
          style: nuevoEstado ? "default" : "destructive",
          onPress: async () => {
            try {
              setProcesando(true);
              const { error } = await supabase
                .from('pacientes')
                .update({ activo: nuevoEstado })
                .eq('id_paciente', paciente.id_paciente);

              if (error) throw error;

              setPaciente(prev => ({ ...prev, activo: nuevoEstado }));
              if (onStateChanged) onStateChanged();
              Alert.alert("Éxito", `El paciente ahora está ${nuevoEstado ? 'Activo' : 'Inactivo'}.`);

            } catch (error) {
              console.error("Error actualizando estado:", error);
              Alert.alert("Error", "No se pudo actualizar el estado.");
            } finally {
              setProcesando(false);
            }
          }
        }
      ]
    );
  };

  const InfoItem = ({ icon, label, value, onPress, isLink }) => {
    const content = (
      <View style={styles.infoItemRow}>
        <View style={styles.infoIconWrapper}>
          {icon}
        </View>
        <View style={styles.infoTextContainer}>
          <Text style={styles.infoItemLabel}>{label}</Text>
          <Text style={[styles.infoItemValue, isLink && styles.infoItemValueLink]} numberOfLines={2}>
            {value || 'No especificado'}
          </Text>
        </View>
        {isLink && (
          <Feather name="external-link" size={13} color="#0047a6" style={{ marginLeft: 6 }} />
        )}
      </View>
    );

    if (onPress && value) {
      return (
        <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.infoItemWrapper}>
          {content}
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.infoItemWrapper}>
        {content}
      </View>
    );
  };

  const edad = paciente ? calcularEdad(paciente.fecha_nacimiento) : null;
  const esMenor = paciente?.es_menor_edad || (edad !== null && edad < 18);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.container}>
        <RNStatusBar barStyle="dark-content" translucent />

        {/* Header Superior Clínico (con safe area) */}
        <View style={[styles.headerBar, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButtonCircle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={20} color="#334155" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Ficha del Paciente</Text>
            <Text style={styles.headerSubtitle}>Expediente clínico digital</Text>
          </View>

          <View style={styles.headerRightPill}>
            <Feather name="file-text" size={12} color="#0047a6" style={{ marginRight: 4 }} />
            <Text style={styles.headerRightPillText} numberOfLines={1}>
              {paciente?.codigo_expediente || 'S/E'}
            </Text>
          </View>
        </View>

        {cargando ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando expediente...</Text>
          </View>
        ) : !paciente ? (
          <View style={styles.centerContainer}>
            <View style={styles.errorIconCircle}>
              <Feather name="alert-circle" size={32} color="#dc2626" />
            </View>
            <Text style={styles.errorText}>Paciente no encontrado</Text>
            <Text style={styles.errorSubtext}>No se pudo recuperar la información del registro solicitado.</Text>
            <TouchableOpacity style={styles.errorBtn} onPress={onClose}>
              <Text style={styles.errorBtnText}>Volver al directorio</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: 25 + Math.max(insets.bottom, 10) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Tarjeta Hero del Paciente */}
              <View style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                  <View style={styles.avatarLarge}>
                    <Text style={styles.avatarLargeText}>
                      {obtenerIniciales(paciente.nombres, paciente.apellidos)}
                    </Text>
                    <View
                      style={[
                        styles.statusDotFloat,
                        { backgroundColor: paciente.activo ? '#059669' : '#dc2626' }
                      ]}
                    />
                  </View>

                  <View style={styles.heroInfoCol}>
                    <Text style={styles.heroNombre} numberOfLines={2}>
                      {paciente.nombres} {paciente.apellidos}
                    </Text>

                    <View style={styles.heroBadgesRow}>
                      <View
                        style={[
                          styles.statusBadgePill,
                          { backgroundColor: paciente.activo ? '#ecfdf5' : '#fef2f2' }
                        ]}
                      >
                        <View
                          style={[
                            styles.statusInnerDot,
                            { backgroundColor: paciente.activo ? '#059669' : '#dc2626' }
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: paciente.activo ? '#059669' : '#dc2626' }
                          ]}
                        >
                          {paciente.activo ? 'Paciente Activo' : 'Paciente Inactivo'}
                        </Text>
                      </View>

                      {esMenor && (
                        <View style={styles.menorBadgePill}>
                          <Ionicons name="body" size={11} color="#b45309" style={{ marginRight: 3 }} />
                          <Text style={styles.menorBadgeText}>Menor de edad</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {(paciente.telefono || paciente.correo) && (
                  <View style={styles.quickActionsRow}>
                    {paciente.telefono && (
                      <>
                        <TouchableOpacity
                          style={styles.quickActionBtn}
                          activeOpacity={0.8}
                          onPress={() => handleLlamar(paciente.telefono)}
                        >
                          <Feather name="phone" size={14} color="#0047a6" style={{ marginRight: 5 }} />
                          <Text style={styles.quickActionBtnText}>Llamar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.quickActionBtn, styles.quickActionWhatsApp]}
                          activeOpacity={0.8}
                          onPress={() => handleWhatsApp(paciente.telefono)}
                        >
                          <Ionicons name="logo-whatsapp" size={15} color="#15803d" style={{ marginRight: 5 }} />
                          <Text style={styles.quickActionWhatsAppText}>WhatsApp</Text>
                        </TouchableOpacity>
                      </>
                    )}

                    {paciente.correo && (
                      <TouchableOpacity
                        style={styles.quickActionBtn}
                        activeOpacity={0.8}
                        onPress={() => handleCorreo(paciente.correo)}
                      >
                        <Feather name="mail" size={14} color="#475569" style={{ marginRight: 5 }} />
                        <Text style={styles.quickActionBtnTextSecondary}>Correo</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>

              {/* TARJETA: INFORMACIÓN PERSONAL */}
              <View style={styles.detailCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderIconCircleBlue}>
                    <Feather name="user" size={16} color="#0047a6" />
                  </View>
                  <Text style={styles.cardTitle}>Información Personal</Text>
                </View>

                <View style={styles.cardContent}>
                  <InfoItem
                    icon={<Feather name="calendar" size={15} color="#64748b" />}
                    label="Fecha de nacimiento"
                    value={
                      edad !== null
                        ? `${formatearFechaLarga(paciente.fecha_nacimiento)} (${edad} ${edad === 1 ? 'año' : 'años'})`
                        : formatearFechaLarga(paciente.fecha_nacimiento)
                    }
                  />

                  <InfoItem
                    icon={<MaterialCommunityIcons name="gender-male-female" size={16} color="#64748b" />}
                    label="Sexo biológico"
                    value={paciente.sexo}
                  />

                  <InfoItem
                    icon={<Feather name="heart" size={15} color="#64748b" />}
                    label="Estado civil"
                    value={paciente.estado_civil}
                  />

                  <InfoItem
                    icon={<Feather name="briefcase" size={15} color="#64748b" />}
                    label="Ocupación / Profesión"
                    value={paciente.ocupacion}
                  />
                </View>
              </View>

              {/* TARJETA: CONTACTO Y UBICACIÓN */}
              <View style={styles.detailCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderIconCircleEmerald}>
                    <Feather name="map-pin" size={16} color="#059669" />
                  </View>
                  <Text style={styles.cardTitle}>Contacto y Procedencia</Text>
                </View>

                <View style={styles.cardContent}>
                  <InfoItem
                    icon={<Feather name="phone" size={15} color="#0047a6" />}
                    label="Teléfono principal"
                    value={paciente.telefono}
                    onPress={paciente.telefono ? () => handleLlamar(paciente.telefono) : null}
                    isLink={!!paciente.telefono}
                  />

                  <InfoItem
                    icon={<Feather name="mail" size={15} color="#0047a6" />}
                    label="Correo electrónico"
                    value={paciente.correo}
                    onPress={paciente.correo ? () => handleCorreo(paciente.correo) : null}
                    isLink={!!paciente.correo}
                  />

                  <InfoItem
                    icon={<Feather name="navigation" size={15} color="#64748b" />}
                    label="Procedencia"
                    value={paciente.procedencia}
                  />

                  <InfoItem
                    icon={<Feather name="home" size={15} color="#64748b" />}
                    label="Dirección domiciliar"
                    value={paciente.direccion}
                  />
                </View>
              </View>

              {/* TARJETA: TUTOR (SOLO PARA MENORES) */}
              {esMenor && (
                <View style={[styles.detailCard, styles.detailCardAmber]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderIconCircleAmber}>
                      <MaterialCommunityIcons name="shield-account-outline" size={18} color="#b45309" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitleAmber}>Tutor o Responsable Legal</Text>
                      <Text style={styles.cardSubtitleAmber}>Requerido para paciente menor de edad</Text>
                    </View>
                  </View>

                  <View style={styles.cardContent}>
                    <InfoItem
                      icon={<Feather name="user-check" size={15} color="#b45309" />}
                      label="Nombre completo del tutor"
                      value={paciente.nombre_tutor}
                    />

                    <InfoItem
                      icon={<Feather name="users" size={15} color="#b45309" />}
                      label="Parentesco con el menor"
                      value={paciente.parentesco_tutor}
                    />

                    <InfoItem
                      icon={<Feather name="phone" size={15} color="#0047a6" />}
                      label="Teléfono del tutor"
                      value={paciente.telefono_tutor}
                      onPress={paciente.telefono_tutor ? () => handleLlamar(paciente.telefono_tutor) : null}
                      isLink={!!paciente.telefono_tutor}
                    />
                  </View>
                </View>
              )}

              {/* TARJETA: OBSERVACIONES CLÍNICAS */}
              <View style={styles.detailCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderIconCircleIndigo}>
                    <Feather name="file-text" size={16} color="#4338ca" />
                  </View>
                  <Text style={styles.cardTitle}>Observaciones Clínicas</Text>
                </View>

                <View style={styles.cardContent}>
                  <View style={styles.observacionesBox}>
                    <Text style={styles.observacionesText}>
                      {paciente.observaciones && paciente.observaciones.trim().length > 0
                        ? paciente.observaciones
                        : "Sin antecedentes o notas especiales registradas en el expediente."}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={{ height: 16 }} />
            </ScrollView>

            {/* Barra Inferior Fija de Acciones (con safe area) */}
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
              {!esEnfermeria && (
                <TouchableOpacity
                  style={[
                    styles.estadoBtn,
                    paciente.activo ? styles.deactivateBtn : styles.activateBtn
                  ]}
                  onPress={toggleEstado}
                  disabled={procesando}
                  activeOpacity={0.8}
                >
                  {procesando ? (
                    <ActivityIndicator
                      size="small"
                      color={paciente.activo ? "#dc2626" : "#059669"}
                    />
                  ) : (
                    <View style={styles.btnContentRow}>
                      <Feather
                        name={paciente.activo ? "user-x" : "user-check"}
                        size={16}
                        color={paciente.activo ? "#dc2626" : "#059669"}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[
                          styles.estadoBtnText,
                          { color: paciente.activo ? "#dc2626" : "#059669" }
                        ]}
                      >
                        {paciente.activo ? "Desactivar" : "Activar"}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.editBtn, esEnfermeria && { flex: 1 }]}
                onPress={() => setFormVisible(true)}
                activeOpacity={0.85}
              >
                <Feather name="edit-3" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.editBtnText}>Editar Ficha</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Modal Formulario de Edición */}
      {paciente && (
        <PacienteFormModal
          visible={formVisible}
          paciente={paciente}
          onClose={() => setFormVisible(false)}
          onSaved={() => {
            cargarDetalle();
            if (onStateChanged) onStateChanged();
          }}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  /* 1. Header Bar (sin paddingTop fijo; viene de insets) */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  closeButtonCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
    fontWeight: '500',
  },
  headerRightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  headerRightPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0047a6',
    maxWidth: 90,
  },

  /* Estados de Carga y Error */
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13.5,
    color: '#64748b',
    fontWeight: '500',
  },
  errorIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  errorSubtext: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  errorBtn: {
    backgroundColor: '#0047a6',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* 2. Scroll & Hero Card */
  scrollContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarLarge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    position: 'relative',
  },
  avatarLargeText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0047a6',
  },
  statusDotFloat: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  heroInfoCol: {
    flex: 1,
  },
  heroNombre: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    lineHeight: 23,
    marginBottom: 6,
  },
  heroBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusInnerDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginRight: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  menorBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  menorBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b45309',
  },
  quickActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  quickActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },
  quickActionWhatsApp: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  quickActionWhatsAppText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  quickActionBtnSecondary: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  quickActionBtnTextSecondary: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },

  /* 3. Tarjetas Modulares */
  detailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  detailCardAmber: {
    backgroundColor: '#fffbeb',
    borderColor: '#fef3c7',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardHeaderIconCircleBlue: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardHeaderIconCircleEmerald: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardHeaderIconCircleAmber: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardHeaderIconCircleIndigo: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  cardTitleAmber: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#92400e',
    letterSpacing: -0.2,
  },
  cardSubtitleAmber: {
    fontSize: 11.5,
    color: '#b45309',
    fontWeight: '500',
    marginTop: 1,
  },
  cardContent: {
    gap: 12,
  },
  infoItemWrapper: {
    paddingVertical: 2,
  },
  infoItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoIconWrapper: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoItemLabel: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 2,
  },
  infoItemValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
    lineHeight: 19,
  },
  infoItemValueLink: {
    color: '#0047a6',
    fontWeight: '700',
  },
  observacionesBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  observacionesText: {
    fontSize: 13.5,
    color: '#334155',
    lineHeight: 20,
    fontStyle: 'italic',
  },

  /* 4. Bottom Sticky Bar (sin paddingBottom fijo; viene de insets) */
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  estadoBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  activateBtn: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  deactivateBtn: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  estadoBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  editBtn: {
    flex: 1.6,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  editBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});