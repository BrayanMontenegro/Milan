import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from '@web/primitives';
import { SafeAreaView } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons } from '@web/icons';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../database/supabase';

// Formateador de número telefónico (XXXX-XXXX)
const formatPhoneNumber = (value) => {
  if (!value) return '';
  const numericValue = value.replace(/\D/g, '');
  const limitedValue = numericValue.slice(0, 8);
  if (limitedValue.length > 4) {
    return `${limitedValue.slice(0, 4)}-${limitedValue.slice(4)}`;
  }
  return limitedValue;
};

// Generador de iniciales
const obtenerIniciales = (nombres, apellidos) => {
  const n = String(nombres || '').trim();
  const a = String(apellidos || '').trim();
  if (n && a) {
    return `${n.charAt(0)}${a.charAt(0)}`.toUpperCase();
  }
  if (n.length >= 2) {
    return n.substring(0, 2).toUpperCase();
  }
  return 'US';
};

// Formateador de fecha
const formatearFechaRegistro = (isoDate) => {
  if (!isoDate) return 'No disponible';
  try {
    const d = new Date(isoDate);
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    return `${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
  } catch {
    return 'No disponible';
  }
};

export default function MiPerfilScreen({ navigation }) {
  const { perfil, usuario, cargarPerfil, cerrarSesion } = useAuth();

  const [refrescando, setRefrescando] = useState(false);
  const [datosEspecialista, setDatosEspecialista] = useState(null);

  // Modal: Editar Perfil
  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [errores, setErrores] = useState({});

  // Modal: Cambiar Contraseña
  const [modalPasswordVisible, setModalPasswordVisible] = useState(false);
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [verNuevaPassword, setVerNuevaPassword] = useState(false);
  const [verConfirmarPassword, setVerConfirmarPassword] = useState(false);
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [errorPassword, setErrorPassword] = useState('');

  // Cargar información adicional si es especialista
  const cargarInfoEspecialista = useCallback(async () => {
    const userId = perfil?.id_usuario || usuario?.id;
    if (!userId) return;

    try {
      const { data } = await supabase
        .from('especialistas')
        .select(`
          id_especialista,
          nombres,
          apellidos,
          codigo_profesional,
          telefono,
          correo,
          especialidades (
            id_especialidad,
            nombre
          )
        `)
        .eq('id_usuario', userId)
        .maybeSingle();

      if (data) {
        setDatosEspecialista(data);
      }
    } catch (error) {
      console.warn('Detalle especialista no disponible:', error?.message);
    }
  }, [perfil?.id_usuario, usuario?.id]);

  useEffect(() => {
    cargarInfoEspecialista();
  }, [cargarInfoEspecialista]);

  const onRefresh = async () => {
    setRefrescando(true);
    try {
      await cargarPerfil();
      await cargarInfoEspecialista();
    } finally {
      setRefrescando(false);
    }
  };

  // Abrir modal de edición
  const abrirModalEditar = () => {
    setNombres(perfil?.nombres || '');
    setApellidos(perfil?.apellidos || '');
    setTelefono(formatPhoneNumber(perfil?.telefono || ''));
    setErrores({});
    setModalEditarVisible(true);
  };

  // Guardar datos personales
  const handleGuardarPerfil = async () => {
    const nombresStr = String(nombres || '').trim();
    const apellidosStr = String(apellidos || '').trim();
    const telefonoStr = String(telefono || '').trim();

    let nuevosErrores = {};
    let esValido = true;

    if (!nombresStr) {
      nuevosErrores.nombres = 'Por favor ingresa tus nombres';
      esValido = false;
    }
    if (!apellidosStr) {
      nuevosErrores.apellidos = 'Por favor ingresa tus apellidos';
      esValido = false;
    }
    if (telefonoStr && telefonoStr.replace(/\D/g, '').length !== 8) {
      nuevosErrores.telefono = 'El teléfono debe tener 8 dígitos';
      esValido = false;
    }

    setErrores(nuevosErrores);

    if (!esValido) {
      Alert.alert('Atención', 'Por favor revisa los campos señalados.');
      return;
    }

    setGuardandoPerfil(true);
    try {
      const userId = perfil?.id_usuario || usuario?.id;

      // 1. Actualizar tabla usuarios
      const { error: errUser } = await supabase
        .from('usuarios')
        .update({
          nombres: nombresStr,
          apellidos: apellidosStr,
          telefono: telefonoStr,
          updated_at: new Date().toISOString(),
        })
        .eq('id_usuario', userId);

      if (errUser) throw errUser;

      // 2. Si tiene registro de especialista, mantener sincronizado
      if (datosEspecialista?.id_especialista) {
        await supabase
          .from('especialistas')
          .update({
            nombres: nombresStr,
            apellidos: apellidosStr,
            telefono: telefonoStr,
            updated_at: new Date().toISOString(),
          })
          .eq('id_especialista', datosEspecialista.id_especialista);
      }

      await cargarPerfil();
      await cargarInfoEspecialista();

      setModalEditarVisible(false);
      Alert.alert('Éxito', 'Tus datos han sido actualizados correctamente.');
    } catch (error) {
      console.error('Error al actualizar perfil:', error);
      Alert.alert('Error', error.message || 'No se pudo actualizar la información.');
    } finally {
      setGuardandoPerfil(false);
    }
  };

  // Guardar nueva contraseña
  const handleGuardarPassword = async () => {
    setErrorPassword('');

    if (!nuevaPassword || nuevaPassword.length < 6) {
      setErrorPassword('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setErrorPassword('Las contraseñas no coinciden. Verifícalas e intenta nuevamente.');
      return;
    }

    setGuardandoPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: nuevaPassword,
      });

      if (error) throw error;

      setModalPasswordVisible(false);
      setNuevaPassword('');
      setConfirmarPassword('');
      Alert.alert('Contraseña Actualizada', 'Tu contraseña de acceso ha sido cambiada exitosamente.');
    } catch (error) {
      console.error('Error al actualizar contraseña:', error);
      setErrorPassword(error.message || 'No se pudo actualizar la contraseña.');
    } finally {
      setGuardandoPassword(false);
    }
  };

  // Confirmar y cerrar sesión
  const handleCerrarSesion = () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro que deseas salir de tu cuenta en Clínica Milán?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, Salir',
          style: 'destructive',
          onPress: async () => {
            await cerrarSesion();
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          },
        },
      ]
    );
  };

  const rolNombre = perfil?.roles?.nombre || 'Usuario';
  const nombreCompleto = `${perfil?.nombres || ''} ${perfil?.apellidos || ''}`.trim() || 'Usuario';
  const correoUsuario = usuario?.email || 'Sin correo registrado';
  const telefonoUsuario = perfil?.telefono ? formatPhoneNumber(perfil.telefono) : 'No registrado';
  const iniciales = obtenerIniciales(perfil?.nombres, perfil?.apellidos);

  // Helper de descripción de rol
  const obtenerDescripcionRol = (rol) => {
    const rolUpper = String(rol || '').toUpperCase();
    if (rolUpper === 'ADMINISTRADOR') return 'Acceso total y administración de la clínica';
    if (rolUpper === 'ESPECIALISTA') return 'Atención de consultas médicas y expedientes';
    if (rolUpper === 'ENFERMERIA') return 'Signos vitales, triaje y registro clínico';
    if (rolUpper === 'RECEPCION') return 'Gestión de citas, pacientes y horarios';
    return perfil?.roles?.descripcion || 'Personal de la clínica';
  };

  // Helper de icono de rol
  const obtenerIconoRol = (rol) => {
    const rolUpper = String(rol || '').toUpperCase();
    if (rolUpper === 'ADMINISTRADOR') return 'shield-check';
    if (rolUpper === 'ESPECIALISTA') return 'stethoscope';
    if (rolUpper === 'ENFERMERIA') return 'clipboard-pulse';
    return 'account-check';
  };

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={onRefresh}
            colors={['#0047a6']}
            tintColor="#ffffff"
          />
        }
      >
        {/* ========================================================
            1. HERO HEADER AZUL CLÍNICO
            ======================================================== */}
        <View style={styles.heroSection}>
          <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
            {/* Resplandores ambientales */}
            <View style={styles.heroGlowWide} pointerEvents="none" />
            <View style={styles.heroGlowRight} pointerEvents="none" />

            {/* Barra superior de navegación */}
            <View style={styles.heroTopBar}>
              <TouchableOpacity
                style={styles.heroNavBtn}
                activeOpacity={0.8}
                onPress={() => {
                  if (navigation.canGoBack()) {
                    navigation.goBack();
                  } else {
                    navigation.navigate('MainDrawer');
                  }
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="arrow-left" size={20} color="#ffffff" />
              </TouchableOpacity>

              <View style={styles.heroBadgeRow}>
                <MaterialCommunityIcons name="account-circle-outline" size={13} color="#93c5fd" style={{ marginRight: 5 }} />
                <Text style={styles.heroBadgeText}>MI CUENTA</Text>
              </View>

              {/* Espaciador para centrar insignia */}
              <View style={{ width: 38 }} />
            </View>

            {/* Tarjeta Central de Avatar e Información */}
            <View style={styles.heroProfileCard}>
              {/* Avatar con iniciales y punto online */}
              <View style={styles.avatarWrapper}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{iniciales}</Text>
                </View>
                <View style={styles.onlineDot} />
              </View>

              <Text style={styles.profileName} numberOfLines={1}>
                {nombreCompleto}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {correoUsuario}
              </Text>

              {/* Insignia de Rol */}
              <View style={styles.roleBadgeContainer}>
                <MaterialCommunityIcons
                  name={obtenerIconoRol(rolNombre)}
                  size={14}
                  color="#bae6fd"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.roleBadgeText}>
                  {rolNombre}
                </Text>
              </View>

              {/* Si es Especialista: Rama Médica */}
              {datosEspecialista?.especialidades?.nombre ? (
                <View style={styles.specialtyBadgeContainer}>
                  <MaterialCommunityIcons name="medical-bag" size={13} color="#ffffff" style={{ marginRight: 5 }} />
                  <Text style={styles.specialtyBadgeText}>
                    {datosEspecialista.especialidades.nombre}
                  </Text>
                </View>
              ) : null}
            </View>
          </SafeAreaView>

          {/* Onda SVG Suave hacia el fondo #f8fafc */}
          <View style={styles.heroWaveWrapper}>
            <Svg
              width="100%"
              height={22}
              viewBox="0 0 500 50"
              preserveAspectRatio="none"
            >
              <Path
                d="M0,0 C150,45 350,-25 500,20 L500,50 L0,50 Z"
                fill="#f8fafc"
              />
            </Svg>
          </View>
        </View>

        {/* ========================================================
            2. CONTENIDO PRINCIPAL
            ======================================================== */}
        <View style={styles.contentBody}>

          {/* SECCIÓN 1: DATOS PERSONALES */}
          <View style={styles.infoCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderIcon}>
                <Feather name="user" size={16} color="#0047a6" />
              </View>
              <View style={styles.cardHeaderTextCol}>
                <Text style={styles.cardTitle}>Información Personal</Text>
                <Text style={styles.cardSubtitle}>Datos registrados en tu cuenta institucional</Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            {/* Fila: Nombre Completo */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <Feather name="user-check" size={15} color="#0047a6" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Nombre Completo</Text>
                <Text style={styles.itemValue}>{nombreCompleto}</Text>
              </View>
            </View>

            {/* Fila: Correo Electrónico */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <Feather name="mail" size={15} color="#0047a6" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Correo Electrónico</Text>
                <Text style={styles.itemValue}>{correoUsuario}</Text>
              </View>
            </View>

            {/* Fila: Teléfono */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <Feather name="phone" size={15} color="#0047a6" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Teléfono de Contacto</Text>
                <Text style={styles.itemValue}>{telefonoUsuario}</Text>
              </View>
            </View>

            {/* Si es Especialista: Código Profesional */}
            {datosEspecialista?.codigo_profesional ? (
              <View style={styles.itemRow}>
                <View style={styles.itemIconCircle}>
                  <MaterialCommunityIcons name="card-account-details-outline" size={16} color="#0047a6" />
                </View>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemLabel}>Código Profesional</Text>
                  <Text style={styles.itemValue}>{datosEspecialista.codigo_profesional}</Text>
                </View>
              </View>
            ) : null}

            {/* Fila: Fecha de Registro */}
            {perfil?.created_at ? (
              <View style={styles.itemRow}>
                <View style={styles.itemIconCircle}>
                  <Feather name="calendar" size={15} color="#0047a6" />
                </View>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemLabel}>Miembro Desde</Text>
                  <Text style={styles.itemValue}>{formatearFechaRegistro(perfil.created_at)}</Text>
                </View>
              </View>
            ) : null}

            {/* Botón Editar Información */}
            <TouchableOpacity
              style={styles.btnCardAction}
              activeOpacity={0.8}
              onPress={abrirModalEditar}
            >
              <Feather name="edit-2" size={15} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.btnCardActionText}>Editar Información Personal</Text>
            </TouchableOpacity>
          </View>

          {/* SECCIÓN 2: SEGURIDAD Y CUENTA */}
          <View style={styles.infoCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderIcon}>
                <Feather name="shield" size={16} color="#0047a6" />
              </View>
              <View style={styles.cardHeaderTextCol}>
                <Text style={styles.cardTitle}>Seguridad y Accesos</Text>
                <Text style={styles.cardSubtitle}>Permisos del sistema y credenciales de acceso</Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            {/* Fila: Rol del Sistema */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <MaterialCommunityIcons name="badge-account-horizontal-outline" size={16} color="#0047a6" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Rol Asignado</Text>
                <Text style={styles.itemValue}>{rolNombre}</Text>
                <Text style={styles.itemHelper}>{obtenerDescripcionRol(rolNombre)}</Text>
              </View>
            </View>

            {/* Fila: Estado de Cuenta */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <Feather name="activity" size={15} color="#059669" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Estado de la Cuenta</Text>
                <View style={styles.statusPillActive}>
                  <View style={styles.statusPillDot} />
                  <Text style={styles.statusPillText}>Activa y Operativa</Text>
                </View>
              </View>
            </View>

            {/* Fila: Contraseña de Acceso */}
            <View style={styles.itemRow}>
              <View style={styles.itemIconCircle}>
                <Feather name="lock" size={15} color="#0047a6" />
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemLabel}>Contraseña de Acceso</Text>
                <Text style={styles.itemValue}>••••••••••••</Text>
              </View>
            </View>

            {/* Botón Cambiar Contraseña */}
            <TouchableOpacity
              style={styles.btnCardSecondary}
              activeOpacity={0.8}
              onPress={() => {
                setNuevaPassword('');
                setConfirmarPassword('');
                setErrorPassword('');
                setModalPasswordVisible(true);
              }}
            >
              <Feather name="key" size={15} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.btnCardSecondaryText}>Cambiar Contraseña</Text>
            </TouchableOpacity>
          </View>

          {/* SECCIÓN 3: CIERRE DE SESIÓN */}
          <View style={styles.logoutCard}>
            <TouchableOpacity
              style={styles.btnLogout}
              activeOpacity={0.85}
              onPress={handleCerrarSesion}
            >
              <Feather name="log-out" size={18} color="#dc2626" style={{ marginRight: 8 }} />
              <Text style={styles.btnLogoutText}>Cerrar Sesión</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 30 }} />
        </View>
      </ScrollView>

      {/* ========================================================
          3. MODAL EDITAR PERFIL (PANTALLA COMPLETA)
          ======================================================== */}
      <Modal
        visible={modalEditarVisible}
        animationType="slide"
        onRequestClose={() => {
          if (!guardandoPerfil) setModalEditarVisible(false);
        }}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <StatusBar style="light" backgroundColor="#0047a6" />

          <KeyboardAvoidingView
            style={styles.keyboardContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Header del Modal con X a la Izquierda */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={() => setModalEditarVisible(false)}
                disabled={guardandoPerfil}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={20} color="#ffffff" />
              </TouchableOpacity>

              <View style={styles.modalHeaderCenter}>
                <View style={styles.modalHeaderBadge}>
                  <MaterialCommunityIcons name="account-edit-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
                  <Text style={styles.modalHeaderBadgeText}>MI CUENTA</Text>
                </View>
                <Text style={styles.modalHeaderTitle}>Editar Perfil</Text>
              </View>

              <View style={{ width: 38 }} />
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalScrollInner}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalFormCard}>
                <View style={styles.modalFormHeader}>
                  <View style={styles.modalFormHeaderIcon}>
                    <Feather name="user-check" size={16} color="#0047a6" />
                  </View>
                  <View>
                    <Text style={styles.modalFormTitle}>Datos Personales</Text>
                    <Text style={styles.modalFormSubtitle}>Actualiza tus nombres y número de teléfono</Text>
                  </View>
                </View>

                {/* Nombres */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Nombres *</Text>
                  <TextInput
                    style={[styles.inputField, errores.nombres ? styles.inputError : null]}
                    placeholder="Ej. Carlos Alberto"
                    value={nombres}
                    onChangeText={(t) => {
                      setNombres(t);
                      if (errores.nombres) setErrores((prev) => ({ ...prev, nombres: '' }));
                    }}
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="words"
                  />
                  {errores.nombres ? (
                    <Text style={styles.inputErrorText}>{errores.nombres}</Text>
                  ) : null}
                </View>

                {/* Apellidos */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Apellidos *</Text>
                  <TextInput
                    style={[styles.inputField, errores.apellidos ? styles.inputError : null]}
                    placeholder="Ej. Gómez Miranda"
                    value={apellidos}
                    onChangeText={(t) => {
                      setApellidos(t);
                      if (errores.apellidos) setErrores((prev) => ({ ...prev, apellidos: '' }));
                    }}
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="words"
                  />
                  {errores.apellidos ? (
                    <Text style={styles.inputErrorText}>{errores.apellidos}</Text>
                  ) : null}
                </View>

                {/* Teléfono */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Teléfono de Contacto</Text>
                  <TextInput
                    style={[styles.inputField, errores.telefono ? styles.inputError : null]}
                    placeholder="Ej. 8888-8888"
                    value={telefono}
                    onChangeText={(t) => {
                      setTelefono(formatPhoneNumber(t));
                      if (errores.telefono) setErrores((prev) => ({ ...prev, telefono: '' }));
                    }}
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    maxLength={9}
                  />
                  {errores.telefono ? (
                    <Text style={styles.inputErrorText}>{errores.telefono}</Text>
                  ) : null}
                </View>
              </View>

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Footer: Único Botón Principal */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.btnGuardarFull, guardandoPerfil && styles.btnDisabled]}
                onPress={handleGuardarPerfil}
                disabled={guardandoPerfil}
                activeOpacity={0.85}
              >
                {guardandoPerfil ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.btnGuardarFullText}>Guardar Cambios</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* ========================================================
          4. MODAL CAMBIAR CONTRASEÑA (PANTALLA COMPLETA)
          ======================================================== */}
      <Modal
        visible={modalPasswordVisible}
        animationType="slide"
        onRequestClose={() => {
          if (!guardandoPassword) setModalPasswordVisible(false);
        }}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <StatusBar style="light" backgroundColor="#0047a6" />

          <KeyboardAvoidingView
            style={styles.keyboardContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Header del Modal con X a la Izquierda */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={() => setModalPasswordVisible(false)}
                disabled={guardandoPassword}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={20} color="#ffffff" />
              </TouchableOpacity>

              <View style={styles.modalHeaderCenter}>
                <View style={styles.modalHeaderBadge}>
                  <MaterialCommunityIcons name="shield-lock-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
                  <Text style={styles.modalHeaderBadgeText}>SEGURIDAD</Text>
                </View>
                <Text style={styles.modalHeaderTitle}>Cambiar Contraseña</Text>
              </View>

              <View style={{ width: 38 }} />
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalScrollInner}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalFormCard}>
                <View style={styles.modalFormHeader}>
                  <View style={styles.modalFormHeaderIcon}>
                    <Feather name="key" size={16} color="#0047a6" />
                  </View>
                  <View>
                    <Text style={styles.modalFormTitle}>Nueva Contraseña</Text>
                    <Text style={styles.modalFormSubtitle}>Mínimo 6 caracteres para mayor seguridad</Text>
                  </View>
                </View>

                {/* Mensaje de error general si aplica */}
                {errorPassword ? (
                  <View style={styles.errorBanner}>
                    <Feather name="alert-circle" size={16} color="#dc2626" style={{ marginRight: 8 }} />
                    <Text style={styles.errorBannerText}>{errorPassword}</Text>
                  </View>
                ) : null}

                {/* Nueva Contraseña */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Nueva Contraseña *</Text>
                  <View style={styles.passwordInputWrapper}>
                    <TextInput
                      style={styles.passwordInputField}
                      placeholder="Ingresa al menos 6 caracteres"
                      value={nuevaPassword}
                      onChangeText={(t) => {
                        setNuevaPassword(t);
                        if (errorPassword) setErrorPassword('');
                      }}
                      secureTextEntry={!verNuevaPassword}
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setVerNuevaPassword(!verNuevaPassword)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Feather name={verNuevaPassword ? 'eye-off' : 'eye'} size={18} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirmar Nueva Contraseña */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Confirmar Nueva Contraseña *</Text>
                  <View style={styles.passwordInputWrapper}>
                    <TextInput
                      style={styles.passwordInputField}
                      placeholder="Repite la nueva contraseña"
                      value={confirmarPassword}
                      onChangeText={(t) => {
                        setConfirmarPassword(t);
                        if (errorPassword) setErrorPassword('');
                      }}
                      secureTextEntry={!verConfirmarPassword}
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setVerConfirmarPassword(!verConfirmarPassword)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Feather name={verConfirmarPassword ? 'eye-off' : 'eye'} size={18} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Footer: Único Botón Principal */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.btnGuardarFull, guardandoPassword && styles.btnDisabled]}
                onPress={handleGuardarPassword}
                disabled={guardandoPassword}
                activeOpacity={0.85}
              >
                {guardandoPassword ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Feather name="shield" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.btnGuardarFullText}>Actualizar Contraseña</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },

  // ==========================================
  // HERO SECTION AZUL CLÍNICO
  // ==========================================
  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
  },
  heroSafeArea: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 14 : 6,
    paddingBottom: 10,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -50,
    left: -50,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    top: 20,
    right: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(96, 165, 250, 0.16)',
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heroNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.8,
  },
  heroProfileCard: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#93c5fd',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  avatarText: {
    fontSize: 30,
    fontWeight: '900',
    color: '#0047a6',
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10b981',
    borderWidth: 2.5,
    borderColor: '#ffffff',
  },
  profileName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
    marginBottom: 4,
    textAlign: 'center',
  },
  profileEmail: {
    fontSize: 13,
    color: '#bfdbfe',
    marginBottom: 10,
    fontWeight: '500',
    textAlign: 'center',
  },
  roleBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 6,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  specialtyBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    marginTop: 2,
  },
  specialtyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  heroWaveWrapper: {
    width: '100%',
    overflow: 'hidden',
    marginTop: 6,
  },

  // ==========================================
  // CUERPO DE CONTENIDO
  // ==========================================
  contentBody: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardHeaderTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 14,
  },

  // Filas de información
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  itemIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  itemTextCol: {
    flex: 1,
  },
  itemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  itemValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemHelper: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  statusPillActive: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    marginTop: 2,
  },
  statusPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#059669',
    marginRight: 5,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },

  // Botones de acción en tarjetas
  btnCardAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingVertical: 11,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnCardActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  btnCardSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 11,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  btnCardSecondaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },

  // Tarjeta Cierre de Sesión
  logoutCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  btnLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  btnLogoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#dc2626',
  },

  // ==========================================
  // ESTILOS COMUNES PARA MODALES
  // ==========================================
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 10 : 16,
    paddingBottom: 14,
    backgroundColor: '#0047a6',
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderCenter: {
    alignItems: 'center',
  },
  modalHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 4,
  },
  modalHeaderBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.2,
  },
  modalBody: {
    flex: 1,
  },
  modalScrollInner: {
    padding: 16,
  },
  modalFormCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalFormHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  modalFormTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalFormSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },

  // Inputs
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  inputField: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0f172a',
  },
  inputError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  inputErrorText: {
    fontSize: 11,
    color: '#dc2626',
    marginTop: 4,
    fontWeight: '600',
  },

  // Password Input Wrapper
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  passwordInputField: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0f172a',
  },
  eyeBtn: {
    padding: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '600',
  },

  // Modal Footer
  modalFooter: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  btnGuardarFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    borderRadius: 14,
    paddingVertical: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  btnGuardarFullText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
