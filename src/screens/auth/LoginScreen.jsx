import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  Keyboard,
} from '@web/primitives';
import { StatusBar } from '@web/status-bar';
import { Ionicons } from '@web/icons';
import Svg, { Path } from '@web/svg';
import { supabase } from '../../database/supabase';
import MilanLogo from '../../components/common/MilanLogo';

// Componente de input con foco local aislado para evitar re-renderizados del árbol
function FormInput({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry = false,
  rightElement = null,
  keyboardType = 'default',
  autoCapitalize = 'none',
  autoCorrect = false,
  onClear = null,
  onFocus = null,
}) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.inputWrapperFocused,
          error ? styles.inputWrapperError : null,
        ]}
      >
        <Ionicons
          name={icon}
          size={20}
          color={error ? '#dc2626' : isFocused ? '#0047a6' : '#94a3b8'}
          style={styles.inputIcon}
        />
        <TextInput
          style={styles.textInput}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          value={value}
          onChangeText={onChangeText}
          onFocus={(e) => {
            setIsFocused(true);
            if (onFocus) onFocus(e);
          }}
          onBlur={() => setIsFocused(false)}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
        />
        {onClear && value ? (
          <TouchableOpacity
            onPress={onClear}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.clearBtn}
          >
            <Ionicons name="close-circle" size={18} color="#cbd5e1" />
          </TouchableOpacity>
        ) : null}
        {rightElement}
      </View>
      {error ? (
        <View style={styles.helperRow}>
          <Ionicons name="information-circle-outline" size={14} color="#dc2626" />
          <Text style={styles.helperText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function LoginScreen({ navigation }) {
  const scrollViewRef = useRef(null);
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [correoError, setCorreoError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [extraPadding, setExtraPadding] = useState(0);

  useEffect(() => {
    const showListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        const keyboardHeight = e?.endCoordinates?.height || 260;
        setExtraPadding(keyboardHeight);
      }
    );
    const hideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setExtraPadding(0);
      }
    );
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  const handleFocusPassword = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: 175, animated: true });
    }, 120);
  };

  const handleFocusEmail = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: 45, animated: true });
    }, 120);
  };

  const validarEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const iniciarSesion = async () => {
    Keyboard.dismiss();
    setErrorGeneral('');
    setCorreoError('');
    setPasswordError('');
    let valido = true;

    const emailLimpio = correo.trim();

    if (!emailLimpio) {
      setCorreoError('El correo electrónico es requerido.');
      valido = false;
    } else if (!validarEmail(emailLimpio)) {
      setCorreoError('Formato de correo no válido.');
      valido = false;
    }

    if (!password) {
      setPasswordError('La contraseña es requerida.');
      valido = false;
    }

    if (!valido) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setCargando(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailLimpio,
        password,
      });

      if (error) {
        setErrorGeneral('Credenciales de acceso no válidas.');
        setCargando(false);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }

      setCargando(false);
      navigation.replace('MainDrawer');
    } catch (err) {
      setErrorGeneral('Error de conexión con el servidor.');
      setCargando(false);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      className="login-screen"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS === 'ios'}
    >
      <StatusBar style="light" />

      {/* Relleno superior azul para la cabecera */}
      <View style={styles.topBlueFill} className="login-top-fill" pointerEvents="none" />

      <ScrollView
        ref={scrollViewRef}
        className="login-scroll"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Encabezado Azul Superior con Logo Redondo e Identidad Horizontal */}
        <View style={styles.headerBg} className="login-header">
          {/* Dispersión armónica de texturas circulares en todo el campo celeste/azul */}
          <View style={styles.circleGlowLeftWide} pointerEvents="none" />
          <View style={styles.circleGlowTopCenter} pointerEvents="none" />
          <View style={styles.circleGlowTopRight} pointerEvents="none" />
          <View style={styles.circleGlowMidRight} pointerEvents="none" />
          <View style={styles.circleGlowFarRight} pointerEvents="none" />

          {/* Fila Superior: Insignia SISTEMA CLÍNICO arriba al lado derecho */}
          <View style={styles.topRightRow}>
            <View style={styles.badgePill}>
              <Ionicons name="medical" size={10} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.badgePillText}>SISTEMA CLÍNICO</Text>
            </View>
          </View>

          {/* Fila Horizontal: Contenedor Redondo de Logo + Nombre y Subtítulo */}
          <View style={styles.brandHorizontalRow} className="login-brand">
            <View style={styles.logoCircle} className="login-logo">
              <MilanLogo width={62} height={62} primaryColor="#0047a6" secondaryColor="#0f172a" />
            </View>

            <View style={styles.brandTextContainer} className="login-brand-text">
              <Text style={styles.appTitle} className="login-app-title">Clínica Milán</Text>
              <Text style={styles.appSubtitle} className="login-app-subtitle">
                Gestión Integral de Especialidades Médicas
              </Text>
            </View>
          </View>
        </View>

        {/* Caída en Cascada Ondulada Circular (Transición SVG) */}
        <View style={styles.waveWrapper} className="login-wave">
          <Svg
            width="100%"
            height={70}
            viewBox="0 0 400 70"
            preserveAspectRatio="none"
            style={styles.waveSvg}
          >
            {/* Onda de acento translúcida */}
            <Path
              fill="rgba(255, 255, 255, 0.18)"
              d="M 0,16 C 100,5 200,52 310,46 C 350,44 380,38 400,34 L 400,70 L 0,70 Z"
            />
            {/* Onda principal blanca que cae de izquierda a derecha */}
            <Path
              fill="#ffffff"
              d="M 0,6 C 110,6 160,60 270,60 C 330,60 370,50 400,48 L 400,70 L 0,70 Z"
            />
          </Svg>
        </View>

        {/* Contenedor Completo del Formulario (fondo blanco continuo hasta el final) */}
        <View
          style={[
            styles.formContainer,
            extraPadding > 0 && { paddingBottom: extraPadding + 30, flexGrow: 0 },
          ]}
          className="login-form"
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Bienvenido</Text>
            <Text style={styles.cardSubtitle}>
              Ingrese sus credenciales profesionales para continuar
            </Text>
          </View>

          {errorGeneral ? (
            <View style={styles.alertError}>
              <Ionicons
                name="alert-circle"
                size={20}
                color="#dc2626"
                style={{ marginRight: 10, marginTop: 1 }}
              />
              <Text style={styles.alertErrorText}>{errorGeneral}</Text>
            </View>
          ) : null}

          {/* Input Correo */}
          <FormInput
            label="Correo electrónico"
            icon="mail-outline"
            placeholder="Ingresar su correo"
            value={correo}
            error={correoError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(text) => {
              setCorreo(text);
              if (correoError) setCorreoError('');
              if (errorGeneral) setErrorGeneral('');
            }}
            onClear={() => setCorreo('')}
            onFocus={handleFocusEmail}
          />

          {/* Input Contraseña */}
          <FormInput
            label="Contraseña"
            icon="lock-closed-outline"
            placeholder="Ingrese su contraseña"
            value={password}
            error={passwordError}
            secureTextEntry={!mostrarPassword}
            autoCapitalize="none"
            onChangeText={(text) => {
              setPassword(text);
              if (passwordError) setPasswordError('');
              if (errorGeneral) setErrorGeneral('');
            }}
            onFocus={handleFocusPassword}
            rightElement={
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setMostrarPassword(!mostrarPassword)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Ionicons
                  name={mostrarPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#94a3b8"
                />
              </TouchableOpacity>
            }
          />

          {/* Botón Iniciar Sesión */}
          <TouchableOpacity
            style={[styles.submitButton, cargando && styles.submitButtonDisabled]}
            onPress={iniciarSesion}
            disabled={cargando}
            activeOpacity={0.88}
          >
            {cargando ? (
              <View style={styles.buttonContent}>
                <ActivityIndicator color="#ffffff" size="small" style={{ marginRight: 10 }} />
                <Text style={styles.submitButtonText}>Verificando credenciales...</Text>
              </View>
            ) : (
              <View style={styles.buttonContent}>
                <Text style={styles.submitButtonText}>Iniciar Sesión</Text>
                <Ionicons
                  name="arrow-forward-outline"
                  size={19}
                  color="#ffffff"
                  style={{ marginLeft: 8 }}
                />
              </View>
            )}
          </TouchableOpacity>

          {/* Pie institucional */}
          <View style={styles.footer}>
            <Text style={styles.footerClinicName}>Clínica de Especialidades Milán</Text>
            <Text style={styles.footerSub}>Sistema interno de gestión clínica • v1.0</Text>
          </View>

          {/* Textura horizontal decorativa en la base del body */}
          <View style={styles.bottomTextureWrapper} pointerEvents="none">
            <Svg width="100%" height={80} viewBox="0 0 400 80" preserveAspectRatio="none">
              {/* Capa de onda profunda muy suave */}
              <Path
                fill="rgba(0, 71, 166, 0.03)"
                d="M 0,30 C 90,52 190,18 290,44 C 340,56 380,28 400,36 L 400,80 L 0,80 Z"
              />
              {/* Capa de onda frontal con tono sutil azul clínico */}
              <Path
                fill="rgba(0, 71, 166, 0.055)"
                d="M 0,50 C 110,24 210,62 310,32 C 355,18 385,34 400,28 L 400,80 L 0,80 Z"
              />
              {/* Línea horizontal de contorno fluida */}
              <Path
                stroke="rgba(0, 71, 166, 0.14)"
                strokeWidth={1.3}
                fill="none"
                d="M 0,50 C 110,24 210,62 310,32 C 355,18 385,34 400,28"
              />
            </Svg>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  topBlueFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 350,
    zIndex: 0,
    backgroundColor: '#0047a6',
    ...Platform.select({
      web: {
        width: '100%',
        maxWidth: 560,
        left: '50%',
        right: undefined,
        transform: [{ translateX: '-50%' }],
      },
    }),
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#ffffff',
    ...Platform.select({
      web: {
        alignItems: 'center',
      },
      webScrollView: Platform.select({
        web: {
          position: 'relative',
          zIndex: 1,
        },
      }),
    }),
  },
  headerBg: {
    backgroundColor: '#0047a6',
    paddingTop: Platform.OS === 'ios' ? 60 : 48,
    paddingBottom: 24,
    paddingHorizontal: 22,
    position: 'relative',
    overflow: 'hidden',
    minHeight: 205,
    ...Platform.select({
      web: {
        width: '100%',
        maxWidth: 560,
      },
    }),
  },
  // 1. Círculo translúcido amplio que cubre y se expande detrás del logo (parte afuera y parte adentro)
  circleGlowLeftWide: {
    position: 'absolute',
    top: -20,
    left: -85,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  // 2. Círculo pequeño sutil en la zona central superior (termina a y = 54px)
  circleGlowTopCenter: {
    position: 'absolute',
    top: 20,
    left: '46%',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  // 3. Círculo amplio en la esquina superior derecha (termina a y = 90px)
  circleGlowTopRight: {
    position: 'absolute',
    top: -40,
    right: -25,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  // 4. Círculo flotante en la zona media derecha (termina a y = 127px)
  circleGlowMidRight: {
    position: 'absolute',
    top: 65,
    right: 48,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  // 5. Pequeño acento circular sutil en el extremo derecho (termina a y = 144px)
  circleGlowFarRight: {
    position: 'absolute',
    top: 118,
    right: 18,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  topRightRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
    width: '100%',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.8,
  },
  brandHorizontalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  logoCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  brandTextContainer: {
    marginLeft: 14,
    flex: 1,
    justifyContent: 'center',
  },
  appTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  appSubtitle: {
    fontSize: 12.5,
    color: '#e0f2fe',
    lineHeight: 16.5,
    paddingRight: 6,
  },
  waveWrapper: {
    width: '100%',
    height: 70,
    backgroundColor: '#0047a6',
    ...Platform.select({
      web: {
        maxWidth: 560,
      },
    }),
  },
  waveSvg: {
    width: '100%',
    height: '100%',
  },
  formContainer: {
    flexGrow: 1,
    backgroundColor: '#ffffff',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 45,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        maxWidth: 560,
      },
    }),
  },
  cardHeader: {
    marginBottom: 24,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13.5,
    color: '#64748b',
    lineHeight: 18,
  },
  alertError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 18,
  },
  alertErrorText: {
    flex: 1,
    color: '#991b1b',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 18,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 7,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  inputWrapperFocused: {
    borderColor: '#0047a6',
    backgroundColor: '#ffffff',
  },
  inputWrapperError: {
    borderColor: '#dc2626',
    backgroundColor: '#fffcfc',
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    height: '100%',
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  eyeBtn: {
    padding: 6,
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    marginLeft: 3,
  },
  helperText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  submitButton: {
    backgroundColor: '#0047a6',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.28,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  submitButtonDisabled: {
    backgroundColor: '#93c5fd',
    ...Platform.select({
      ios: { shadowOpacity: 0 },
      android: { elevation: 0 },
    }),
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  footer: {
    marginTop: 36,
    marginBottom: 20,
    alignItems: 'center',
    zIndex: 2,
  },
  footerClinicName: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 2,
  },
  footerSub: {
    fontSize: 11,
    color: '#94a3b8',
  },
  bottomTextureWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
});
