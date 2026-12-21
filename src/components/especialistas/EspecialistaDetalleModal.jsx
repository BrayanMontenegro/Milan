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
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, FontAwesome5, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';
import EspecialistaFormModal from './EspecialistaFormModal';

export default function EspecialistaDetalleModal({ especialista, visible, onClose, onStateChanged }) {
  const insets = useSafeAreaInsets();

  const [procesando, setProcesando] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  if (!especialista && !visible) return null;

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'DR';
  };

  const formatearFecha = (fecha) => {
    if (!fecha) return "No disponible";
    try {
      return new Date(fecha).toLocaleDateString("es-NI", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "No disponible";
    }
  };

  const formatearFechaHora = (fecha) => {
    if (!fecha) return "No disponible";
    try {
      return new Date(fecha).toLocaleString("es-NI", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "No disponible";
    }
  };

  const toggleEstado = async () => {
    if (!especialista) return;

    const nuevoEstado = !especialista.activo;

    Alert.alert(
      "Confirmación",
      `¿Deseas ${nuevoEstado ? 'activar' : 'desactivar'} al especialista Dr/a. ${especialista.nombres} ${especialista.apellidos}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: nuevoEstado ? "Sí, Activar" : "Sí, Desactivar",
          style: nuevoEstado ? "default" : "destructive",
          onPress: async () => {
            try {
              setProcesando(true);
              const { error } = await supabase
                .from('especialistas')
                .update({ activo: nuevoEstado, updated_at: new Date().toISOString() })
                .eq('id_especialista', especialista.id_especialista);

              if (error) throw error;

              if (onStateChanged) onStateChanged();
              Alert.alert("Actualizado", `El especialista ha sido ${nuevoEstado ? 'activado' : 'desactivado'} exitosamente.`);
            } catch (error) {
              console.error("Error actualizando estado:", error);
              Alert.alert("Error", "No se pudo actualizar el estado del especialista.");
            } finally {
              setProcesando(false);
            }
          }
        }
      ]
    );
  };

  const llamarTelefono = (tel) => {
    if (!tel) return;
    const cleanTel = tel.replace(/[^0-9]/g, '');
    Linking.openURL(`tel:${cleanTel}`).catch(() => {
      Alert.alert('Error', 'No se pudo iniciar la llamada.');
    });
  };

  const enviarCorreo = (email) => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`).catch(() => {
      Alert.alert('Error', 'No se pudo abrir la app de correo.');
    });
  };

  const esActivo = especialista?.activo === true;
  const nombreEspecialidad = especialista?.especialidades?.nombre || 'Sin especialidad';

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
        <RNStatusBar barStyle="light-content" translucent />

        {/* Cabecera Azul Clínica (con safe area) */}
        <View style={[styles.headerBar, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Feather name="x" size={22} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerSubtitle}>Directorio Médico</Text>
            <Text style={styles.headerTitle}>Perfil del Especialista</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        {especialista ? (
          <>
            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: 30 + Math.max(insets.bottom, 10) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Voucher / Tarjeta Principal del Médico */}
              <View style={styles.doctorVoucherCard}>
                <View style={styles.avatarBigWrapper}>
                  <View style={[styles.avatarBig, !esActivo && styles.avatarBigInactive]}>
                    <Text style={[styles.avatarBigText, !esActivo && styles.avatarBigTextInactive]}>
                      {obtenerIniciales(especialista.nombres, especialista.apellidos)}
                    </Text>
                  </View>
                  <View style={[styles.activeDotOuter, esActivo ? styles.dotOuterActive : styles.dotOuterInactive]}>
                    <View style={[styles.activeDotCore, esActivo ? styles.dotCoreActive : styles.dotCoreInactive]} />
                  </View>
                </View>

                <Text style={styles.voucherDoctorName}>
                  Dr/a. {especialista.nombres} {especialista.apellidos}
                </Text>

                <View style={styles.voucherMetaRow}>
                  <View style={styles.voucherSpecialtyBadge}>
                    <FontAwesome5 name="stethoscope" size={11} color="#0047a6" style={{ marginRight: 5 }} />
                    <Text style={styles.voucherSpecialtyText}>{nombreEspecialidad}</Text>
                  </View>

                  <View style={[styles.voucherStatusBadge, esActivo ? styles.statusBadgeActive : styles.statusBadgeInactive]}>
                    <Text style={[styles.voucherStatusText, esActivo ? styles.statusTextActive : styles.statusTextInactive]}>
                      {esActivo ? 'Personal Activo' : 'Personal Inactivo'}
                    </Text>
                  </View>
                </View>

                {especialista.codigo_profesional ? (
                  <View style={styles.voucherCodeBadge}>
                    <Feather name="award" size={12} color="#0047a6" style={{ marginRight: 5 }} />
                    <Text style={styles.voucherCodeText}>Código: {especialista.codigo_profesional}</Text>
                  </View>
                ) : null}
              </View>

              {/* Sección 1: Información Profesional */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <FontAwesome5 name="user-md" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Información Profesional</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nombre Completo</Text>
                  <Text style={styles.infoValue}>{especialista.nombres} {especialista.apellidos}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Código Profesional</Text>
                  <Text style={[styles.infoValue, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '700' }]}>
                    {especialista.codigo_profesional || 'No asignado'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Especialidad Médica</Text>
                  <Text style={[styles.infoValue, { color: '#0047a6', fontWeight: '700' }]}>
                    {nombreEspecialidad}
                  </Text>
                </View>

                <View style={styles.descriptionBox}>
                  <View style={styles.descriptionHeader}>
                    <Feather name="info" size={13} color="#0047a6" style={{ marginRight: 5 }} />
                    <Text style={styles.descriptionLabel}>Sobre la especialidad</Text>
                  </View>
                  <Text style={styles.descriptionText}>
                    {especialista.especialidades?.descripcion || "Especialidad clínica orientada a la atención integral del paciente."}
                  </Text>
                </View>
              </View>

              {/* Sección 2: Información de Contacto */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="phone-call" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Canales de Contacto</Text>
                </View>

                <View style={styles.contactItemBox}>
                  <View style={styles.contactItemLeft}>
                    <View style={styles.contactIconCircle}>
                      <Feather name="phone" size={14} color="#0047a6" />
                    </View>
                    <View>
                      <Text style={styles.contactItemLabel}>Teléfono de Atención</Text>
                      <Text style={styles.contactItemValue}>{especialista.telefono || 'Sin teléfono registrado'}</Text>
                    </View>
                  </View>

                  {especialista.telefono ? (
                    <TouchableOpacity
                      style={styles.contactActionButton}
                      activeOpacity={0.8}
                      onPress={() => llamarTelefono(especialista.telefono)}
                    >
                      <Feather name="phone" size={13} color="#0047a6" style={{ marginRight: 4 }} />
                      <Text style={styles.contactActionText}>Llamar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View style={[styles.contactItemBox, { marginTop: 10 }]}>
                  <View style={styles.contactItemLeft}>
                    <View style={styles.contactIconCircle}>
                      <Feather name="mail" size={14} color="#0047a6" />
                    </View>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.contactItemLabel}>Correo Electrónico</Text>
                      <Text style={styles.contactItemValue} numberOfLines={1}>{especialista.correo || 'Sin correo registrado'}</Text>
                    </View>
                  </View>

                  {especialista.correo ? (
                    <TouchableOpacity
                      style={styles.contactActionButton}
                      activeOpacity={0.8}
                      onPress={() => enviarCorreo(especialista.correo)}
                    >
                      <Feather name="send" size={13} color="#0047a6" style={{ marginRight: 4 }} />
                      <Text style={styles.contactActionText}>Escribir</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* Sección 3: Metadatos de Registro */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="clock" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Historial en Sistema</Text>
                </View>

                <View style={styles.metaInfoRow}>
                  <View style={styles.metaInfoCol}>
                    <Text style={styles.metaInfoLabel}>Fecha de Alta</Text>
                    <Text style={styles.metaInfoValue}>{formatearFecha(especialista.created_at)}</Text>
                  </View>

                  <View style={styles.metaDividerVertical} />

                  <View style={styles.metaInfoCol}>
                    <Text style={styles.metaInfoLabel}>Última Actualización</Text>
                    <Text style={styles.metaInfoValue}>{formatearFechaHora(especialista.updated_at)}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* Barra Inferior Fija de Acciones (con safe area) */}
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
              <TouchableOpacity
                style={[styles.bottomButton, styles.editButton]}
                activeOpacity={0.8}
                onPress={() => setFormVisible(true)}
              >
                <Feather name="edit-2" size={16} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.editButtonText}>Editar Doctor</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.bottomButton,
                  esActivo ? styles.deactivateButton : styles.activateButton
                ]}
                activeOpacity={0.8}
                onPress={toggleEstado}
                disabled={procesando}
              >
                {procesando ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Feather
                      name={esActivo ? "user-x" : "user-check"}
                      size={16}
                      color="#ffffff"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.stateButtonText}>
                      {esActivo ? "Desactivar" : "Activar"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : null}
      </View>

      {/* Modal de Formulario de Edición */}
      <EspecialistaFormModal
        visible={formVisible}
        especialista={especialista}
        onClose={() => setFormVisible(false)}
        onSaved={(updatedData) => {
          if (onStateChanged) onStateChanged(updatedData);
          setFormVisible(false);
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0047a6',
    paddingHorizontal: 16,
    // paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 14,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#bae6fd',
    letterSpacing: 0.2,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  scrollContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },

  // Voucher del Médico
  doctorVoucherCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 14,
  },
  avatarBigWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarBig: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBigInactive: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  avatarBigText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0047a6',
  },
  avatarBigTextInactive: {
    color: '#64748b',
  },
  activeDotOuter: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotOuterActive: {
    shadowColor: '#059669',
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  dotOuterInactive: {
    shadowColor: '#dc2626',
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  activeDotCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotCoreActive: {
    backgroundColor: '#10b981',
  },
  dotCoreInactive: {
    backgroundColor: '#ef4444',
  },
  voucherDoctorName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 8,
  },
  voucherMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  voucherSpecialtyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  voucherSpecialtyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },
  voucherStatusBadge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  statusBadgeInactive: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  voucherStatusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  statusTextActive: {
    color: '#059669',
  },
  statusTextInactive: {
    color: '#dc2626',
  },
  voucherCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  voucherCodeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },

  // Tarjetas de Sección
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  infoRow: {
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  descriptionBox: {
    marginTop: 6,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  descriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  descriptionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  descriptionText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },

  // Contacto Items
  contactItemBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  contactItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  contactIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  contactItemLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  contactItemValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 1,
  },
  contactActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  contactActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },

  // Historial en Sistema
  metaInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metaInfoCol: {
    flex: 1,
  },
  metaInfoLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 2,
  },
  metaInfoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  metaDividerVertical: {
    width: 1,
    height: 28,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 12,
  },

  // Barra de Botones Inferiores (sin paddingBottom fijo; viene de insets)
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10,
  },
  bottomButton: {
    flex: 1,
    flexDirection: 'row',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  editButtonText: {
    color: '#0047a6',
    fontWeight: '700',
    fontSize: 14,
  },
  activateButton: {
    backgroundColor: '#059669',
  },
  deactivateButton: {
    backgroundColor: '#dc2626',
  },
  stateButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
});