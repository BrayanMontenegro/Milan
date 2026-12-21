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
  Platform,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, FontAwesome5, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';
import ProcedimientoFormModal from './ProcedimientoFormModal';

export default function ProcedimientoDetalleModal({ procedimiento, visible, onClose, onStateChanged }) {
  const insets = useSafeAreaInsets();

  const [procesando, setProcesando] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  if (!procedimiento && !visible) return null;

  const paciente = procedimiento?.consultas?.pacientes || {};
  const doctor = procedimiento?.consultas?.especialistas || {};
  const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Consulta sin paciente vinculado';
  const nombreDoctor = `${doctor.nombres || ''} ${doctor.apellidos || ''}`.trim();

  const formatearFecha = (fecha) => {
    if (!fecha) return 'No disponible';
    try {
      return new Date(fecha).toLocaleDateString('es-NI', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'No disponible';
    }
  };

  const formatearFechaHora = (fecha) => {
    if (!fecha) return 'No disponible';
    try {
      return new Date(fecha).toLocaleString('es-NI', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'No disponible';
    }
  };

  const handleEliminar = () => {
    if (!procedimiento) return;

    Alert.alert(
      'Eliminar Procedimiento',
      `¿Estás seguro de que deseas eliminar permanentemente el registro "${procedimiento.nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setProcesando(true);
              const { error } = await supabase
                .from('procedimientos_consulta')
                .delete()
                .eq('id_procedimiento', procedimiento.id_procedimiento);

              if (error) throw error;

              Alert.alert('Eliminado', 'Procedimiento eliminado de la base de datos.');
              if (onStateChanged) onStateChanged();
              onClose();
            } catch (err) {
              console.error('Error al eliminar procedimiento:', err);
              Alert.alert('Error', err?.message || 'No se pudo eliminar el procedimiento.');
            } finally {
              setProcesando(false);
            }
          }
        }
      ]
    );
  };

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
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={22} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerSubtitle}>Registro Clínico</Text>
            <Text style={styles.headerTitle}>Detalle del Procedimiento</Text>
          </View>
          <View style={{ width: 36 }} />
        </View>

        {procedimiento ? (
          <>
            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: 30 + Math.max(insets.bottom, 10) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Voucher Principal */}
              <View style={styles.voucherCard}>
                <View style={styles.avatarBigWrapper}>
                  <View style={styles.avatarBig}>
                    <MaterialCommunityIcons name="needle" size={32} color="#0047a6" />
                  </View>
                </View>

                <Text style={styles.voucherTitle}>{procedimiento.nombre}</Text>

                <View style={styles.voucherMetaRow}>
                  <View style={styles.badgeId}>
                    <MaterialCommunityIcons name="tag-outline" size={12} color="#0047a6" style={{ marginRight: 4 }} />
                    <Text style={styles.badgeIdText}>
                      ID: #{procedimiento.id_procedimiento?.slice(0, 8)}
                    </Text>
                  </View>

                  <View style={styles.badgeFecha}>
                    <Feather name="calendar" size={11} color="#059669" style={{ marginRight: 4 }} />
                    <Text style={styles.badgeFechaText}>
                      {formatearFecha(procedimiento.consultas?.fecha_consulta || procedimiento.created_at)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Sección 1: Consulta y Paciente */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="user" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Paciente y Consulta Médica</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Paciente Atendido</Text>
                  <Text style={styles.infoValueBold}>{nombrePaciente}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Código de Expediente</Text>
                  <Text style={[styles.infoValue, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '700' }]}>
                    {paciente.codigo_expediente || 'Sin expediente asignado'}
                  </Text>
                </View>

                {nombreDoctor ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Médico Responsable</Text>
                    <Text style={[styles.infoValue, { color: '#0047a6', fontWeight: '700' }]}>
                      Dr/a. {nombreDoctor}
                      {doctor.especialidades?.nombre ? ` • ${doctor.especialidades.nombre}` : ''}
                    </Text>
                  </View>
                ) : null}

                {procedimiento.consultas?.motivo_consulta ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Motivo de Consulta</Text>
                    <Text style={styles.infoValue}>{procedimiento.consultas.motivo_consulta}</Text>
                  </View>
                ) : null}

                {procedimiento.consultas?.diagnostico ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Diagnóstico Clínico</Text>
                    <Text style={styles.infoValue}>{procedimiento.consultas.diagnostico}</Text>
                  </View>
                ) : null}
              </View>

              {/* Sección: Detalle Económico y Facturación */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={[styles.sectionIconCircle, { backgroundColor: '#ecfdf5' }]}>
                    <MaterialCommunityIcons name="cash-register" size={14} color="#059669" />
                  </View>
                  <Text style={[styles.sectionTitle, { color: '#065f46' }]}>Detalle Económico y Cobro</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Precio Unitario</Text>
                  <Text style={styles.infoValueBold}>
                    C$ {Number(procedimiento.precio_unitario || 0).toLocaleString('es-NI')}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Cantidad Realizada</Text>
                  <Text style={styles.infoValue}>
                    {procedimiento.cantidad || 1} {Number(procedimiento.cantidad || 1) === 1 ? 'unidad' : 'unidades'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Subtotal Facturable</Text>
                  <Text style={[styles.infoValueBold, { color: '#059669', fontSize: 16 }]}>
                    C$ {Number(procedimiento.subtotal || ((procedimiento.cantidad || 1) * (procedimiento.precio_unitario || 0))).toLocaleString('es-NI')}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Origen del Servicio</Text>
                  <Text style={[styles.infoValue, { color: procedimiento.id_procedimiento_especialista ? '#0047a6' : '#64748b', fontWeight: '700' }]}>
                    {procedimiento.id_procedimiento_especialista
                      ? 'Tarifario Oficial del Especialista'
                      : 'Procedimiento Manual Clínico'}
                  </Text>
                </View>

                <View style={styles.billingVoucherNote}>
                  <Feather name="check-circle" size={12} color="#059669" style={{ marginRight: 6 }} />
                  <Text style={styles.billingVoucherNoteText}>
                    Disponible en Recepción/Caja para facturación al paciente.
                  </Text>
                </View>
              </View>

              {/* Sección 2: Descripción Técnica */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <MaterialCommunityIcons name="clipboard-text-outline" size={14} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Descripción del Procedimiento</Text>
                </View>

                <Text style={styles.bodyDescription}>
                  {procedimiento.descripcion || 'No se ingresó detalle o descripción técnica para este procedimiento.'}
                </Text>
              </View>

              {/* Sección 3: Observaciones Clínicas */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="file-text" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Observaciones y Cuidados</Text>
                </View>

                <Text style={styles.bodyDescription}>
                  {procedimiento.observaciones || 'Sin observaciones clínicas complementarias.'}
                </Text>
              </View>

              {/* Sección 4: Metadatos del Sistema */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="database" size={13} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Datos del Registro en BD</Text>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaCol}>
                    <Text style={styles.metaLabel}>id_procedimiento</Text>
                    <Text style={styles.metaCode} numberOfLines={1}>
                      {procedimiento.id_procedimiento}
                    </Text>
                  </View>
                </View>

                <View style={[styles.metaRow, { marginTop: 8 }]}>
                  <View style={styles.metaCol}>
                    <Text style={styles.metaLabel}>id_consulta</Text>
                    <Text style={styles.metaCode} numberOfLines={1}>
                      {procedimiento.id_consulta}
                    </Text>
                  </View>
                </View>

                {procedimiento.id_procedimiento_especialista ? (
                  <View style={[styles.metaRow, { marginTop: 8 }]}>
                    <View style={styles.metaCol}>
                      <Text style={styles.metaLabel}>id_procedimiento_especialista (Tarifario)</Text>
                      <Text style={styles.metaCode} numberOfLines={1}>
                        {procedimiento.id_procedimiento_especialista}
                      </Text>
                    </View>
                  </View>
                ) : null}

                <View style={[styles.metaRow, { marginTop: 8 }]}>
                  <View style={styles.metaCol}>
                    <Text style={styles.metaLabel}>Fecha de Creación</Text>
                    <Text style={styles.metaValue}>{formatearFechaHora(procedimiento.created_at)}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* Barra Inferior Fija (con safe area) */}
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
              <TouchableOpacity
                style={styles.btnDelete}
                activeOpacity={0.8}
                onPress={handleEliminar}
                disabled={procesando}
              >
                {procesando ? (
                  <ActivityIndicator size="small" color="#dc2626" />
                ) : (
                  <>
                    <Feather name="trash-2" size={16} color="#dc2626" style={{ marginRight: 6 }} />
                    <Text style={styles.btnDeleteText}>Eliminar</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnEdit}
                activeOpacity={0.85}
                onPress={() => setFormVisible(true)}
              >
                <Feather name="edit-2" size={16} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.btnEditText}>Editar Procedimiento</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}
      </View>

      {/* Modal de Formulario para Edición */}
      <ProcedimientoFormModal
        visible={formVisible}
        procedimiento={procedimiento}
        onClose={() => setFormVisible(false)}
        onSaved={() => {
          if (onStateChanged) onStateChanged();
          setFormVisible(false);
          onClose();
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
  voucherCard: {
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
    marginBottom: 12,
  },
  avatarBig: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  voucherTitle: {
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
  },
  badgeId: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  badgeIdText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0047a6',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  badgeFecha: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  badgeFechaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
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
    marginBottom: 12,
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
    fontSize: 13,
    color: '#334155',
    fontWeight: '500',
  },
  infoValueBold: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '700',
  },
  bodyDescription: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  metaRow: {
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metaCol: {
    width: '100%',
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  metaCode: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  metaValue: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '600',
  },
  billingVoucherNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginTop: 4,
  },
  billingVoucherNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: '#15803d',
    fontWeight: '600',
    lineHeight: 16,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    // paddingBottom dinámico aplicado inline con insets.bottom
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10,
  },
  btnDelete: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  btnDeleteText: {
    color: '#dc2626',
    fontWeight: '700',
    fontSize: 13,
  },
  btnEdit: {
    flex: 1,
    flexDirection: 'row',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0047a6',
  },
  btnEditText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
});