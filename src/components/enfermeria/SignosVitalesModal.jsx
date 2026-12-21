import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';

export default function SignosVitalesModal({ visible, cita, onClose, onGuardado }) {
  const { usuario } = useAuth();
  const insets = useSafeAreaInsets();

  const [guardando, setGuardando] = useState(false);
  const [formulario, setFormulario] = useState({
    peso: '',
    talla: '',
    temperatura: '',
    presion_arterial: '',
    frecuencia_cardiaca: '',
    frecuencia_respiratoria: '',
    saturacion_oxigeno: '',
    motivo_consulta: '',
    observaciones: '',
  });

  useEffect(() => {
    if (visible && cita) {
      setFormulario({
        peso: '',
        talla: '',
        temperatura: '',
        presion_arterial: '',
        frecuencia_cardiaca: '',
        frecuencia_respiratoria: '',
        saturacion_oxigeno: '',
        motivo_consulta: cita.motivo || '',
        observaciones: '',
      });
    }
  }, [visible, cita]);

  const paciente = cita?.pacientes || {};
  const especialista = cita?.especialistas || {};
  const especialidad = especialista?.especialidades || {};

  const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
  const nombreEspecialista = `${especialista.nombres || ''} ${especialista.apellidos || ''}`.trim() || 'Médico';
  const nombreEspecialidad = especialidad.nombre || 'Consulta General';

  const cambiarCampo = (campo, valor) => {
    setFormulario(prev => ({ ...prev, [campo]: valor }));
  };

  const formatearPresion = (text) => {
    const digitos = text.replace(/[^0-9]/g, '').slice(0, 6);
    const primerasDos = Number(digitos.slice(0, 2));
    const corte = (digitos.length >= 3 && primerasDos < 30) ? 3 : 2;

    if (digitos.length > corte) {
      return `${digitos.slice(0, corte)}/${digitos.slice(corte)}`;
    }
    return digitos;
  };

  // Cálculo en vivo de Índice de Masa Corporal (IMC)
  const calculoIMC = useMemo(() => {
    const p = parseFloat(formulario.peso);
    const t = parseFloat(formulario.talla);

    if (p > 0 && t > 0.5 && t < 2.5) {
      const imc = p / (t * t);
      const imcRedondeado = imc.toFixed(1);

      let estado = 'Normal';
      let color = '#10b981';
      let bg = '#ecfdf5';

      if (imc < 18.5) {
        estado = 'Bajo peso';
        color = '#d97706';
        bg = '#fffbeb';
      } else if (imc >= 18.5 && imc < 25) {
        estado = 'Normal';
        color = '#059669';
        bg = '#ecfdf5';
      } else if (imc >= 25 && imc < 30) {
        estado = 'Sobrepeso';
        color = '#ea580c';
        bg = '#fff7ed';
      } else {
        estado = 'Obesidad';
        color = '#dc2626';
        bg = '#fef2f2';
      }

      return { valor: imcRedondeado, estado, color, bg };
    }
    return null;
  }, [formulario.peso, formulario.talla]);

  const handleGuardar = async () => {
    if (!paciente.id_paciente) {
      Alert.alert("Atención", "No se encontró la información del paciente de la cita.");
      return;
    }

    setGuardando(true);

    try {
      const { data: registro, error: errorRegistro } = await supabase
        .from('registros_enfermeria')
        .insert({
          id_paciente: paciente.id_paciente,
          id_usuario: usuario?.id || null,
          peso: formulario.peso !== '' ? Number(formulario.peso) : null,
          talla: formulario.talla !== '' ? Number(formulario.talla) : null,
          temperatura: formulario.temperatura !== '' ? Number(formulario.temperatura) : null,
          presion_arterial: formulario.presion_arterial?.trim() || null,
          frecuencia_cardiaca: formulario.frecuencia_cardiaca !== '' ? Number(formulario.frecuencia_cardiaca) : null,
          frecuencia_respiratoria: formulario.frecuencia_respiratoria !== '' ? Number(formulario.frecuencia_respiratoria) : null,
          saturacion_oxigeno: formulario.saturacion_oxigeno !== '' ? Number(formulario.saturacion_oxigeno) : null,
          motivo_consulta: formulario.motivo_consulta?.trim() || null,
          observaciones: formulario.observaciones?.trim() || null,
        })
        .select()
        .single();

      if (errorRegistro) throw errorRegistro;

      const { error: errorCita } = await supabase
        .from('citas')
        .update({
          estado: 'CONFIRMADA',
          updated_at: new Date().toISOString(),
        })
        .eq('id_cita', cita.id_cita);

      if (errorCita) {
        if (registro?.id_registro_enfermeria) {
          await supabase.from('registros_enfermeria').delete().eq('id_registro_enfermeria', registro.id_registro_enfermeria);
        }
        throw errorCita;
      }

      Alert.alert(
        "Éxito",
        "Signos vitales registrados y cita confirmada correctamente para atención médica.",
        [{ text: "Continuar", onPress: onGuardado }]
      );
    } catch (error) {
      console.error("Error guardando signos vitales:", error);
      Alert.alert("Error", "Ocurrió un error al guardar los signos vitales.");
    } finally {
      setGuardando(false);
    }
  };

  if (!cita) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={guardando ? undefined : onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <RNStatusBar barStyle="dark-content" translucent />

        {/* Cabecera Clínica del Modal (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
          <TouchableOpacity
            onPress={onClose}
            disabled={guardando}
            style={styles.closeButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Feather name="x" size={20} color="#64748b" />
          </TouchableOpacity>

          <View style={styles.headerTitleBox}>
            <View style={styles.headerBadge}>
              <MaterialCommunityIcons name="heart-pulse" size={12} color="#0047a6" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>CONTROL DE SIGNOS VITALES</Text>
            </View>
            <Text style={styles.headerTitle}>Registro de Signos Vitales</Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: 30 + Math.max(insets.bottom, 10) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta Informativa de Paciente y Médico */}
          <View style={styles.patientCard}>
            <View style={styles.patientRow}>
              <View style={styles.patientAvatarCircle}>
                <Feather name="user" size={18} color="#0047a6" />
              </View>
              <View style={styles.patientInfoCol}>
                <Text style={styles.patientName} numberOfLines={1}>{nombrePaciente}</Text>
                <View style={styles.patientMetaRow}>
                  {paciente.codigo_expediente ? (
                    <View style={styles.metaPill}>
                      <Text style={styles.metaPillText}>{paciente.codigo_expediente}</Text>
                    </View>
                  ) : null}
                  <View style={[styles.metaPill, styles.metaPillBlue]}>
                    <Feather name="clock" size={10} color="#0047a6" style={{ marginRight: 3 }} />
                    <Text style={styles.metaPillTextBlue}>Cita de hoy</Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.doctorRow}>
              <View style={styles.doctorIconBox}>
                <FontAwesome5 name="user-md" size={13} color="#475569" />
              </View>
              <View style={styles.doctorInfoCol}>
                <Text style={styles.doctorLabel}>Atención con:</Text>
                <Text style={styles.doctorName}>Dr/a. {nombreEspecialista} <Text style={styles.doctorSpecialty}>({nombreEspecialidad})</Text></Text>
              </View>
            </View>
          </View>

          {/* ==========================================
              SECCIÓN 1: MEDIDAS ANTROPOMÉTRICAS
              ========================================== */}
          <View style={styles.sectionHeaderRow}>
            <MaterialCommunityIcons name="tape-measure" size={16} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Medidas Antropométricas</Text>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="weight-kilogram" size={14} color="#64748b" /> Peso (kg)
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#94a3b8"
                  value={formulario.peso}
                  onChangeText={(val) => cambiarCampo('peso', val.replace(/[^0-9.]/g, ''))}
                />
                <Text style={styles.inputUnit}>kg</Text>
              </View>
            </View>

            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="human-male-height" size={14} color="#64748b" /> Talla (m)
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#94a3b8"
                  value={formulario.talla}
                  onChangeText={(val) => cambiarCampo('talla', val.replace(/[^0-9.]/g, ''))}
                />
                <Text style={styles.inputUnit}>m</Text>
              </View>
            </View>
          </View>

          {/* Badge Dinámico de IMC */}
          {calculoIMC && (
            <View style={[styles.imcBadgeContainer, { backgroundColor: calculoIMC.bg, borderColor: calculoIMC.color }]}>
              <MaterialCommunityIcons name="scale-bathroom" size={18} color={calculoIMC.color} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.imcValueText, { color: calculoIMC.color }]}>
                  IMC: {calculoIMC.valor} kg/m² • {calculoIMC.estado}
                </Text>
                <Text style={styles.imcSubtext}>Calculado automáticamente a partir de peso y talla</Text>
              </View>
            </View>
          )}

          {/* ==========================================
              SECCIÓN 2: CONSTANTES VITALES
              ========================================== */}
          <View style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
            <MaterialCommunityIcons name="heart-pulse" size={16} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Constantes Vitales</Text>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="gauge" size={14} color="#64748b" /> P. Arterial
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numbers-and-punctuation"
                  placeholder="120/80"
                  placeholderTextColor="#94a3b8"
                  value={formulario.presion_arterial}
                  onChangeText={(val) => cambiarCampo('presion_arterial', formatearPresion(val))}
                />
                <Text style={styles.inputUnit}>mmHg</Text>
              </View>
            </View>

            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="heart" size={14} color="#64748b" /> Frec. Cardíaca
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  value={formulario.frecuencia_cardiaca}
                  onChangeText={(val) => cambiarCampo('frecuencia_cardiaca', val.replace(/[^0-9]/g, ''))}
                />
                <Text style={styles.inputUnit}>lpm</Text>
              </View>
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="lungs" size={14} color="#64748b" /> Frec. Respiratoria
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  value={formulario.frecuencia_respiratoria}
                  onChangeText={(val) => cambiarCampo('frecuencia_respiratoria', val.replace(/[^0-9]/g, ''))}
                />
                <Text style={styles.inputUnit}>rpm</Text>
              </View>
            </View>

            <View style={styles.gridCol}>
              <Text style={styles.fieldLabel}>
                <MaterialCommunityIcons name="thermometer" size={14} color="#64748b" /> Temperatura
              </Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="0.0"
                  placeholderTextColor="#94a3b8"
                  value={formulario.temperatura}
                  onChangeText={(val) => cambiarCampo('temperatura', val.replace(/[^0-9.]/g, ''))}
                />
                <Text style={styles.inputUnit}>°C</Text>
              </View>
            </View>
          </View>

          <View style={styles.fullCol}>
            <Text style={styles.fieldLabel}>
              <MaterialCommunityIcons name="water-percent" size={14} color="#64748b" /> Saturación de Oxígeno
            </Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.textInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#94a3b8"
                value={formulario.saturacion_oxigeno}
                onChangeText={(val) => cambiarCampo('saturacion_oxigeno', val.replace(/[^0-9]/g, ''))}
              />
              <Text style={styles.inputUnit}>% SpO2</Text>
            </View>
          </View>

          {/* ==========================================
              SECCIÓN 3: NOTAS Y OBSERVACIONES
              ========================================== */}
          <View style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
            <Feather name="file-text" size={15} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Notas y Observaciones</Text>
          </View>

          <View style={styles.fullCol}>
            <Text style={styles.fieldLabel}>Motivo de consulta médica</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Ingresar motivo de la consulta..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              value={formulario.motivo_consulta}
              onChangeText={(val) => cambiarCampo('motivo_consulta', val)}
            />
          </View>

          <View style={[styles.fullCol, { marginBottom: 15 }]}>
            <Text style={styles.fieldLabel}>Observaciones de enfermería</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Ingresar observaciones clínicas..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              value={formulario.observaciones}
              onChangeText={(val) => cambiarCampo('observaciones', val)}
            />
          </View>
        </ScrollView>

        {/* Footer con ÚNICO Botón de Acción Principal (con safe area) */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
          <TouchableOpacity
            style={[styles.saveButton, guardando && styles.saveButtonDisabled]}
            onPress={handleGuardar}
            disabled={guardando}
            activeOpacity={0.85}
          >
            {guardando ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Text style={styles.saveButtonText}>Guardar Signos y Confirmar Cita</Text>
                <Feather name="check-circle" size={18} color="#ffffff" style={{ marginLeft: 8 }} />
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    // paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitleBox: {
    flex: 1,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  headerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0047a6',
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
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
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  patientMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  metaPillBlue: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
  },
  metaPillTextBlue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doctorIconBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  doctorInfoCol: {
    flex: 1,
  },
  doctorLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  doctorName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  doctorSpecialty: {
    fontWeight: '400',
    color: '#64748b',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  gridCol: {
    flex: 1,
  },
  fullCol: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  inputUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    marginLeft: 6,
  },
  imcBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  imcValueText: {
    fontSize: 13,
    fontWeight: '800',
  },
  imcSubtext: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  textArea: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 74,
  },
  footer: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  saveButton: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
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
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
});