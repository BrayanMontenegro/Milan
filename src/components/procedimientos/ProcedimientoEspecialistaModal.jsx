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
  Platform,
  KeyboardAvoidingView,
  Switch,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';

export default function ProcedimientoEspecialistaModal({
  visible,
  procedimiento,
  especialistaActual,
  todosEspecialistas = [],
  esAdmin = false,
  onClose,
  onSaved
}) {
  const insets = useSafeAreaInsets();

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [activo, setActivo] = useState(true);
  const [idEspecialista, setIdEspecialista] = useState(null);

  const [guardando, setGuardando] = useState(false);
  const [errorNombre, setErrorNombre] = useState('');
  const [errorPrecio, setErrorPrecio] = useState('');

  const [mostrarSelectorEsp, setMostrarSelectorEsp] = useState(false);

  useEffect(() => {
    if (visible) {
      setErrorNombre('');
      setErrorPrecio('');

      if (procedimiento) {
        setNombre(procedimiento.nombre || '');
        setDescripcion(procedimiento.descripcion || '');
        setPrecio(procedimiento.precio != null ? String(procedimiento.precio) : '');
        setActivo(procedimiento.activo !== false);
        setIdEspecialista(procedimiento.id_especialista || especialistaActual?.id_especialista || null);
      } else {
        setNombre('');
        setDescripcion('');
        setPrecio('');
        setActivo(true);
        setIdEspecialista(especialistaActual?.id_especialista || null);
      }
    }
  }, [visible, procedimiento, especialistaActual]);

  const especialistaSeleccionadoObj = todosEspecialistas.find(
    e => e.id_especialista === idEspecialista
  ) || especialistaActual;

  const validarFormulario = () => {
    let valido = true;
    setErrorNombre('');
    setErrorPrecio('');

    if (!nombre.trim()) {
      setErrorNombre('El nombre del procedimiento es obligatorio.');
      valido = false;
    }

    const numPrecio = parseFloat(precio);
    if (!precio.trim() || isNaN(numPrecio) || numPrecio < 0) {
      setErrorPrecio('Ingresa un precio válido (mayor o igual a 0).');
      valido = false;
    }

    if (!idEspecialista) {
      Alert.alert('Atención', 'No se ha determinado el especialista asignado a este procedimiento.');
      valido = false;
    }

    return valido;
  };

  const handleGuardar = async () => {
    if (!validarFormulario()) return;

    try {
      setGuardando(true);

      const numPrecio = parseFloat(precio);
      const payload = {
        id_especialista: idEspecialista,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        precio: numPrecio,
        activo: Boolean(activo),
        updated_at: new Date().toISOString(),
      };

      if (procedimiento?.id_procedimiento_especialista) {
        const { error } = await supabase
          .from('procedimientos_especialistas')
          .update(payload)
          .eq('id_procedimiento_especialista', procedimiento.id_procedimiento_especialista);

        if (error) throw error;

        Alert.alert('Éxito', 'Procedimiento actualizado correctamente.');
      } else {
        const { error } = await supabase
          .from('procedimientos_especialistas')
          .insert({
            ...payload,
            created_at: new Date().toISOString(),
          });

        if (error) throw error;

        Alert.alert('Éxito', 'Nuevo procedimiento registrado en tu catálogo.');
      }

      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error('Error guardando procedimiento_especialista:', error);
      Alert.alert('Error', error?.message || 'No se pudo guardar el procedimiento.');
    } finally {
      setGuardando(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.modalContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <RNStatusBar barStyle="light-content" translucent />

        {/* Cabecera Azul Clínica (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            disabled={guardando}
          >
            <Feather name="x" size={24} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerTitleBox}>
            <Text style={styles.headerSubtitle}>CATÁLOGO DE PROCEDIMIENTOS</Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {procedimiento ? 'Editar Procedimiento' : 'Nuevo Procedimiento'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.btnHeaderGuardar, guardando && styles.btnDisabled]}
            onPress={handleGuardar}
            disabled={guardando}
            activeOpacity={0.8}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Feather name="check" size={16} color="#ffffff" style={{ marginRight: 4 }} />
                <Text style={styles.btnHeaderGuardarText}>Guardar</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: 40 + Math.max(insets.bottom, 10) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta de Especialista Asignado */}
          <View style={styles.cardInfo}>
            <View style={styles.especialistaHeaderRow}>
              <View style={styles.iconCircle}>
                <FontAwesome5 name="user-md" size={18} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.especialistaLabel}>Especialista Responsable</Text>
                <Text style={styles.especialistaNombre} numberOfLines={1}>
                  Dr/a. {especialistaSeleccionadoObj ? `${especialistaSeleccionadoObj.nombres || ''} ${especialistaSeleccionadoObj.apellidos || ''}`.trim() : 'Sin Asignar'}
                </Text>
                {especialistaSeleccionadoObj?.especialidades?.nombre ? (
                  <Text style={styles.especialidadText}>
                    {especialistaSeleccionadoObj.especialidades.nombre}
                  </Text>
                ) : null}
              </View>

              {esAdmin && todosEspecialistas.length > 1 && (
                <TouchableOpacity
                  style={styles.btnCambiarDoctor}
                  onPress={() => setMostrarSelectorEsp(!mostrarSelectorEsp)}
                >
                  <Feather name={mostrarSelectorEsp ? 'chevron-up' : 'chevron-down'} size={16} color="#0047a6" />
                </TouchableOpacity>
              )}
            </View>

            {esAdmin && mostrarSelectorEsp && (
              <View style={styles.dropdownDoctores}>
                <Text style={styles.dropdownTitle}>Seleccionar Doctor:</Text>
                {todosEspecialistas.map((esp) => (
                  <TouchableOpacity
                    key={esp.id_especialista}
                    style={[
                      styles.dropdownItemDoctor,
                      idEspecialista === esp.id_especialista && styles.dropdownItemDoctorActive
                    ]}
                    onPress={() => {
                      setIdEspecialista(esp.id_especialista);
                      setMostrarSelectorEsp(false);
                    }}
                  >
                    <FontAwesome5
                      name="user-md"
                      size={13}
                      color={idEspecialista === esp.id_especialista ? '#0047a6' : '#64748b'}
                      style={{ marginRight: 8 }}
                    />
                    <Text
                      style={[
                        styles.dropdownItemText,
                        idEspecialista === esp.id_especialista && styles.dropdownItemTextActive
                      ]}
                      numberOfLines={1}
                    >
                      {esp.nombres} {esp.apellidos} ({esp.especialidades?.nombre || 'General'})
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Formulario Principal */}
          <View style={styles.formCard}>
            <View style={styles.sectionTitleRow}>
              <MaterialCommunityIcons name="needle" size={20} color="#0047a6" style={{ marginRight: 8 }} />
              <Text style={styles.sectionTitle}>Datos del Procedimiento</Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Nombre del Procedimiento *</Text>
              <TextInput
                style={[styles.input, !!errorNombre && styles.inputError]}
                placeholder="Ej. Limpieza dental, Sutura menor, Ecografía..."
                placeholderTextColor="#94a3b8"
                value={nombre}
                onChangeText={(text) => {
                  setNombre(text);
                  if (errorNombre) setErrorNombre('');
                }}
              />
              {!!errorNombre && <Text style={styles.errorText}>{errorNombre}</Text>}
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Precio del Procedimiento (C$) *</Text>
              <View style={[styles.inputPriceWrapper, !!errorPrecio && styles.inputError]}>
                <View style={styles.currencyPrefix}>
                  <Text style={styles.currencyPrefixText}>C$</Text>
                </View>
                <TextInput
                  style={styles.inputPrice}
                  placeholder="0.00"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                  value={precio}
                  onChangeText={(text) => {
                    const cleaned = text.replace(/[^0-9.]/g, '');
                    setPrecio(cleaned);
                    if (errorPrecio) setErrorPrecio('');
                  }}
                />
              </View>
              {!!errorPrecio && <Text style={styles.errorText}>{errorPrecio}</Text>}
              <Text style={styles.helperText}>
                Este precio unitario se sugerirá automáticamente al atender consultas y al cobrar en caja.
              </Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.fieldLabel}>Descripción / Indicaciones Generales (Opcional)</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Detalla en qué consiste el procedimiento, materiales requeridos o indicaciones especiales..."
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                value={descripcion}
                onChangeText={setDescripcion}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={styles.switchTitle}>Procedimiento Activo</Text>
                <Text style={styles.switchSubtitle}>
                  {activo
                    ? 'Disponible en consultas médicas y catálogo clínico.'
                    : 'Pausado (no aparecerá en las opciones de nuevas consultas).'}
                </Text>
              </View>
              <Switch
                value={activo}
                onValueChange={setActivo}
                trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                thumbColor={activo ? '#0047a6' : '#f8fafc'}
              />
            </View>
          </View>

          {/* Información Explicativa */}
          <View style={styles.infoBox}>
            <Feather name="info" size={16} color="#0047a6" style={{ marginRight: 8, marginTop: 2 }} />
            <Text style={styles.infoBoxText}>
              Una vez creado este procedimiento, podrás seleccionarlo al atender tus consultas médicas. Luego, en Recepción/Caja se emitirá el cobro correspondiente con este precio.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    // paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitleBox: {
    flex: 1,
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#93c5fd',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: -0.2,
  },
  btnHeaderGuardar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#059669',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  btnHeaderGuardarText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  cardInfo: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 3 },
      android: { elevation: 2 },
    }),
  },
  especialistaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  especialistaLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  especialistaNombre: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 1,
  },
  especialidadText: {
    fontSize: 12,
    color: '#0047a6',
    fontWeight: '500',
    marginTop: 1,
  },
  btnCambiarDoctor: {
    padding: 8,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
  },
  dropdownDoctores: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  dropdownTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  dropdownItemDoctor: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#f8fafc',
  },
  dropdownItemDoctorActive: {
    backgroundColor: '#dbeafe',
  },
  dropdownItemText: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
  },
  dropdownItemTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 3 },
      android: { elevation: 2 },
    }),
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  formGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0f172a',
  },
  inputPriceWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  currencyPrefix: {
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#cbd5e1',
  },
  currencyPrefixText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  inputPrice: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  textArea: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0f172a',
    textAlignVertical: 'top',
    minHeight: 75,
  },
  inputError: {
    borderColor: '#ef4444',
    backgroundColor: '#fff5f5',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 15,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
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
    lineHeight: 14,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  infoBoxText: {
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 18,
    flex: 1,
  },
});