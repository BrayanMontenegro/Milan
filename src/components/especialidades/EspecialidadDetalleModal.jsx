import React, { useEffect, useState, useCallback } from 'react';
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
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import EspecialidadModal from './EspecialidadModal';

export default function EspecialidadDetalleModal({ especialidadId, visible, onClose, onStateChanged }) {
  const insets = useSafeAreaInsets();

  const [especialidad, setEspecialidad] = useState(null);
  const [medicos, setMedicos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  const cargarDetalle = useCallback(async () => {
    if (!especialidadId) return;

    try {
      setCargando(true);
      const [espResp, medResp] = await Promise.all([
        supabase
          .from('especialidades')
          .select('*')
          .eq('id_especialidad', especialidadId)
          .single(),

        supabase
          .from('especialistas')
          .select('id_especialista, nombres, apellidos, telefono, activo')
          .eq('id_especialidad', especialidadId)
          .eq('activo', true)
          .order('apellidos', { ascending: true }),
      ]);

      if (espResp.error) throw espResp.error;

      setEspecialidad(espResp.data);
      setMedicos(medResp.data || []);
    } catch (error) {
      console.error("Error al cargar detalle de especialidad:", error);
      Alert.alert("Error", "No se pudo cargar la información de la especialidad.");
      onClose();
    } finally {
      setCargando(false);
    }
  }, [especialidadId, onClose]);

  useEffect(() => {
    if (visible && especialidadId) {
      cargarDetalle();
    } else {
      setEspecialidad(null);
      setMedicos([]);
    }
  }, [visible, especialidadId, cargarDetalle]);

  const obtenerIniciales = (nombre) => {
    return nombre ? nombre.substring(0, 2).toUpperCase() : 'ES';
  };

  const toggleEstado = async () => {
    if (!especialidad) return;

    const nuevoEstado = !especialidad.activo;

    Alert.alert(
      "Confirmar Cambio de Estado",
      `¿Deseas ${nuevoEstado ? 'activar' : 'desactivar'} la especialidad "${especialidad.nombre}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: nuevoEstado ? "Sí, Activar" : "Sí, Desactivar",
          style: nuevoEstado ? "default" : "destructive",
          onPress: async () => {
            try {
              setProcesando(true);
              const { error } = await supabase
                .from('especialidades')
                .update({
                  activo: nuevoEstado,
                  updated_at: new Date().toISOString()
                })
                .eq('id_especialidad', especialidad.id_especialidad);

              if (error) throw error;

              setEspecialidad(prev => ({ ...prev, activo: nuevoEstado }));
              if (onStateChanged) onStateChanged();
              Alert.alert("Éxito", `Especialidad ${nuevoEstado ? 'activada' : 'desactivada'} correctamente.`);
            } catch (error) {
              console.error("Error actualizando estado de especialidad:", error);
              Alert.alert("Error", "No se pudo actualizar el estado de la especialidad.");
            } finally {
              setProcesando(false);
            }
          }
        }
      ]
    );
  };

  const esActiva = especialidad?.activo !== false;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.screenContainer}>
        <StatusBar style="light" translucent backgroundColor="transparent" />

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
              <MaterialCommunityIcons name="stethoscope" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>CATÁLOGO MÉDICO</Text>
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {especialidad?.nombre || 'Detalle de Especialidad'}
            </Text>
          </View>

          <View style={{ width: 38 }} />
        </View>

        {cargando ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={styles.loadingText}>Cargando información...</Text>
          </View>
        ) : !especialidad ? (
          <View style={styles.centerContainer}>
            <Feather name="alert-circle" size={40} color="#94a3b8" />
            <Text style={styles.errorText}>No se encontró información de la especialidad.</Text>
          </View>
        ) : (
          <View style={styles.bodyWrapper}>
            <ScrollView
              style={styles.content}
              contentContainerStyle={[
                styles.scrollInner,
                { paddingBottom: 20 + Math.max(insets.bottom, 10) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Tarjeta de Presentación */}
              <View style={styles.profileCard}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>
                    {obtenerIniciales(especialidad.nombre)}
                  </Text>
                </View>

                <Text style={styles.nameText}>{especialidad.nombre}</Text>

                <View style={styles.badgesRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      esActiva ? styles.badgeSuccess : styles.badgeDanger
                    ]}
                  >
                    <Feather
                      name={esActiva ? 'check-circle' : 'slash'}
                      size={12}
                      color={esActiva ? '#059669' : '#dc2626'}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: esActiva ? '#059669' : '#dc2626' }
                      ]}
                    >
                      {esActiva ? 'Especialidad Activa' : 'Especialidad Inactiva'}
                    </Text>
                  </View>

                  <View style={styles.doctorsCountBadge}>
                    <FontAwesome5 name="user-md" size={11} color="#0047a6" style={{ marginRight: 5 }} />
                    <Text style={styles.doctorsCountBadgeText}>
                      {medicos.length} {medicos.length === 1 ? 'médico asignado' : 'médicos asignados'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Sección: Descripción */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="file-text" size={15} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Descripción del Área Médica</Text>
                </View>
                <Text style={styles.descripcionText}>
                  {especialidad.descripcion || 'Sin descripción registrada para esta especialidad.'}
                </Text>
              </View>

              {/* Sección: Médicos Asignados */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconCircle}>
                    <FontAwesome5 name="user-md" size={14} color="#0047a6" />
                  </View>
                  <View>
                    <Text style={styles.sectionTitle}>Médicos Especialistas</Text>
                    <Text style={styles.sectionSubtitle}>Personal médico activo en esta rama</Text>
                  </View>
                </View>

                {medicos.length === 0 ? (
                  <View style={styles.emptyDoctorsBox}>
                    <Feather name="users" size={24} color="#cbd5e1" style={{ marginBottom: 6 }} />
                    <Text style={styles.emptyDoctorsText}>No hay médicos asociados a esta especialidad</Text>
                  </View>
                ) : (
                  <View style={styles.doctorsList}>
                    {medicos.map((med) => {
                      const nombreDoc = `${med.nombres || ''} ${med.apellidos || ''}`.trim();
                      return (
                        <View key={med.id_especialista} style={styles.doctorItem}>
                          <View style={styles.doctorItemIcon}>
                            <FontAwesome5 name="user-md" size={12} color="#0047a6" />
                          </View>
                          <View style={styles.doctorItemInfo}>
                            <Text style={styles.doctorItemName}>Dr/a. {nombreDoc}</Text>
                            {med.telefono ? (
                              <Text style={styles.doctorItemPhone}>Tel: {med.telefono}</Text>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Barra de Acciones Inferior (con safe area) */}
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
              <TouchableOpacity
                style={styles.btnEditar}
                onPress={() => setFormVisible(true)}
                activeOpacity={0.8}
              >
                <Feather name="edit-2" size={16} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.btnEditarText}>Editar Especialidad</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.btnEstado,
                  esActiva ? styles.btnDesactivar : styles.btnActivar
                ]}
                onPress={toggleEstado}
                disabled={procesando}
                activeOpacity={0.8}
              >
                {procesando ? (
                  <ActivityIndicator size="small" color={esActiva ? '#dc2626' : '#059669'} />
                ) : (
                  <>
                    <Feather
                      name={esActiva ? "slash" : "check-circle"}
                      size={16}
                      color={esActiva ? '#dc2626' : '#059669'}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.btnEstadoText,
                        { color: esActiva ? '#dc2626' : '#059669' }
                      ]}
                    >
                      {esActiva ? "Desactivar" : "Activar"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Modal de Edición */}
        <EspecialidadModal
          visible={formVisible}
          especialidad={especialidad}
          onClose={() => setFormVisible(false)}
          onSaved={() => {
            setFormVisible(false);
            cargarDetalle();
            if (onStateChanged) onStateChanged();
          }}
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
  bodyWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 3,
  },
  headerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#bae6fd',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 17,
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

  // Perfil
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0047a6',
  },
  nameText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 10,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  badgeDanger: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  doctorsCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  doctorsCountBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0047a6',
  },

  // Sección
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  descripcionText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },

  // Médicos
  emptyDoctorsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  emptyDoctorsText: {
    fontSize: 12,
    color: '#64748b',
  },
  doctorsList: {
    gap: 8,
  },
  doctorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  doctorItemIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  doctorItemInfo: {
    flex: 1,
  },
  doctorItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  doctorItemPhone: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },

  // Centrados / Loading
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 10,
  },
  errorText: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 10,
    textAlign: 'center',
  },

  // Footer (sin paddingBottom fijo; viene de insets)
  footer: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  btnEditar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnEditarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },
  btnEstado: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
  },
  btnActivar: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  btnDesactivar: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  btnEstadoText: {
    fontSize: 13,
    fontWeight: '700',
  },
});