import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
  Platform,
  KeyboardAvoidingView,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';

export default function EspecialidadModal({ visible, especialidad, onClose, onSaved }) {
  const insets = useSafeAreaInsets();

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [activo, setActivo] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorNombre, setErrorNombre] = useState('');

  useEffect(() => {
    if (visible) {
      setErrorNombre('');
      if (especialidad) {
        setNombre(especialidad.nombre || '');
        setDescripcion(especialidad.descripcion || '');
        setActivo(especialidad.activo !== false);
      } else {
        setNombre('');
        setDescripcion('');
        setActivo(true);
      }
    }
  }, [visible, especialidad]);

  const handleGuardar = async () => {
    if (!nombre.trim()) {
      setErrorNombre('El nombre de la especialidad es obligatorio.');
      Alert.alert('Atención', 'Por favor ingresa el nombre de la especialidad.');
      return;
    }

    try {
      setGuardando(true);

      const payload = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        activo: activo,
        updated_at: new Date().toISOString(),
      };

      if (especialidad?.id_especialidad) {
        const { error } = await supabase
          .from('especialidades')
          .update(payload)
          .eq('id_especialidad', especialidad.id_especialidad);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('especialidades')
          .insert(payload);

        if (error) throw error;
      }

      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error('Error al guardar especialidad:', error);
      Alert.alert('Error', error.message || 'No se pudo guardar la especialidad.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!guardando) onClose();
      }}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.screenContainer}>
        <RNStatusBar barStyle="light-content" translucent />

        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Header Clínico Unificado (con safe area) */}
          <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity
              onPress={onClose}
              disabled={guardando}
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
              <Text style={styles.headerTitle}>
                {especialidad ? 'Editar Especialidad' : 'Nueva Especialidad'}
              </Text>
            </View>

            <View style={{ width: 38 }} />
          </View>

          <ScrollView
            style={styles.content}
            contentContainerStyle={[
              styles.scrollInner,
              { paddingBottom: 20 + Math.max(insets.bottom, 10) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Formulario Principal */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconCircle}>
                  <MaterialCommunityIcons name="stethoscope" size={16} color="#0047a6" />
                </View>
                <View>
                  <Text style={styles.sectionTitle}>Datos de la Especialidad</Text>
                  <Text style={styles.sectionSubtitle}>Información para asignación de consultas y turnos</Text>
                </View>
              </View>

              {/* Nombre */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombre de la Especialidad *</Text>
                <TextInput
                  style={[styles.textInput, errorNombre ? styles.inputError : null]}
                  placeholder="Ej. Pediatría, Cardiología, Medicina General..."
                  value={nombre}
                  onChangeText={(t) => {
                    setNombre(t);
                    if (errorNombre) setErrorNombre('');
                  }}
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="words"
                />
                {errorNombre ? (
                  <Text style={styles.errorText}>{errorNombre}</Text>
                ) : null}
              </View>

              {/* Descripción */}
              <View style={[styles.inputGroup, { marginTop: 14 }]}>
                <Text style={styles.inputLabel}>Descripción</Text>
                <TextInput
                  style={[styles.textInput, styles.textArea]}
                  placeholder="Ingresar breve descripción del área médica o servicios ofrecidos..."
                  value={descripcion}
                  onChangeText={setDescripcion}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              {/* Toggle Estado Activo */}
              <View style={styles.switchCard}>
                <View style={styles.switchInfo}>
                  <Text style={styles.switchTitle}>Especialidad Activa</Text>
                  <Text style={styles.switchSubtitle}>
                    {activo
                      ? 'Disponible para asignar citas y doctores'
                      : 'Oculta en nuevos agendamientos'}
                  </Text>
                </View>
                <Switch
                  value={activo}
                  onValueChange={setActivo}
                  trackColor={{ false: '#cbd5e1', true: '#bfdbfe' }}
                  thumbColor={activo ? '#0047a6' : '#f8fafc'}
                />
              </View>
            </View>

            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Footer: Único Botón Principal (con safe area) */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
            <TouchableOpacity
              style={[styles.btnGuardar, guardando && styles.btnGuardarDisabled]}
              onPress={handleGuardar}
              disabled={guardando}
              activeOpacity={0.85}
            >
              {guardando ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.btnGuardarText}>
                    {especialidad ? 'Guardar Cambios' : 'Crear Especialidad'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  keyboardContainer: {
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

  // Tarjeta de sección
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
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

  // Campos
  inputGroup: {
    width: '100%',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#0f172a',
  },
  textArea: {
    height: 100,
    paddingTop: 10,
    paddingBottom: 10,
  },
  inputError: {
    borderColor: '#ef4444',
    backgroundColor: '#fff5f5',
  },
  errorText: {
    fontSize: 11,
    color: '#ef4444',
    marginTop: 4,
    fontWeight: '600',
  },

  // Switch Card
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  switchInfo: {
    flex: 1,
    marginRight: 12,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  switchSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },

  // Footer (sin paddingBottom fijo; viene de insets)
  footer: {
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
  btnGuardar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    height: 48,
    borderRadius: 12,
  },
  btnGuardarDisabled: {
    opacity: 0.6,
  },
  btnGuardarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});