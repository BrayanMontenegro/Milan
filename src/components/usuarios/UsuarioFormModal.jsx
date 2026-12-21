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

export default function UsuarioFormModal({ visible, onClose, usuario, onSaved }) {
  const insets = useSafeAreaInsets();

  const [guardando, setGuardando] = useState(false);
  const [roles, setRoles] = useState([]);
  const [cargandoRoles, setCargandoRoles] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const [formulario, setFormulario] = useState({
    nombres: '',
    apellidos: '',
    email: '',
    password: '',
    id_rol: ''
  });

  const [errores, setErrores] = useState({});

  useEffect(() => {
    if (visible) {
      setErrores({});
      cargarRoles();
      if (usuario) {
        setFormulario({
          nombres: usuario.nombres || '',
          apellidos: usuario.apellidos || '',
          email: '',
          password: '',
          id_rol: usuario.id_rol || ''
        });
      } else {
        setFormulario({
          nombres: '',
          apellidos: '',
          email: '',
          password: '',
          id_rol: ''
        });
      }
    }
  }, [visible, usuario]);

  const cargarRoles = async () => {
    try {
      setCargandoRoles(true);
      const { data, error } = await supabase
        .from("roles")
        .select("id_rol, nombre, descripcion")
        .eq("activo", true)
        .neq("nombre", "ADMINISTRADOR")
        .order("nombre");

      if (!error && data) {
        setRoles(data);
      }
    } catch (err) {
      console.error('Error al cargar roles:', err);
    } finally {
      setCargandoRoles(false);
    }
  };

  const handleChange = (field, value) => {
    setFormulario(prev => ({ ...prev, [field]: value }));
    if (errores[field]) {
      setErrores(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validar = () => {
    let nuevosErrores = {};
    let esValido = true;

    if (!formulario.nombres.trim()) {
      nuevosErrores.nombres = "Ingresa los nombres del usuario";
      esValido = false;
    }
    if (!formulario.apellidos.trim()) {
      nuevosErrores.apellidos = "Ingresa los apellidos del usuario";
      esValido = false;
    }
    if (!formulario.id_rol) {
      nuevosErrores.id_rol = "Selecciona un rol para el usuario";
      esValido = false;
    }

    if (!usuario) {
      if (!formulario.email.trim()) {
        nuevosErrores.email = "El correo electrónico es obligatorio";
        esValido = false;
      } else {
        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailValido.test(formulario.email.trim())) {
          nuevosErrores.email = "Ingresa un correo electrónico válido";
          esValido = false;
        }
      }

      if (formulario.password.length < 6) {
        nuevosErrores.password = "La contraseña debe tener al menos 6 caracteres";
        esValido = false;
      }
    }

    setErrores(nuevosErrores);

    if (!esValido) {
      Alert.alert("Campos requeridos", "Por favor completa los campos marcados para continuar.");
    }
    return esValido;
  };

  const guardar = async () => {
    if (!validar()) return;

    try {
      setGuardando(true);

      if (usuario && usuario.id_usuario) {
        const { error } = await supabase
          .from("usuarios")
          .update({
            nombres: formulario.nombres.trim(),
            apellidos: formulario.apellidos.trim(),
            id_rol: formulario.id_rol,
            updated_at: new Date().toISOString()
          })
          .eq("id_usuario", usuario.id_usuario);

        if (error) throw error;
        Alert.alert("Éxito", "Usuario actualizado correctamente.");
        if (onSaved) onSaved();
        onClose();
      } else {
        const { data, error: functionError } = await supabase.functions.invoke("crear-usuario", {
          body: {
            nombres: formulario.nombres.trim(),
            apellidos: formulario.apellidos.trim(),
            email: formulario.email.trim(),
            password: formulario.password,
            id_rol: formulario.id_rol
          }
        });

        if (functionError) {
          let mensajeError = "No se pudo crear el usuario.";
          try {
            if (functionError.context) {
              const res = await functionError.context.json();
              if (res?.error) mensajeError = res.error;
            }
          } catch (e) { }
          throw new Error(mensajeError);
        }

        Alert.alert("Éxito", data?.mensaje || "Usuario creado correctamente.");
        if (onSaved) onSaved();
        onClose();
      }
    } catch (error) {
      console.error('Error al guardar usuario:', error);
      Alert.alert("Error", error.message || "Ocurrió un error al guardar el usuario.");
    } finally {
      setGuardando(false);
    }
  };

  const getRoleIcon = (roleName) => {
    const r = (roleName || '').toUpperCase();
    if (r.includes('ESPECIALISTA') || r.includes('MÉDICO')) return 'stethoscope';
    if (r.includes('ENFERMER')) return 'heart-pulse';
    if (r.includes('RECEPCION')) return 'clipboard-account-outline';
    return 'account';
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
                <MaterialCommunityIcons name="shield-account-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
                <Text style={styles.headerBadgeText}>ADMINISTRACIÓN CLÍNICA</Text>
              </View>
              <Text style={styles.headerTitle}>
                {usuario ? 'Editar Usuario' : 'Nuevo Usuario'}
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
            {/* SECCIÓN 1: DATOS PERSONALES */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconCircle}>
                  <Feather name="user" size={15} color="#0047a6" />
                </View>
                <View>
                  <Text style={styles.sectionTitle}>Datos Personales</Text>
                  <Text style={styles.sectionSubtitle}>Información básica de la persona</Text>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nombres *</Text>
                <TextInput
                  style={[styles.textInput, errores.nombres && styles.inputError]}
                  value={formulario.nombres}
                  onChangeText={(t) => handleChange('nombres', t)}
                  placeholder="Ingresar nombres..."
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="words"
                />
                {errores.nombres ? (
                  <Text style={styles.errorText}>{errores.nombres}</Text>
                ) : null}
              </View>

              <View style={[styles.inputGroup, { marginTop: 12 }]}>
                <Text style={styles.inputLabel}>Apellidos *</Text>
                <TextInput
                  style={[styles.textInput, errores.apellidos && styles.inputError]}
                  value={formulario.apellidos}
                  onChangeText={(t) => handleChange('apellidos', t)}
                  placeholder="Ingresar apellidos..."
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="words"
                />
                {errores.apellidos ? (
                  <Text style={styles.errorText}>{errores.apellidos}</Text>
                ) : null}
              </View>
            </View>

            {/* SECCIÓN 2: ROL DEL SISTEMA */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconCircle}>
                  <MaterialCommunityIcons name="badge-account-outline" size={16} color="#0047a6" />
                </View>
                <View>
                  <Text style={styles.sectionTitle}>Rol en el Sistema *</Text>
                  <Text style={styles.sectionSubtitle}>Define los permisos y accesos en la clínica</Text>
                </View>
              </View>

              {cargandoRoles ? (
                <View style={styles.loadingRolesBox}>
                  <ActivityIndicator size="small" color="#0047a6" />
                  <Text style={styles.loadingRolesText}>Cargando roles...</Text>
                </View>
              ) : (
                <View style={styles.rolesGrid}>
                  {roles.map((rol) => {
                    const isSelected = formulario.id_rol === rol.id_rol;
                    const iconName = getRoleIcon(rol.nombre);

                    return (
                      <TouchableOpacity
                        key={rol.id_rol}
                        style={[
                          styles.roleCard,
                          isSelected && styles.roleCardSelected
                        ]}
                        onPress={() => handleChange('id_rol', rol.id_rol)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.roleIconCircle, isSelected && styles.roleIconCircleSelected]}>
                          <MaterialCommunityIcons
                            name={iconName}
                            size={18}
                            color={isSelected ? '#0047a6' : '#64748b'}
                          />
                        </View>
                        <View style={styles.roleInfoCol}>
                          <Text style={[styles.roleName, isSelected && styles.roleNameSelected]}>
                            {rol.nombre}
                          </Text>
                          {rol.descripcion ? (
                            <Text style={styles.roleDesc} numberOfLines={2}>
                              {rol.descripcion}
                            </Text>
                          ) : null}
                        </View>
                        <View style={[styles.roleCheckCircle, isSelected && styles.roleCheckCircleSelected]}>
                          {isSelected && <Feather name="check" size={12} color="#ffffff" />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {errores.id_rol ? (
                <Text style={styles.errorText}>{errores.id_rol}</Text>
              ) : null}
            </View>

            {/* SECCIÓN 3: CREDENCIALES (SÓLO AL CREAR) */}
            {!usuario && (
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="lock" size={15} color="#0047a6" />
                  </View>
                  <View>
                    <Text style={styles.sectionTitle}>Credenciales de Acceso</Text>
                    <Text style={styles.sectionSubtitle}>Datos para iniciar sesión en la plataforma</Text>
                  </View>
                </View>

                <View style={styles.infoAlert}>
                  <Feather name="info" size={14} color="#0284c7" style={{ marginRight: 8, marginTop: 2 }} />
                  <Text style={styles.infoAlertText}>
                    El usuario ingresará con este correo y contraseña temporal. Podrá cambiarla luego desde su perfil.
                  </Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Correo Electrónico *</Text>
                  <TextInput
                    style={[styles.textInput, errores.email && styles.inputError]}
                    value={formulario.email}
                    onChangeText={(t) => handleChange('email', t)}
                    placeholder="usuario@clinicamilan.com"
                    placeholderTextColor="#94a3b8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {errores.email ? (
                    <Text style={styles.errorText}>{errores.email}</Text>
                  ) : null}
                </View>

                <View style={[styles.inputGroup, { marginTop: 12 }]}>
                  <Text style={styles.inputLabel}>Contraseña Temporal *</Text>
                  <View style={styles.passwordInputWrapper}>
                    <TextInput
                      style={[styles.textInputPassword, errores.password && styles.inputError]}
                      value={formulario.password}
                      onChangeText={(t) => handleChange('password', t)}
                      placeholder="Mínimo 6 caracteres..."
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!mostrarPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() => setMostrarPassword(!mostrarPassword)}
                      activeOpacity={0.7}
                    >
                      <Feather
                        name={mostrarPassword ? "eye-off" : "eye"}
                        size={18}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </View>
                  {errores.password ? (
                    <Text style={styles.errorText}>{errores.password}</Text>
                  ) : null}
                </View>
              </View>
            )}

            <View style={{ height: 24 }} />
          </ScrollView>

          {/* Footer: Único Botón Principal (con safe area) */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
            <TouchableOpacity
              style={[styles.btnGuardar, guardando && styles.btnGuardarDisabled]}
              onPress={guardar}
              disabled={guardando}
              activeOpacity={0.85}
            >
              {guardando ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.btnGuardarText}>
                    {usuario ? 'Guardar Cambios' : 'Crear Usuario'}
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
    marginBottom: 14,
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
    marginBottom: 14,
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

  // Campos de texto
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
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    height: 44,
  },
  textInputPassword: {
    flex: 1,
    paddingHorizontal: 12,
    height: '100%',
    fontSize: 13,
    color: '#0f172a',
  },
  eyeButton: {
    paddingHorizontal: 12,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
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

  // Alerta informativa
  infoAlert: {
    flexDirection: 'row',
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  infoAlertText: {
    flex: 1,
    fontSize: 11,
    color: '#0369a1',
    lineHeight: 16,
  },

  // Roles Grid
  loadingRolesBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingRolesText: {
    fontSize: 12,
    color: '#64748b',
  },
  rolesGrid: {
    gap: 8,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
  },
  roleCardSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#0047a6',
  },
  roleIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 10,
  },
  roleIconCircleSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#bfdbfe',
  },
  roleInfoCol: {
    flex: 1,
  },
  roleName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1e293b',
  },
  roleNameSelected: {
    color: '#0047a6',
  },
  roleDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  roleCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  roleCheckCircleSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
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