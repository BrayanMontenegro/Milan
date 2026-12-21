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
import { Feather, Ionicons, MaterialCommunityIcons } from '@web/icons';
import DateTimePicker from '@web/date-picker';
import { supabase } from '../../database/supabase';
import departamentosData from '../../database/Departamentos.json';

const procedenciasNicaragua = [
  ...new Set(
    (departamentosData.departamentos || []).flatMap(
      (departamento) => [
        departamento.nombre,
        ...(departamento.municipios || [])
      ]
    )
  )
].sort((a, b) => a.localeCompare(b));

const opcionesSexo = ["Masculino", "Femenino", "Otro"];
const opcionesEstadoCivil = ["Soltero/a", "Casado/a", "Unión libre", "Divorciado/a", "Viudo/a"];
const opcionesParentesco = ["Padre", "Madre", "Tutor", "Abuelo", "Abuela", "Tío/a", "Hermano/a", "Otro"];

const formatPhoneNumber = (value) => {
  if (!value) return '';
  const numericValue = value.replace(/\D/g, '');
  const limitedValue = numericValue.slice(0, 8);
  if (limitedValue.length > 4) {
    return `${limitedValue.slice(0, 4)}-${limitedValue.slice(4)}`;
  }
  return limitedValue;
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

const mapEstadoCivilToUI = (val) => {
  if (val === "SOLTERO") return "Soltero/a";
  if (val === "CASADO") return "Casado/a";
  if (val === "UNION_LIBRE") return "Unión libre";
  if (val === "DIVORCIADO") return "Divorciado/a";
  if (val === "VIUDO") return "Viudo/a";
  return val;
};

const mapEstadoCivilToDB = (val) => {
  if (val === "Soltero/a") return "SOLTERO";
  if (val === "Casado/a") return "CASADO";
  if (val === "Unión libre") return "UNION_LIBRE";
  if (val === "Divorciado/a") return "DIVORCIADO";
  if (val === "Viudo/a") return "VIUDO";
  return val;
};

const ModernInputGroup = ({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  iconType = 'feather',
  keyboardType = 'default',
  multiline = false,
  error,
  readOnly = false,
  helperText = null,
  required = false
}) => {
  const tieneValor = value && value.toString().trim().length > 0;
  const esValido = tieneValor && !error && !readOnly;

  const renderIcon = () => {
    if (!icon) return null;
    const color = error ? '#ef4444' : tieneValor ? '#0047a6' : '#94a3b8';
    if (iconType === 'material') {
      return <MaterialCommunityIcons name={icon} size={18} color={color} style={styles.inputLeftIcon} />;
    }
    if (iconType === 'ionicons') {
      return <Ionicons name={icon} size={18} color={color} style={styles.inputLeftIcon} />;
    }
    return <Feather name={icon} size={17} color={color} style={styles.inputLeftIcon} />;
  };

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {required && <Text style={styles.requiredAsterisk}>*</Text>}
      </View>

      <View
        style={[
          styles.inputWrapper,
          error && styles.inputWrapperError,
          readOnly && styles.inputWrapperReadOnly,
          multiline && styles.inputWrapperMultiline
        ]}
      >
        {renderIcon()}
        <TextInput
          style={[styles.input, multiline && styles.inputMultiline]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          selectionColor="#0047a6"
          keyboardType={keyboardType}
          multiline={multiline}
          editable={!readOnly}
        />
        {esValido && !multiline && (
          <View style={styles.successIconBadge}>
            <Feather name="check" size={13} color="#059669" />
          </View>
        )}
      </View>

      {helperText && !error ? <Text style={styles.helperTextMuted}>{helperText}</Text> : null}
      {error ? (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color="#dc2626" style={{ marginRight: 4 }} />
          <Text style={styles.helperText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

const ModernSelectGroup = ({
  label,
  value,
  placeholder,
  icon,
  iconType = 'feather',
  onPress,
  error,
  required = false
}) => {
  const tieneValor = value && value.toString().trim().length > 0;
  const esValido = tieneValor && !error;

  const renderIcon = () => {
    if (!icon) return null;
    const color = error ? '#ef4444' : tieneValor ? '#0047a6' : '#94a3b8';
    if (iconType === 'material') {
      return <MaterialCommunityIcons name={icon} size={18} color={color} style={styles.inputLeftIcon} />;
    }
    if (iconType === 'ionicons') {
      return <Ionicons name={icon} size={18} color={color} style={styles.inputLeftIcon} />;
    }
    return <Feather name={icon} size={17} color={color} style={styles.inputLeftIcon} />;
  };

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {required && <Text style={styles.requiredAsterisk}>*</Text>}
      </View>

      <TouchableOpacity
        style={[
          styles.selectInputWrapper,
          error && styles.inputWrapperError,
          esValido && styles.selectInputWrapperFilled
        ]}
        activeOpacity={0.8}
        onPress={onPress}
      >
        <View style={styles.selectLeftPart}>
          {renderIcon()}
          <Text
            style={[
              styles.selectText,
              !value && styles.selectTextPlaceholder
            ]}
            numberOfLines={1}
          >
            {value || placeholder}
          </Text>
        </View>
        <Feather name="chevron-down" size={17} color={error ? "#dc2626" : "#64748b"} />
      </TouchableOpacity>

      {error ? (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color="#dc2626" style={{ marginRight: 4 }} />
          <Text style={styles.helperText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

export default function PacienteFormModal({ visible, onClose, paciente, onSaved }) {
  const insets = useSafeAreaInsets();

  const [guardando, setGuardando] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [selectModalVisible, setSelectModalVisible] = useState(false);
  const [selectOptions, setSelectOptions] = useState([]);
  const [selectTitle, setSelectTitle] = useState("");
  const [selectField, setSelectField] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [formulario, setFormulario] = useState({
    nombres: '',
    apellidos: '',
    fecha_nacimiento: '',
    sexo: '',
    telefono: '',
    correo: '',
    direccion: '',
    procedencia: '',
    ocupacion: '',
    estado_civil: '',
    nombre_tutor: '',
    parentesco_tutor: '',
    telefono_tutor: '',
    observaciones: ''
  });

  const [errores, setErrores] = useState({});

  useEffect(() => {
    if (visible) {
      setErrores({});
      if (paciente) {
        setFormulario({
          nombres: paciente.nombres || '',
          apellidos: paciente.apellidos || '',
          fecha_nacimiento: paciente.fecha_nacimiento || '',
          sexo: paciente.sexo ? paciente.sexo.charAt(0).toUpperCase() + paciente.sexo.slice(1).toLowerCase() : '',
          telefono: formatPhoneNumber(paciente.telefono),
          correo: paciente.correo || '',
          direccion: paciente.direccion || '',
          procedencia: paciente.procedencia || '',
          ocupacion: paciente.ocupacion || '',
          estado_civil: mapEstadoCivilToUI(paciente.estado_civil) || '',
          nombre_tutor: paciente.nombre_tutor || '',
          parentesco_tutor: paciente.parentesco_tutor || '',
          telefono_tutor: formatPhoneNumber(paciente.telefono_tutor),
          observaciones: paciente.observaciones || ''
        });
      } else {
        setFormulario({
          nombres: '', apellidos: '', fecha_nacimiento: '', sexo: '',
          telefono: '', correo: '', direccion: '', procedencia: '',
          ocupacion: '', estado_civil: '', nombre_tutor: '', parentesco_tutor: '',
          telefono_tutor: '', observaciones: ''
        });
      }
    }
  }, [visible, paciente]);

  const handleChange = (field, value) => {
    setFormulario(prev => ({ ...prev, [field]: value }));
    if (errores[field]) {
      setErrores(prev => ({ ...prev, [field]: '' }));
    }
  };

  const openSelect = (title, field, options) => {
    setSelectTitle(title);
    setSelectField(field);
    setSelectOptions(options);
    setSearchQuery("");
    setSelectModalVisible(true);
  };

  const handleSelect = (value) => {
    handleChange(selectField, value);
    setSelectModalVisible(false);
  };

  const filteredOptions = selectOptions.filter(op =>
    op.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const validar = () => {
    let nuevosErrores = {};
    let esValido = true;

    if (!formulario.nombres.trim()) { nuevosErrores.nombres = "Ingrese los nombres del paciente"; esValido = false; }
    if (!formulario.apellidos.trim()) { nuevosErrores.apellidos = "Ingrese los apellidos del paciente"; esValido = false; }
    if (!formulario.fecha_nacimiento) { nuevosErrores.fecha_nacimiento = "Seleccione la fecha de nacimiento"; esValido = false; }
    if (!formulario.sexo) { nuevosErrores.sexo = "Seleccione el sexo biológico"; esValido = false; }
    if (!formulario.procedencia) { nuevosErrores.procedencia = "Seleccione la procedencia (departamento/municipio)"; esValido = false; }

    if (formulario.telefono && formulario.telefono.replace(/\D/g, '').length !== 8) {
      nuevosErrores.telefono = "El número telefónico debe tener 8 dígitos";
      esValido = false;
    }

    const edad = calcularEdad(formulario.fecha_nacimiento);
    if (edad !== null && edad < 18) {
      if (!formulario.nombre_tutor.trim()) { nuevosErrores.nombre_tutor = "Ingrese el nombre completo del tutor"; esValido = false; }
      if (!formulario.parentesco_tutor) { nuevosErrores.parentesco_tutor = "Seleccione el parentesco con el menor"; esValido = false; }
      if (!formulario.telefono_tutor.trim()) {
        nuevosErrores.telefono_tutor = "Ingrese el teléfono de contacto del tutor";
        esValido = false;
      } else if (formulario.telefono_tutor.replace(/\D/g, '').length !== 8) {
        nuevosErrores.telefono_tutor = "El teléfono debe tener 8 dígitos";
        esValido = false;
      }
    }

    setErrores(nuevosErrores);

    if (!esValido) {
      Alert.alert(
        "Campos requeridos pendientes",
        "Por favor complete o corrija los campos destacados en color rojo para continuar."
      );
    }
    return esValido;
  };

  const guardar = async () => {
    if (!validar()) return;

    const edad = calcularEdad(formulario.fecha_nacimiento);
    const esMenor = edad !== null && edad < 18;

    const datos = {
      nombres: formulario.nombres.trim(),
      apellidos: formulario.apellidos.trim(),
      fecha_nacimiento: formulario.fecha_nacimiento,
      sexo: formulario.sexo ? formulario.sexo.toUpperCase() : null,
      telefono: formulario.telefono || null,
      correo: formulario.correo.trim() || null,
      direccion: formulario.direccion.trim() || null,
      procedencia: formulario.procedencia.trim(),
      ocupacion: formulario.ocupacion.trim() || null,
      estado_civil: mapEstadoCivilToDB(formulario.estado_civil) || null,
      es_menor_edad: esMenor,
      nombre_tutor: esMenor ? formulario.nombre_tutor.trim() : null,
      parentesco_tutor: esMenor ? formulario.parentesco_tutor : null,
      telefono_tutor: esMenor && formulario.telefono_tutor ? formulario.telefono_tutor : null,
      observaciones: formulario.observaciones.trim() || null,
    };

    try {
      setGuardando(true);
      if (paciente && paciente.id_paciente) {
        const { error } = await supabase
          .from('pacientes')
          .update(datos)
          .eq('id_paciente', paciente.id_paciente);
        if (error) throw error;
        Alert.alert("Éxito", "Expediente del paciente actualizado correctamente.");
      } else {
        const anio = new Date().getFullYear();

        const { data, error: errFetch } = await supabase
          .from("pacientes")
          .select("codigo_expediente")
          .like("codigo_expediente", `PAC-${anio}-%`);

        if (errFetch) throw errFetch;

        let consecutivo = 1;
        if (data && data.length > 0) {
          const validos = data
            .map(p => p.codigo_expediente)
            .filter(code => code && code.split("-").length === 3 && code.split("-")[2].length === 3)
            .map(code => parseInt(code.split("-")[2], 10))
            .filter(num => !Number.isNaN(num));

          if (validos.length > 0) {
            consecutivo = Math.max(...validos) + 1;
          }
        }

        datos.codigo_expediente = `PAC-${anio}-${String(consecutivo).padStart(3, "0")}`;
        datos.activo = true;

        const { error } = await supabase
          .from('pacientes')
          .insert(datos);
        if (error) throw error;
        Alert.alert("Éxito", `Paciente registrado con expediente ${datos.codigo_expediente}.`);
      }

      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudo guardar la información en la base de datos.");
    } finally {
      setGuardando(false);
    }
  };

  const edad = calcularEdad(formulario.fecha_nacimiento);
  const esMenor = edad !== null && edad < 18;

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
        enabled={Platform.OS === 'ios'}
      >
        <RNStatusBar barStyle="dark-content" translucent />

        {/* Header Modal (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButtonCircle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={20} color="#334155" />
          </TouchableOpacity>

          <View style={styles.headerTitleCenter}>
            <Text style={styles.headerTitle}>
              {paciente ? "Editar Expediente" : "Nuevo Paciente"}
            </Text>
            <Text style={styles.headerSubtitle}>
              {paciente ? "Actualizar ficha clínica" : "Ficha clínica institucional"}
            </Text>
          </View>

          <View style={styles.headerRightBadge}>
            <View style={styles.headerExpedientePill}>
              <Feather name="file-text" size={12} color="#0047a6" style={{ marginRight: 4 }} />
              <Text style={styles.headerExpedientePillText} numberOfLines={1}>
                {paciente?.codigo_expediente || "Nuevo"}
              </Text>
            </View>
          </View>
        </View>

        {/* Formulario scrolleable (con safe area) */}
        <ScrollView
          contentContainerStyle={[
            styles.formContent,
            { paddingBottom: 25 + Math.max(insets.bottom, 10) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* TARJETA 1: INFORMACIÓN PERSONAL */}
          <View style={styles.formCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderIconCircleBlue}>
                <Feather name="user" size={17} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.cardHeaderTitleRow}>
                  <Text style={styles.cardTitle}>Información Personal</Text>
                  <View style={styles.requiredTag}>
                    <Text style={styles.requiredTagText}>Requerido</Text>
                  </View>
                </View>
                <Text style={styles.cardSubtitle}>Datos de identidad primaria del paciente</Text>
              </View>
            </View>

            <ModernInputGroup
              label="Nombres del paciente"
              value={formulario.nombres}
              onChangeText={t => handleChange('nombres', t)}
              placeholder="Ingresar nombres"
              icon="user"
              required
              error={errores.nombres}
            />

            <ModernInputGroup
              label="Apellidos del paciente"
              value={formulario.apellidos}
              onChangeText={t => handleChange('apellidos', t)}
              placeholder="Ingresar apellidos"
              icon="user"
              required
              error={errores.apellidos}
            />

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Fecha de Nacimiento</Text>
                <Text style={styles.requiredAsterisk}>*</Text>
                {edad !== null && (
                  <View style={[styles.ageBadge, esMenor ? styles.ageBadgeMenor : styles.ageBadgeMayor]}>
                    <Text style={[styles.ageBadgeText, esMenor ? styles.ageBadgeTextMenor : styles.ageBadgeTextMayor]}>
                      {edad} {edad === 1 ? 'año' : 'años'} • {esMenor ? 'Menor' : 'Mayor'}
                    </Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.selectInputWrapper,
                  errores.fecha_nacimiento && styles.inputWrapperError,
                  formulario.fecha_nacimiento && !errores.fecha_nacimiento && styles.selectInputWrapperFilled
                ]}
                activeOpacity={0.8}
                onPress={() => setShowDatePicker(true)}
              >
                <View style={styles.selectLeftPart}>
                  <Feather
                    name="calendar"
                    size={17}
                    color={errores.fecha_nacimiento ? "#ef4444" : formulario.fecha_nacimiento ? "#0047a6" : "#94a3b8"}
                    style={styles.inputLeftIcon}
                  />
                  <Text
                    style={[
                      styles.selectText,
                      !formulario.fecha_nacimiento && styles.selectTextPlaceholder
                    ]}
                  >
                    {formulario.fecha_nacimiento
                      ? formulario.fecha_nacimiento.split('-').reverse().join(' / ')
                      : "Seleccionar fecha de nacimiento"}
                  </Text>
                </View>
                <Feather name="chevron-down" size={17} color={errores.fecha_nacimiento ? "#dc2626" : "#64748b"} />
              </TouchableOpacity>

              {errores.fecha_nacimiento && (
                <View style={styles.errorRow}>
                  <Feather name="alert-circle" size={12} color="#dc2626" style={{ marginRight: 4 }} />
                  <Text style={styles.helperText}>{errores.fecha_nacimiento}</Text>
                </View>
              )}
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={formulario.fecha_nacimiento ? new Date(`${formulario.fecha_nacimiento}T00:00:00`) : new Date()}
                mode="date"
                display="default"
                maximumDate={new Date()}
                onValueChange={(event, selectedDate) => {
                  if (Platform.OS === 'android') {
                    setShowDatePicker(false);
                  }
                  if (selectedDate) {
                    const yyyy = selectedDate.getFullYear();
                    const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
                    const dd = String(selectedDate.getDate()).padStart(2, '0');
                    handleChange('fecha_nacimiento', `${yyyy}-${mm}-${dd}`);
                  }
                }}
                onDismiss={() => setShowDatePicker(false)}
              />
            )}

            <View style={styles.twoColumnsRow}>
              <View style={{ flex: 1, marginRight: 6 }}>
                <ModernSelectGroup
                  label="Sexo biológico"
                  value={formulario.sexo}
                  placeholder="Seleccionar"
                  icon="user"
                  required
                  onPress={() => openSelect("Sexo", "sexo", opcionesSexo)}
                  error={errores.sexo}
                />
              </View>

              <View style={{ flex: 1, marginLeft: 6 }}>
                <ModernSelectGroup
                  label="Estado civil"
                  value={formulario.estado_civil}
                  placeholder="Seleccionar"
                  icon="heart"
                  onPress={() => openSelect("Estado Civil", "estado_civil", opcionesEstadoCivil)}
                />
              </View>
            </View>
          </View>

          {/* TARJETA 2: CONTACTO Y UBICACIÓN */}
          <View style={styles.formCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderIconCircleEmerald}>
                <Feather name="map-pin" size={17} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Contacto y Procedencia</Text>
                <Text style={styles.cardSubtitle}>Canales para citas, avisos y ubicación</Text>
              </View>
            </View>

            <ModernInputGroup
              label="Teléfono principal"
              value={formulario.telefono}
              onChangeText={t => handleChange('telefono', formatPhoneNumber(t))}
              placeholder="Ingresar número de teléfono"
              icon="phone"
              keyboardType="phone-pad"
              helperText="Formato de 8 dígitos de Nicaragua"
              error={errores.telefono}
            />

            <ModernInputGroup
              label="Correo electrónico"
              value={formulario.correo}
              onChangeText={t => handleChange('correo', t)}
              placeholder="Ingresar correo electrónico"
              icon="mail"
              keyboardType="email-address"
            />

            <ModernSelectGroup
              label="Procedencia"
              value={formulario.procedencia}
              placeholder="Seleccionar procedencia"
              icon="map-pin"
              required
              onPress={() => openSelect("Procedencia", "procedencia", procedenciasNicaragua)}
              error={errores.procedencia}
            />

            <ModernInputGroup
              label="Dirección domiciliar"
              value={formulario.direccion}
              onChangeText={t => handleChange('direccion', t)}
              placeholder="Ingresar dirección domiciliar"
              icon="home"
            />

            <ModernInputGroup
              label="Ocupación o profesión"
              value={formulario.ocupacion}
              onChangeText={t => handleChange('ocupacion', t)}
              placeholder="Ingresar ocupación o profesión"
              icon="briefcase"
            />
          </View>

          {/* TARJETA 3: TUTOR (SOLO PARA MENORES) */}
          {esMenor && (
            <View style={[styles.formCard, styles.formCardMenor]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderIconCircleAmber}>
                  <MaterialCommunityIcons name="account-child-outline" size={19} color="#b45309" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.cardHeaderTitleRow}>
                    <Text style={styles.cardTitleAmber}>Tutor o Responsable Legal</Text>
                    <View style={styles.requiredTagAmber}>
                      <Text style={styles.requiredTagAmberText}>Requerido para menor</Text>
                    </View>
                  </View>
                  <Text style={styles.cardSubtitleAmber}>
                    El paciente tiene {edad} años. Registre los datos de contacto del adulto responsable.
                  </Text>
                </View>
              </View>

              <ModernInputGroup
                label="Nombre completo del tutor"
                value={formulario.nombre_tutor}
                onChangeText={t => handleChange('nombre_tutor', t)}
                placeholder="Ingresar nombre completo del tutor"
                icon="user-check"
                required
                error={errores.nombre_tutor}
              />

              <View style={styles.twoColumnsRow}>
                <View style={{ flex: 1, marginRight: 6 }}>
                  <ModernSelectGroup
                    label="Parentesco"
                    value={formulario.parentesco_tutor}
                    placeholder="Seleccionar"
                    icon="users"
                    required
                    onPress={() => openSelect("Parentesco", "parentesco_tutor", opcionesParentesco)}
                    error={errores.parentesco_tutor}
                  />
                </View>

                <View style={{ flex: 1, marginLeft: 6 }}>
                  <ModernInputGroup
                    label="Teléfono del tutor"
                    value={formulario.telefono_tutor}
                    onChangeText={t => handleChange('telefono_tutor', formatPhoneNumber(t))}
                    placeholder="Ingresar teléfono del tutor"
                    icon="phone"
                    keyboardType="phone-pad"
                    required
                    error={errores.telefono_tutor}
                  />
                </View>
              </View>
            </View>
          )}

          {/* TARJETA 4: OBSERVACIONES CLÍNICAS */}
          <View style={styles.formCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderIconCircleIndigo}>
                <Feather name="file-text" size={17} color="#4338ca" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Observaciones Iniciales</Text>
                <Text style={styles.cardSubtitle}>Alergias, antecedentes o notas clínicas clave</Text>
              </View>
            </View>

            <ModernInputGroup
              label="Notas o antecedentes médicos"
              value={formulario.observaciones}
              onChangeText={t => handleChange('observaciones', t)}
              placeholder="Ingresar notas clínicas, antecedentes o alergias..."
              icon="edit-3"
              multiline
            />
          </View>

          <View style={{ height: 16 }} />
        </ScrollView>

        {/* Barra Inferior Fija (con safe area) */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
          <TouchableOpacity
            style={[styles.saveBtn, guardando && styles.saveBtnDisabled]}
            onPress={guardar}
            disabled={guardando}
            activeOpacity={0.85}
          >
            {guardando ? (
              <View style={styles.saveBtnContent}>
                <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.saveBtnText}>Guardando expediente...</Text>
              </View>
            ) : (
              <View style={styles.saveBtnContent}>
                <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 7 }} />
                <Text style={styles.saveBtnText}>
                  {paciente ? "Actualizar Paciente" : "Registrar Paciente"}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Modal Bottom Sheet de selección (con safe area) */}
      <Modal
        visible={selectModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectModalVisible(false)}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.selectModalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS === 'ios'}
        >
          <TouchableOpacity
            style={styles.selectBackdrop}
            activeOpacity={1}
            onPress={() => setSelectModalVisible(false)}
          />

          <View style={[styles.selectModalContent, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
            <View style={styles.modalDragHandle} />

            <View style={styles.selectModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectModalTitle}>Seleccionar {selectTitle}</Text>
                <Text style={styles.selectModalSubtitle}>
                  {filteredOptions.length} {filteredOptions.length === 1 ? 'opción disponible' : 'opciones disponibles'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectModalVisible(false)}
                style={styles.modalCloseCircle}
              >
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            {selectOptions.length > 5 && (
              <View style={styles.selectSearchContainer}>
                <Feather name="search" size={16} color="#0047a6" style={styles.selectSearchIcon} />
                <TextInput
                  style={styles.selectSearchInput}
                  placeholder={`Buscar ${selectTitle.toLowerCase()}...`}
                  placeholderTextColor="#94a3b8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCorrect={false}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
                    <Feather name="x" size={14} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <ScrollView
              style={styles.selectOptionsList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredOptions.map((op) => {
                const isSelected = formulario[selectField] === op;
                return (
                  <TouchableOpacity
                    key={op}
                    style={[
                      styles.selectOptionItem,
                      isSelected && styles.selectOptionItemSelected
                    ]}
                    activeOpacity={0.7}
                    onPress={() => handleSelect(op)}
                  >
                    <Text
                      style={[
                        styles.selectOptionItemText,
                        isSelected && styles.selectOptionItemTextSelected
                      ]}
                    >
                      {op}
                    </Text>
                    {isSelected && (
                      <View style={styles.selectOptionCheckCircle}>
                        <Feather name="check" size={13} color="#ffffff" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}

              {filteredOptions.length === 0 && (
                <View style={styles.selectEmptyContainer}>
                  <Feather name="alert-circle" size={24} color="#94a3b8" style={{ marginBottom: 6 }} />
                  <Text style={styles.selectEmptyText}>No se encontraron resultados para "{searchQuery}"</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  /* 1. Header (sin paddingTop fijo; viene de insets) */
  header: {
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
  headerTitleCenter: {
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
  headerRightBadge: {
    alignItems: 'flex-end',
  },
  headerExpedientePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  headerExpedientePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0047a6',
    maxWidth: 80,
  },

  /* 2. Form Content & Cards */
  formContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  formCardMenor: {
    backgroundColor: '#fffbeb',
    borderColor: '#fef3c7',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  cardTitleAmber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#92400e',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  cardSubtitleAmber: {
    fontSize: 12,
    color: '#b45309',
    fontWeight: '500',
    marginTop: 2,
  },
  cardHeaderIconCircleBlue: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  cardHeaderIconCircleEmerald: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  cardHeaderIconCircleAmber: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  cardHeaderIconCircleIndigo: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  requiredTag: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  requiredTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0047a6',
  },
  requiredTagAmber: {
    backgroundColor: '#fde68a',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  requiredTagAmberText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400e',
  },

  /* 3. Input Groups */
  inputGroup: {
    marginBottom: 14,
  },
  twoColumnsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  requiredAsterisk: {
    fontSize: 13,
    color: '#ef4444',
    marginLeft: 3,
    fontWeight: '700',
  },
  ageBadge: {
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  ageBadgeMayor: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  ageBadgeMenor: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  ageBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ageBadgeTextMayor: {
    color: '#059669',
  },
  ageBadgeTextMenor: {
    color: '#b45309',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  inputWrapperError: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  inputWrapperReadOnly: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  inputWrapperMultiline: {
    height: 96,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  inputLeftIcon: {
    marginRight: 9,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    height: '100%',
    paddingVertical: 0,
  },
  inputMultiline: {
    height: '100%',
    textAlignVertical: 'top',
    fontSize: 13.5,
    lineHeight: 19,
  },
  successIconBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  helperTextMuted: {
    fontSize: 11.5,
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
  helperText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '500',
  },

  /* 4. Select Group */
  selectInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  selectInputWrapperFilled: {
    backgroundColor: '#ffffff',
  },
  selectLeftPart: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 4,
    overflow: 'hidden',
  },
  selectText: {
    fontSize: 13.5,
    color: '#0f172a',
    fontWeight: '500',
    flex: 1,
  },
  selectTextPlaceholder: {
    color: '#94a3b8',
    fontWeight: '400',
  },

  /* 5. Bottom Sticky Bar (sin paddingBottom fijo; viene de insets) */
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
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
  saveBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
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
  saveBtnDisabled: {
    backgroundColor: '#94a3b8',
    elevation: 0,
    shadowOpacity: 0,
  },
  saveBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* 6. Select Bottom Sheet Modal (sin paddingBottom fijo; viene de insets) */
  selectModalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  selectBackdrop: {
    flex: 1,
  },
  selectModalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '78%',
  },
  modalDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  selectModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  selectModalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  modalCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  selectSearchIcon: {
    marginRight: 8,
  },
  selectSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 0,
  },
  selectOptionsList: {
    maxHeight: 340,
  },
  selectOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  selectOptionItemSelected: {
    backgroundColor: '#eff6ff',
  },
  selectOptionItemText: {
    fontSize: 14.5,
    color: '#334155',
    fontWeight: '500',
  },
  selectOptionItemTextSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  selectOptionCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 35,
  },
  selectEmptyText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
});