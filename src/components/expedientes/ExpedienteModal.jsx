import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';

const GRUPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function ExpedienteModal({
  visible,
  paciente,
  onClose,
  onSaved
}) {
  const insets = useSafeAreaInsets();

  const [grupoSanguineo, setGrupoSanguineo] = useState('');
  const [alergias, setAlergias] = useState('');
  const [medicamentosActuales, setMedicamentosActuales] = useState('');
  const [enfermedadesCronicas, setEnfermedadesCronicas] = useState('');
  const [antecedentesImportantes, setAntecedentesImportantes] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const [guardando, setGuardando] = useState(false);

  const modoEdicion = Boolean(paciente?.expediente);

  useEffect(() => {
    if (visible && paciente) {
      const exp = paciente.expediente;
      if (exp) {
        setGrupoSanguineo(exp.grupo_sanguineo || '');
        setAlergias(exp.alergias || '');
        setMedicamentosActuales(exp.medicamentos_actuales || '');
        setEnfermedadesCronicas(exp.enfermedades_cronicas || '');
        setAntecedentesImportantes(exp.antecedentes_importantes || '');
        setObservaciones(exp.observaciones || '');
      } else {
        setGrupoSanguineo('');
        setAlergias('');
        setMedicamentosActuales('');
        setEnfermedadesCronicas('');
        setAntecedentesImportantes('');
        setObservaciones('');
      }
    }
  }, [visible, paciente]);

  if (!paciente) return null;

  const nombreCompleto = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim();

  const handleGuardar = async () => {
    try {
      setGuardando(true);

      const payload = {
        id_paciente: paciente.id_paciente,
        grupo_sanguineo: grupoSanguineo || null,
        alergias: alergias.trim() || null,
        medicamentos_actuales: medicamentosActuales.trim() || null,
        enfermedades_cronicas: enfermedadesCronicas.trim() || null,
        antecedentes_importantes: antecedentesImportantes.trim() || null,
        observaciones: observaciones.trim() || null,
        updated_at: new Date().toISOString()
      };

      if (modoEdicion && paciente.expediente?.id_expediente) {
        const { error } = await supabase
          .from('expedientes')
          .update(payload)
          .eq('id_expediente', paciente.expediente.id_expediente);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('expedientes')
          .insert(payload);

        if (error) throw error;
      }

      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      if (error?.code === '23505') {
        Alert.alert('Aviso', 'Este paciente ya cuenta con una ficha médica registrada.');
        if (onSaved) onSaved();
        onClose();
      } else {
        Alert.alert('Error', error.message || 'No se pudo guardar la ficha médica.');
      }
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
                <MaterialCommunityIcons name="file-document-edit-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
                <Text style={styles.headerBadgeText}>EXPEDIENTE CLÍNICO</Text>
              </View>
              <Text style={styles.headerTitle}>
                {modoEdicion ? 'Editar Ficha Médica' : 'Crear Ficha Médica'}
              </Text>
            </View>

            <View style={{ width: 38 }} />
          </View>

          <ScrollView
            style={styles.content}
            contentContainerStyle={[
              styles.scrollInner,
              { paddingBottom: 24 + Math.max(insets.bottom, 10) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Tarjeta Informativa del Paciente */}
            <View style={styles.patientCard}>
              <View style={styles.patientAvatarCircle}>
                <FontAwesome5 name="user-injured" size={16} color="#0047a6" />
              </View>
              <View style={styles.patientInfoCol}>
                <Text style={styles.patientName} numberOfLines={1}>{nombreCompleto}</Text>
                <View style={styles.patientMetaRow}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeText}>Exp: {paciente.codigo_expediente || 'S/N'}</Text>
                  </View>
                  {paciente.telefono ? (
                    <Text style={styles.patientMetaText}>• Tel: {paciente.telefono}</Text>
                  ) : null}
                  {paciente.sexo ? (
                    <Text style={styles.patientMetaText}>• Sexo: {paciente.sexo}</Text>
                  ) : null}
                </View>
              </View>
            </View>

            {/* SECCIÓN 1: GRUPO SANGUÍNEO */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="water" size={18} color="#dc2626" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Grupo Sanguíneo</Text>
              </View>
              <Text style={styles.sectionSubtitle}>Selecciona el tipo de sangre del paciente</Text>

              <View style={styles.bloodGrid}>
                {GRUPOS_SANGUINEOS.map((grupo) => {
                  const activo = grupoSanguineo === grupo;
                  return (
                    <TouchableOpacity
                      key={grupo}
                      style={[styles.bloodChip, activo && styles.bloodChipActive]}
                      onPress={() => setGrupoSanguineo(activo ? '' : grupo)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.bloodChipText, activo && styles.bloodChipTextActive]}>
                        {grupo}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* SECCIÓN 2: ALERGIAS Y MEDICACIÓN */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="pill" size={18} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Alergias y Medicamentos</Text>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputLabelRow}>
                  <Feather name="alert-circle" size={14} color="#ea580c" style={{ marginRight: 6 }} />
                  <Text style={styles.inputLabel}>Alergias conocidas</Text>
                </View>
                <TextInput
                  style={styles.textInputMulti}
                  multiline
                  numberOfLines={3}
                  value={alergias}
                  onChangeText={setAlergias}
                  placeholder="Ingresar alergias a medicamentos, alimentos u otras sustancias..."
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={[styles.inputGroup, { marginTop: 14 }]}>
                <View style={styles.inputLabelRow}>
                  <MaterialCommunityIcons name="pill" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                  <Text style={styles.inputLabel}>Medicamentos actuales</Text>
                </View>
                <TextInput
                  style={styles.textInputMulti}
                  multiline
                  numberOfLines={3}
                  value={medicamentosActuales}
                  onChangeText={setMedicamentosActuales}
                  placeholder="Ingresar medicamentos que consume habitualmente..."
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            {/* SECCIÓN 3: ANTECEDENTES Y ENFERMEDADES */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name="heart-pulse" size={18} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Historial y Antecedentes</Text>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputLabelRow}>
                  <MaterialCommunityIcons name="heart-pulse" size={14} color="#059669" style={{ marginRight: 6 }} />
                  <Text style={styles.inputLabel}>Enfermedades crónicas</Text>
                </View>
                <TextInput
                  style={styles.textInputMulti}
                  multiline
                  numberOfLines={3}
                  value={enfermedadesCronicas}
                  onChangeText={setEnfermedadesCronicas}
                  placeholder="Ingresar patologías como hipertensión, diabetes, asma, etc..."
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={[styles.inputGroup, { marginTop: 14 }]}>
                <View style={styles.inputLabelRow}>
                  <Feather name="file-text" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                  <Text style={styles.inputLabel}>Antecedentes médicos importantes</Text>
                </View>
                <TextInput
                  style={styles.textInputMulti}
                  multiline
                  numberOfLines={3}
                  value={antecedentesImportantes}
                  onChangeText={setAntecedentesImportantes}
                  placeholder="Ingresar cirugías previas, hospitalizaciones o datos relevantes..."
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            {/* SECCIÓN 4: OBSERVACIONES GENERALES */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Feather name="message-square" size={16} color="#0047a6" style={{ marginRight: 8 }} />
                <Text style={styles.sectionTitle}>Observaciones Generales</Text>
              </View>
              <TextInput
                style={styles.textInputMulti}
                multiline
                numberOfLines={3}
                value={observaciones}
                onChangeText={setObservaciones}
                placeholder="Ingresar notas, precauciones o recomendaciones adicionales..."
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Footer: Único Botón Principal (con safe area) */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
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
                    {modoEdicion ? 'Guardar Cambios' : 'Crear Ficha Médica'}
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
  patientCard: {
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
  patientAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  patientInfoCol: {
    flex: 1,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  patientMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 4,
    gap: 6,
  },
  codeBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  patientMetaText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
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
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 12,
  },
  bloodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bloodChip: {
    width: '22%',
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bloodChipActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  bloodChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  bloodChipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  inputGroup: {},
  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  textInputMulti: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 12,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 70,
    textAlignVertical: 'top',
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