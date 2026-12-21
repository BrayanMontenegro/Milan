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
import { Feather, FontAwesome5, MaterialCommunityIcons } from '@web/icons';
import { supabase } from '../../database/supabase';

const formatPhoneNumber = (value) => {
  if (!value) return '';
  const numericValue = value.replace(/\D/g, '');
  const limitedValue = numericValue.slice(0, 8);
  if (limitedValue.length > 4) {
    return `${limitedValue.slice(0, 4)}-${limitedValue.slice(4)}`;
  }
  return limitedValue;
};

const FormInputField = ({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  keyboardType = 'default',
  multiline = false,
  error,
  secureTextEntry = false,
  isPassword = false,
  showPassword = false,
  onTogglePassword = null,
  readOnly = false,
  helperText = null,
  required = false,
  maxLength = undefined
}) => {
  const tieneValor = value && value.toString().trim().length > 0;
  const esValido = tieneValor && !error && !readOnly;

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {required && <Text style={styles.requiredAsterisk}>*</Text>}
      </View>

      <View style={[
        styles.inputContainer,
        error && styles.inputContainerError,
        esValido && styles.inputContainerSuccess,
        readOnly && styles.inputContainerReadOnly
      ]}>
        {icon && (
          <View style={styles.inputLeadingIcon}>
            {icon}
          </View>
        )}

        <TextInput
          style={[
            styles.textInput,
            multiline && styles.textInputMultiline,
            readOnly && styles.textInputReadOnly
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          keyboardType={keyboardType}
          multiline={multiline}
          secureTextEntry={isPassword ? !showPassword : secureTextEntry}
          editable={!readOnly}
          maxLength={maxLength}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        />

        {isPassword && (
          <TouchableOpacity
            style={styles.inputTrailingIcon}
            onPress={onTogglePassword}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather
              name={showPassword ? 'eye-off' : 'eye'}
              size={18}
              color="#64748b"
            />
          </TouchableOpacity>
        )}

        {esValido && !isPassword && !multiline && (
          <View style={styles.inputTrailingIcon}>
            <Feather name="check-circle" size={17} color="#059669" />
          </View>
        )}
      </View>

      {helperText && !error ? <Text style={styles.helperTextMuted}>{helperText}</Text> : null}
      {error ? (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color="#dc2626" style={{ marginRight: 4 }} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

const FormSelectField = ({
  label,
  value,
  placeholder,
  icon,
  onPress,
  error,
  required = false
}) => {
  const tieneValor = value && value.toString().trim().length > 0;
  const esValido = tieneValor && !error;

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {required && <Text style={styles.requiredAsterisk}>*</Text>}
      </View>

      <TouchableOpacity
        style={[
          styles.selectContainer,
          error && styles.inputContainerError,
          esValido && styles.inputContainerSuccess
        ]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.selectLeft}>
          {icon && (
            <View style={styles.inputLeadingIcon}>
              {icon}
            </View>
          )}
          <Text style={[styles.selectText, !value && styles.selectTextPlaceholder]} numberOfLines={1}>
            {value || placeholder}
          </Text>
        </View>

        <View style={styles.selectRight}>
          {esValido && (
            <Feather name="check" size={16} color="#0047a6" style={{ marginRight: 6 }} />
          )}
          <Feather name="chevron-down" size={18} color={error ? "#dc2626" : "#64748b"} />
        </View>
      </TouchableOpacity>

      {error ? (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color="#dc2626" style={{ marginRight: 4 }} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

export default function EspecialistaFormModal({ visible, onClose, especialista, onSaved }) {
  const insets = useSafeAreaInsets();

  const [guardando, setGuardando] = useState(false);

  const [selectModalVisible, setSelectModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [especialidadesDB, setEspecialidadesDB] = useState([]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [rolEspecialista, setRolEspecialista] = useState(null);

  const [formulario, setFormulario] = useState({
    nombres: '',
    apellidos: '',
    id_especialidad: '',
    telefono: '',
    correo: '',
    password: '',
    codigo_profesional: '',
    confirmar_password: ''
  });

  const [errores, setErrores] = useState({});

  useEffect(() => {
    const cargarEspecialidades = async () => {
      const { data } = await supabase
        .from('especialidades')
        .select('id_especialidad, nombre, descripcion')
        .eq('activo', true)
        .order('nombre');
      if (data) setEspecialidadesDB(data);
    };

    const cargarRol = async () => {
      const { data } = await supabase
        .from('roles')
        .select('id_rol')
        .eq('nombre', 'ESPECIALISTA')
        .single();
      if (data) setRolEspecialista(data);
    };

    cargarEspecialidades();
    cargarRol();
  }, []);

  useEffect(() => {
    if (visible) {
      setErrores({});
      setShowPassword(false);
      setShowConfirmPassword(false);

      if (especialista) {
        setFormulario({
          nombres: especialista.nombres || '',
          apellidos: especialista.apellidos || '',
          id_especialidad: especialista.id_especialidad || (especialista.especialidades ? especialista.especialidades.id_especialidad : ''),
          telefono: formatPhoneNumber(especialista.telefono),
          correo: especialista.correo || '',
          codigo_profesional: especialista.codigo_profesional || '',
          password: '',
          confirmar_password: ''
        });
      } else {
        setFormulario({
          nombres: '',
          apellidos: '',
          id_especialidad: '',
          telefono: '',
          correo: '',
          codigo_profesional: '',
          password: '',
          confirmar_password: ''
        });
      }
    }
  }, [visible, especialista]);

  const handleChange = (field, value) => {
    setFormulario(prev => ({ ...prev, [field]: value }));
    if (errores[field]) {
      setErrores(prev => ({ ...prev, [field]: '' }));
    }
  };

  const getNombreEspecialidad = (id) => {
    const esp = especialidadesDB.find(e => e.id_especialidad === id);
    return esp ? esp.nombre : '';
  };

  const openSelect = () => {
    setSearchQuery('');
    setSelectModalVisible(true);
  };

  const filteredEspecialidades = especialidadesDB.filter(op =>
    op.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (op.descripcion && op.descripcion.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const validar = () => {
    let nuevosErrores = {};
    let esValido = true;

    if (!formulario.nombres.trim()) {
      nuevosErrores.nombres = "Ingrese los nombres del especialista";
      esValido = false;
    }

    if (!formulario.apellidos.trim()) {
      nuevosErrores.apellidos = "Ingrese los apellidos del especialista";
      esValido = false;
    }

    if (!formulario.id_especialidad) {
      nuevosErrores.id_especialidad = "Seleccione una especialidad médica";
      esValido = false;
    }

    const telefonoLimpio = formulario.telefono.replace(/\D/g, '');
    if (!telefonoLimpio || telefonoLimpio.length !== 8) {
      nuevosErrores.telefono = "Ingrese un número de teléfono válido (8 dígitos)";
      esValido = false;
    }

    if (!formulario.correo.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulario.correo)) {
      nuevosErrores.correo = "Ingrese un correo electrónico válido";
      esValido = false;
    }

    if (!especialista) {
      if (!formulario.password || formulario.password.length < 6) {
        nuevosErrores.password = "La contraseña debe tener al menos 6 caracteres";
        esValido = false;
      }
      if (formulario.password !== formulario.confirmar_password) {
        nuevosErrores.confirmar_password = "Las contraseñas no coinciden";
        esValido = false;
      }
    }

    setErrores(nuevosErrores);

    if (!esValido) {
      Alert.alert("Campos requeridos", "Por favor completa correctamente los campos resaltados en rojo.");
    }

    return esValido;
  };

  const guardar = async () => {
    if (!validar()) return;

    try {
      setGuardando(true);
      if (especialista && especialista.id_especialista) {
        const datos = {
          nombres: formulario.nombres.trim(),
          apellidos: formulario.apellidos.trim(),
          id_especialidad: formulario.id_especialidad,
          telefono: formulario.telefono,
          correo: formulario.correo.trim(),
          codigo_profesional: formulario.codigo_profesional.trim() || null,
          updated_at: new Date().toISOString()
        };

        const { error } = await supabase
          .from('especialistas')
          .update(datos)
          .eq('id_especialista', especialista.id_especialista);

        if (error) {
          if (error.code === '23505') throw new Error("El correo o código profesional ya se encuentra registrado en el sistema.");
          throw error;
        }

        Alert.alert("Éxito", "Los datos del especialista se actualizaron correctamente.");
      } else {
        if (!rolEspecialista) throw new Error("No se pudo obtener el rol de especialista en el sistema.");

        const { data, error } = await supabase.functions.invoke("crear-usuario", {
          body: {
            nombres: formulario.nombres.trim(),
            apellidos: formulario.apellidos.trim(),
            email: formulario.correo.trim(),
            telefono: formulario.telefono.trim(),
            password: formulario.password,
            id_rol: rolEspecialista.id_rol,
            id_especialidad: formulario.id_especialidad,
            codigo_profesional: formulario.codigo_profesional.trim() || null,
          }
        });

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        const codigo = data?.especialista?.codigo_profesional;
        Alert.alert(
          "Especialista Registrado",
          `El médico ha sido dado de alta exitosamente en la plataforma.${codigo ? `\nCódigo asignado: ${codigo}` : ''}`
        );
      }

      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error('Error al guardar especialista:', error);
      Alert.alert("Error", error.message || "No se pudo registrar la información del especialista.");
    } finally {
      setGuardando(false);
    }
  };

  const esEdicion = Boolean(especialista && especialista.id_especialista);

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
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <RNStatusBar barStyle="light-content" translucent />

        {/* Cabecera Azul Clínica Unificada (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={20} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerSubtitle}>Directorio Médico</Text>
            <Text style={styles.headerTitle}>
              {esEdicion ? "Editar Especialista" : "Nuevo Especialista"}
            </Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.formScrollContent,
            { paddingBottom: 24 + Math.max(insets.bottom, 10) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* CARD 1: DATOS PROFESIONALES */}
          <View style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconCircle}>
                <FontAwesome5 name="user-md" size={14} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Datos Profesionales</Text>
                <Text style={styles.cardSubtitle}>Identificación y especialidad clínica</Text>
              </View>
            </View>

            <FormInputField
              label="Nombres del Doctor"
              value={formulario.nombres}
              onChangeText={t => handleChange('nombres', t)}
              placeholder="Ingresar nombres"
              icon={<Feather name="user" size={16} color="#0047a6" />}
              error={errores.nombres}
              required={true}
            />

            <FormInputField
              label="Apellidos del Doctor"
              value={formulario.apellidos}
              onChangeText={t => handleChange('apellidos', t)}
              placeholder="Ingresar apellidos"
              icon={<Feather name="user" size={16} color="#0047a6" />}
              error={errores.apellidos}
              required={true}
            />

            <FormSelectField
              label="Especialidad Médica"
              value={getNombreEspecialidad(formulario.id_especialidad)}
              placeholder="Seleccionar especialidad"
              icon={<FontAwesome5 name="stethoscope" size={13} color="#0047a6" />}
              onPress={openSelect}
              error={errores.id_especialidad}
              required={true}
            />

            <FormInputField
              label="Código Profesional"
              value={formulario.codigo_profesional}
              onChangeText={t => handleChange('codigo_profesional', t)}
              placeholder="Ingresar código profesional"
              icon={<Feather name="award" size={16} color="#0047a6" />}
              maxLength={30}
              helperText="Código o carnet de acreditación médica (opcional)."
            />
          </View>

          {/* CARD 2: CANALES DE CONTACTO */}
          <View style={styles.cardSection}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconCircle}>
                <Feather name="phone-call" size={14} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Canales de Contacto</Text>
                <Text style={styles.cardSubtitle}>Teléfono y correo para avisos y agenda</Text>
              </View>
            </View>

            <FormInputField
              label="Teléfono Móvil"
              value={formulario.telefono}
              onChangeText={t => handleChange('telefono', formatPhoneNumber(t))}
              placeholder="Ingresar número de teléfono"
              icon={<Feather name="phone" size={16} color="#0047a6" />}
              keyboardType="phone-pad"
              error={errores.telefono}
              required={true}
            />

            <FormInputField
              label="Correo Electrónico"
              value={formulario.correo}
              onChangeText={t => handleChange('correo', t)}
              placeholder="Ingresar correo electrónico"
              icon={<Feather name="mail" size={16} color="#0047a6" />}
              keyboardType="email-address"
              error={errores.correo}
              required={true}
              helperText={!esEdicion ? "Este correo será su usuario de acceso al sistema." : null}
            />
          </View>

          {/* CARD 3: ACCESO AL SISTEMA (SOLO ALTA) */}
          {!esEdicion && (
            <View style={styles.cardSection}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconCircle}>
                  <Feather name="shield" size={14} color="#0047a6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Credenciales de Acceso</Text>
                  <Text style={styles.cardSubtitle}>Cuenta para el ingreso a la aplicación</Text>
                </View>
              </View>

              <View style={styles.infoCallout}>
                <Feather name="info" size={15} color="#0047a6" style={{ marginRight: 8, marginTop: 1 }} />
                <Text style={styles.infoCalloutText}>
                  Se creará un usuario con rol <Text style={{ fontWeight: '700' }}>Especialista</Text>. El doctor podrá consultar sus citas y expedientes asignados.
                </Text>
              </View>

              <FormInputField
                label="Contraseña de Acceso"
                value={formulario.password}
                onChangeText={t => handleChange('password', t)}
                placeholder="Ingresar contraseña (mínimo 6 caracteres)"
                icon={<Feather name="lock" size={16} color="#0047a6" />}
                isPassword={true}
                showPassword={showPassword}
                onTogglePassword={() => setShowPassword(!showPassword)}
                error={errores.password}
                required={true}
              />

              <FormInputField
                label="Confirmar Contraseña"
                value={formulario.confirmar_password}
                onChangeText={t => handleChange('confirmar_password', t)}
                placeholder="Confirmar contraseña"
                icon={<Feather name="lock" size={16} color="#0047a6" />}
                isPassword={true}
                showPassword={showConfirmPassword}
                onTogglePassword={() => setShowConfirmPassword(!showConfirmPassword)}
                error={errores.confirmar_password}
                required={true}
              />
            </View>
          )}

          <View style={{ height: 24 }} />
        </ScrollView>

        {/* Barra Inferior Fija de Acción (con safe area) */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
          <TouchableOpacity
            style={[styles.saveButton, guardando && styles.saveButtonDisabled]}
            onPress={guardar}
            activeOpacity={0.85}
            disabled={guardando}
          >
            {guardando ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.saveButtonText}>
                  {esEdicion ? "Guardar Cambios" : "Registrar Especialista"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

      </KeyboardAvoidingView>

      {/* Modal Selector de Especialidad (Bottom Sheet) (con safe area) */}
      <Modal
        visible={selectModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectModalVisible(false)}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <TouchableOpacity
          style={styles.selectBackdrop}
          activeOpacity={1}
          onPress={() => setSelectModalVisible(false)}
        >
          <View
            style={[
              styles.selectSheet,
              { paddingBottom: Math.max(insets.bottom, 12) + 12 },
            ]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.selectSheetHeader}>
              <View>
                <Text style={styles.selectSheetTitle}>Especialidad Médica</Text>
                <Text style={styles.selectSheetSubtitle}>Selecciona el área para el doctor</Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectModalVisible(false)}
                style={styles.selectCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {especialidadesDB.length > 5 && (
              <View style={styles.selectSearchContainer}>
                <Feather name="search" size={15} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.selectSearchInput}
                  placeholder="Buscar especialidad..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholderTextColor="#94a3b8"
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Feather name="x" size={14} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <ScrollView style={styles.selectListScroll} showsVerticalScrollIndicator={false}>
              {filteredEspecialidades.map(op => {
                const isSelected = formulario.id_especialidad === op.id_especialidad;
                return (
                  <TouchableOpacity
                    key={op.id_especialidad}
                    style={[
                      styles.selectOptionItem,
                      isSelected && styles.selectOptionItemActive
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      handleChange('id_especialidad', op.id_especialidad);
                      setSelectModalVisible(false);
                    }}
                  >
                    <View style={styles.selectOptionLeft}>
                      <View style={[styles.selectOptionIconCircle, isSelected && styles.selectOptionIconCircleActive]}>
                        <FontAwesome5
                          name="stethoscope"
                          size={12}
                          color={isSelected ? "#0047a6" : "#64748b"}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.selectOptionTitle, isSelected && styles.selectOptionTitleActive]}>
                          {op.nombre}
                        </Text>
                        {op.descripcion ? (
                          <Text style={styles.selectOptionDesc} numberOfLines={2}>
                            {op.descripcion}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    {isSelected && (
                      <Feather name="check" size={18} color="#0047a6" />
                    )}
                  </TouchableOpacity>
                );
              })}

              {filteredEspecialidades.length === 0 && (
                <View style={styles.selectEmptyBox}>
                  <Text style={styles.selectEmptyText}>No se encontraron especialidades.</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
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
  formScrollContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },

  // Tarjetas de Sección
  cardSection: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },

  // Campos de Entrada
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  requiredAsterisk: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
    marginLeft: 3,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  inputContainerSuccess: {
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
  },
  inputContainerError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  inputContainerReadOnly: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  inputTrailingIcon: {
    paddingLeft: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
  },
  textInputMultiline: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  textInputReadOnly: {
    color: '#64748b',
  },
  helperTextMuted: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
    marginLeft: 2,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginLeft: 2,
  },
  errorText: {
    fontSize: 11,
    color: '#dc2626',
    fontWeight: '500',
  },

  // Select Input
  selectContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  selectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  selectText: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  selectTextPlaceholder: {
    color: '#94a3b8',
    fontWeight: '400',
  },
  selectRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Callout informativo
  infoCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    marginBottom: 14,
  },
  infoCalloutText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 17,
  },

  // Barra Inferior Fija (sin paddingBottom fijo; viene de insets)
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
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0047a6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  saveButtonDisabled: {
    backgroundColor: '#94a3b8',
    elevation: 0,
    shadowOpacity: 0,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Modal Selector de Especialidad (sin paddingBottom fijo; viene de insets)
  selectBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  selectSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '75%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#cbd5e1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  selectSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  selectSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  selectSheetSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  selectCloseBtn: {
    padding: 4,
  },
  selectSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  selectSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  selectListScroll: {
    maxHeight: 320,
  },
  selectOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  selectOptionItemActive: {
    backgroundColor: '#eff6ff',
  },
  selectOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  selectOptionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  selectOptionIconCircleActive: {
    backgroundColor: '#dbeafe',
  },
  selectOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  selectOptionTitleActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  selectOptionDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  selectEmptyBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  selectEmptyText: {
    fontSize: 13,
    color: '#94a3b8',
  },
});