import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Share,
  Modal,
  ScrollView,
  Keyboard,
  Alert,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { StatusBar } from '@web/status-bar';
import { Feather, MaterialCommunityIcons, Ionicons } from '@web/icons';
import AsyncStorage from '../../web/storage';
import { useAuth } from '../../context/AuthContext';
import { useAIBubble } from '../../context/AIBubbleContext';
import { useSafeAreaInsets } from '@web/safe-area';
import { HeaderHeightContext } from '@web/navigation-hooks';
import {
  enviarMensajeIA,
  SUGERENCIAS_INICIALES,
  tieneClaveConfigurada
} from '../../services/aiService';

export default function AsistenteIAScreen({ navigation }) {
  const { perfil, usuario } = useAuth();
  const { burbujaActiva, toggleBurbuja } = useAIBubble();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef(null);

  const handleToggleBurbuja = async () => {
    const nuevo = await toggleBurbuja();
    if (nuevo) {
      Alert.alert(
        'Burbuja Flotante Activada',
        'La burbuja del Asistente IA ahora te acompañará en todas las pantallas de la app. Puedes moverla a cualquier posición y tocarla para abrir el asistente en cualquier momento.',
        [{ text: 'Entendido' }]
      );
    } else {
      Alert.alert(
        'Burbuja Desactivada',
        'La burbuja flotante ha sido ocultada de las demás vistas.',
        [{ text: 'Entendido' }]
      );
    }
  };

  // Compensación exacta de la cabecera dinámica para que el input quede pegado línea a línea con el teclado
  const contextHeaderHeight = React.useContext(HeaderHeightContext);
  const headerHeight = contextHeaderHeight ?? (insets.top + (Platform.OS === 'ios' ? 44 : 56));

  // Iniciales y nombre de usuario
  const nombreUsuario = perfil?.nombres || usuario?.user_metadata?.nombres || 'Usuario';
  let iniciales = 'US';
  if (perfil?.nombres) {
    const p1 = perfil.nombres.charAt(0);
    const p2 = perfil.apellidos ? perfil.apellidos.charAt(0) : '';
    iniciales = `${p1}${p2}`.toUpperCase();
  }

  // Claves de persistencia de historial por usuario
  const STORAGE_CHAT_KEY = `@milan_ia_chat_actual_${usuario?.id || 'default'}`;
  const STORAGE_SESIONES_KEY = `@milan_ia_sesiones_${usuario?.id || 'default'}`;

  // Estado del chat
  const [mensajes, setMensajes] = useState([
    {
      id: 'bienvenida',
      role: 'assistant',
      texto: `¡Hola ${nombreUsuario}! Soy el Asistente Clínico Inteligente de Clínica Médica Milán (potenciado por GPT-OSS 120B).\n\nEstoy capacitado para orientarte exclusivamente en temas médicos, preparación de exámenes, evaluación preliminar de síntomas y servicios de nuestra clínica.\n\n¿En qué te puedo colaborar hoy?`,
      fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [textoInput, setTextoInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [modalInfoVisible, setModalInfoVisible] = useState(false);
  const [modalKeyAyudaVisible, setModalKeyAyudaVisible] = useState(false);
  const [modalHistorialVisible, setModalHistorialVisible] = useState(false);
  const [historialSesiones, setHistorialSesiones] = useState([]);
  const [hasApiKey, setHasApiKey] = useState(tieneClaveConfigurada());
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Guardar mensajes actuales en AsyncStorage
  const guardarChatLocal = async (mensajesActuales) => {
    try {
      await AsyncStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(mensajesActuales));
    } catch { }
  };

  // Cargar historial previo y suscripción a teclado
  useEffect(() => {
    setHasApiKey(tieneClaveConfigurada());

    // 1. Restaurar conversación actual e historial de sesiones desde almacenamiento local
    const cargarHistorialLocal = async () => {
      try {
        const rawChat = await AsyncStorage.getItem(STORAGE_CHAT_KEY);
        if (rawChat) {
          const chatParseado = JSON.parse(rawChat);
          if (Array.isArray(chatParseado) && chatParseado.length > 0) {
            setMensajes(chatParseado);
          }
        }

        const rawSesiones = await AsyncStorage.getItem(STORAGE_SESIONES_KEY);
        if (rawSesiones) {
          const sesionesParseadas = JSON.parse(rawSesiones);
          if (Array.isArray(sesionesParseadas)) {
            setHistorialSesiones(sesionesParseadas);
          }
        }
      } catch (e) {
        console.log('Error cargando historial de chat:', e);
      }
    };

    cargarHistorialLocal();

    const onShow = () => {
      setKeyboardVisible(true);
      setTimeout(() => {
        if (flatListRef.current) {
          flatListRef.current.scrollToEnd({ animated: true });
        }
      }, 100);
    };

    const onHide = () => {
      setKeyboardVisible(false);
    };

    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      onShow
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      onHide
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Desplazar al último mensaje cuando cambia el historial
  const scrollToBottom = () => {
    setTimeout(() => {
      if (flatListRef.current) {
        flatListRef.current.scrollToEnd({ animated: true });
      }
    }, 100);
  };

  const manejarEnviar = async (textoPersonalizado) => {
    const textoMensaje = (textoPersonalizado || textoInput).trim();
    if (!textoMensaje || enviando) return;

    if (!hasApiKey) {
      setModalKeyAyudaVisible(true);
      return;
    }

    const nuevoMensajeUsuario = {
      id: `usr_${Date.now()}`,
      role: 'user',
      texto: textoMensaje,
      fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historialActualizado = [...mensajes, nuevoMensajeUsuario];
    setMensajes(historialActualizado);
    setTextoInput('');
    setEnviando(true);
    scrollToBottom();
    guardarChatLocal(historialActualizado);

    try {
      // Filtrar el mensaje de bienvenida inicial para el contexto de la API
      const mensajesParaAPI = historialActualizado.filter((m) => m.id !== 'bienvenida');
      const respuestaIA = await enviarMensajeIA(mensajesParaAPI);

      const nuevoMensajeIA = {
        id: `ia_${Date.now()}`,
        role: 'assistant',
        texto: respuestaIA,
        fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const finalHistorial = [...historialActualizado, nuevoMensajeIA];
      setMensajes(finalHistorial);
      guardarChatLocal(finalHistorial);
    } catch (error) {
      const mensajeError = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        esError: true,
        texto: `⚠️ No pude procesar tu consulta: ${error.message || 'Error de conexión'}.\n\nPor favor intenta nuevamente en unos momentos.`,
        fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      const finalError = [...historialActualizado, mensajeError];
      setMensajes(finalError);
      guardarChatLocal(finalError);
    } finally {
      setEnviando(false);
      scrollToBottom();
    }
  };

  // Archivar consulta actual e iniciar una nueva limpia
  const handleNuevaConsulta = async () => {
    const tienePreguntasUsuario = mensajes.some((m) => m.role === 'user');

    if (tienePreguntasUsuario) {
      const primerPregunta =
        mensajes.find((m) => m.role === 'user')?.texto || 'Consulta clínica';
      const titulo =
        primerPregunta.length > 40
          ? primerPregunta.substring(0, 40).trim() + '...'
          : primerPregunta;

      const nuevaSesion = {
        id: `ses_${Date.now()}`,
        titulo,
        fecha: `${new Date().toLocaleDateString([], { day: '2-digit', month: '2-digit' })}, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        totalMensajes: mensajes.length,
        mensajes: [...mensajes],
      };

      const listaActualizada = [nuevaSesion, ...historialSesiones];
      setHistorialSesiones(listaActualizada);
      try {
        await AsyncStorage.setItem(STORAGE_SESIONES_KEY, JSON.stringify(listaActualizada));
      } catch { }
    }

    const resetMsg = [
      {
        id: `bienvenida_${Date.now()}`,
        role: 'assistant',
        texto: `¡Nueva consulta iniciada! ¿En qué aspecto de salud o servicio clínico de Clínica Médica Milán te puedo colaborar hoy?`,
        fecha: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];

    setMensajes(resetMsg);
    guardarChatLocal(resetMsg);
  };

  // Cargar una sesión previa del historial
  const handleCargarSesion = async (sesion) => {
    if (sesion && sesion.mensajes) {
      setMensajes(sesion.mensajes);
      guardarChatLocal(sesion.mensajes);
      setModalHistorialVisible(false);
      setTimeout(scrollToBottom, 150);
    }
  };

  // Eliminar una sesión individual del historial
  const handleEliminarSesion = async (sesionId) => {
    const filtradas = historialSesiones.filter((s) => s.id !== sesionId);
    setHistorialSesiones(filtradas);
    try {
      await AsyncStorage.setItem(STORAGE_SESIONES_KEY, JSON.stringify(filtradas));
    } catch { }
  };

  // Borrar todo el historial de sesiones
  const handleBorrarTodoHistorial = async () => {
    setHistorialSesiones([]);
    try {
      await AsyncStorage.removeItem(STORAGE_SESIONES_KEY);
    } catch { }
  };

  const handleCompartirMensaje = async (texto) => {
    try {
      await Share.share({
        message: `${texto}\n\n— Orientación de Asistente IA · Clínica Médica Milán`,
      });
    } catch { }
  };

  // Renderizador limpio para chat móvil (elimina tablas Markdown, guiones repetidos y cuadros ASCII)
  const renderFormattedText = (texto) => {
    if (!texto) return null;

    const rawLineas = texto.split('\n');
    const lineasLimpias = [];

    for (let i = 0; i < rawLineas.length; i++) {
      let l = rawLineas[i].trim();

      // 1. Descartar líneas divisorias horizontales (----, ____, ===, * * *)
      if (/^[-_=\*]{3,}$/.test(l) || /^(\s*[-_=\*]\s*){3,}$/.test(l)) {
        continue;
      }

      // 2. Descartar separadores de tabla markdown (|---|---| o |:---|)
      if (/^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(l)) {
        continue;
      }

      // 3. Transformar filas de tabla markdown (| Col1 | Col2 | Col3 |) a viñetas limpias
      if (l.startsWith('|') && l.endsWith('|')) {
        const celdas = l
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean);

        if (celdas.length >= 2) {
          l = `• **${celdas[0]}:** ${celdas.slice(1).join(' — ')}`;
        } else if (celdas.length === 1) {
          l = `• ${celdas[0]}`;
        }
      } else {
        // Limpiar barras verticales aisladas al principio o final
        l = l.replace(/^\|\s*/, '').replace(/\s*\|$/, '');
      }

      lineasLimpias.push(l);
    }

    return lineasLimpias.map((linea, index) => {
      // Espaciado sutil para líneas en blanco
      if (!linea) {
        return <View key={index} style={{ height: 6 }} />;
      }

      const esVina =
        linea.startsWith('•') ||
        linea.startsWith('-') ||
        /^\d+[\.\)]/.test(linea);

      // Procesar negritas con **
      const partes = linea.split(/(\*\*.*?\*\*)/g);

      return (
        <Text
          key={index}
          style={[
            styles.bubbleParagraph,
            esVina && styles.bubbleBulletItem,
            index < lineasLimpias.length - 1 && { marginBottom: 3 },
          ]}
        >
          {partes.map((parte, pIndex) => {
            if (parte.startsWith('**') && parte.endsWith('**')) {
              return (
                <Text key={pIndex} style={styles.bubbleBoldText}>
                  {parte.slice(2, -2)}
                </Text>
              );
            }
            return <Text key={pIndex}>{parte}</Text>;
          })}
        </Text>
      );
    });
  };

  const renderMensaje = ({ item }) => {
    const esUsuario = item.role === 'user';

    if (esUsuario) {
      return (
        <View style={styles.userMessageRow}>
          <View style={styles.userBubbleContainer}>
            <View style={styles.userBubble}>
              <Text style={styles.userMessageText}>{item.texto}</Text>
            </View>
            <Text style={styles.messageTimestampUser}>{item.fecha}</Text>
          </View>
          <View style={styles.userAvatarCircle}>
            <Text style={styles.userAvatarText}>{iniciales}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.iaMessageRow}>
        <View style={[styles.iaAvatarCircle, item.esError && styles.iaAvatarCircleError]}>
          <MaterialCommunityIcons
            name={item.esError ? 'alert-circle-outline' : 'robot'}
            size={18}
            color={item.esError ? '#dc2626' : '#0047a6'}
          />
        </View>
        <View style={styles.iaBubbleContainer}>
          <View style={[styles.iaBubble, item.esError && styles.iaBubbleError]}>
            <View style={styles.iaBubbleHeader}>
              <Text style={[styles.iaSenderName, item.esError && { color: '#dc2626' }]}>
                {item.esError ? 'Aviso del Sistema' : 'Asistente Clínico Milán'}
              </Text>
              {!item.esError && (
                <TouchableOpacity
                  onPress={() => handleCompartirMensaje(item.texto)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.actionIconBtn}
                >
                  <Feather name="share-2" size={13} color="#64748b" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.iaBubbleBody}>
              {renderFormattedText(item.texto)}
            </View>

            {!item.esError && (
              <View style={styles.disclaimerPill}>
                <Ionicons name="information-circle-outline" size={12} color="#64748b" style={{ marginRight: 4 }} />
                <Text style={styles.disclaimerPillText}>
                  Orientación informativa. No sustituye consulta médica directa.
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.messageTimestampIA}>{item.fecha}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={headerHeight}
    >
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* Barra de Estado y Acciones del Asistente */}
      <View style={styles.assistantStatusBar}>
        <View style={styles.statusBadgeLeft}>
          <View style={styles.onlineDot} />
          <Text style={styles.statusBadgeText}>GPT-OSS 120B</Text>
        </View>

        <View style={styles.statusActionsRight}>
          <TouchableOpacity
            style={styles.statusIconBtn}
            onPress={() => setModalInfoVisible(true)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Feather name="shield" size={13} color="#0047a6" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statusActionBtn,
              burbujaActiva && styles.statusActionBtnBubbleActive,
            ]}
            onPress={handleToggleBurbuja}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <MaterialCommunityIcons
              name="robot"
              size={13}
              color={burbujaActiva ? '#0284c7' : '#64748b'}
            />
            <Text
              style={[
                styles.statusActionText,
                burbujaActiva && styles.statusActionTextBubbleActive,
              ]}
            >
              Burbuja
            </Text>
            {burbujaActiva && <View style={styles.bubbleStatusDotActive} />}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statusActionBtn}
            onPress={() => setModalHistorialVisible(true)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Feather name="clock" size={12} color="#0047a6" />
            <Text style={styles.statusActionText}>Historial</Text>
            {historialSesiones.length > 0 && (
              <View style={styles.historialCountPill}>
                <Text style={styles.historialCountText}>{historialSesiones.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statusActionBtn, styles.statusActionBtnNueva]}
            onPress={handleNuevaConsulta}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Feather name="plus-circle" size={13} color="#059669" />
            <Text style={styles.statusActionTextNueva}>Nueva</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Banner de aviso si no tiene API Key */}
      {!hasApiKey && (
        <TouchableOpacity
          style={styles.apiKeyWarningBanner}
          activeOpacity={0.85}
          onPress={() => setModalKeyAyudaVisible(true)}
        >
          <View style={styles.apiKeyWarningLeft}>
            <MaterialCommunityIcons name="key-alert-outline" size={20} color="#b45309" />
            <View style={{ marginLeft: 8, flex: 1 }}>
              <Text style={styles.apiKeyWarningTitle}>Falta configurar la Clave de Groq</Text>
              <Text style={styles.apiKeyWarningSub}>Toca aquí para ver instrucciones y agregar tu clave en .env</Text>
            </View>
          </View>
          <Feather name="chevron-right" size={18} color="#b45309" />
        </TouchableOpacity>
      )}

      {/* Lista de Mensajes */}
      <FlatList
        ref={flatListRef}
        data={mensajes}
        keyExtractor={(item) => item.id}
        renderItem={renderMensaje}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesListContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        onContentSizeChange={scrollToBottom}
        onLayout={scrollToBottom}
        ListFooterComponent={
          enviando ? (
            <View style={styles.typingContainer}>
              <View style={styles.iaAvatarCircleTyping}>
                <ActivityIndicator size="small" color="#0047a6" />
              </View>
              <View style={styles.typingBubble}>
                <Text style={styles.typingText}>Analizando consulta clínica...</Text>
              </View>
            </View>
          ) : null
        }
      />

      {/* Chips de Sugerencias Rápidas (ocultos cuando el teclado está activo para ganar espacio) */}
      {mensajes.length <= 2 && !keyboardVisible && (
        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Consultas rápidas recomendadas:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestionsScroll}
            keyboardShouldPersistTaps="handled"
          >
            {SUGERENCIAS_INICIALES.map((sug) => (
              <TouchableOpacity
                key={sug.id}
                style={styles.suggestionChip}
                onPress={() => manejarEnviar(sug.prompt)}
                disabled={enviando}
                activeOpacity={0.7}
              >
                <Text style={styles.suggestionChipText}>{sug.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Barra de Entrada de Texto con soporte para Teclado */}
      <View
        style={[
          styles.inputBarContainer,
          {
            paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 8),
          },
        ]}
      >
        <TextInput
          style={styles.textInput}
          placeholder="Escribe tu consulta médica o clínica..."
          placeholderTextColor="#94a3b8"
          value={textoInput}
          onChangeText={setTextoInput}
          multiline
          maxLength={1000}
          editable={!enviando}
          onFocus={() => {
            setTimeout(scrollToBottom, 120);
          }}
        />

        <TouchableOpacity
          style={[
            styles.sendButton,
            (!textoInput.trim() || enviando) && styles.sendButtonDisabled,
          ]}
          onPress={() => manejarEnviar()}
          disabled={!textoInput.trim() || enviando}
          activeOpacity={0.8}
        >
          {enviando ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="send" size={17} color="#ffffff" style={{ marginLeft: 2 }} />
          )}
        </TouchableOpacity>
      </View>

      {/* Modal 1: Información de Alcance y Responsabilidad Médica */}
      <Modal
        visible={modalInfoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalInfoVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalInfoVisible(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconWrap}>
                <Feather name="shield" size={20} color="#0047a6" />
              </View>
              <Text style={styles.modalTitle}>Alcance del Asistente</Text>
            </View>

            <ScrollView style={styles.modalBodyScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.modalParagraph}>
                El <Text style={{ fontWeight: '700' }}>Asistente Clínico Milán</Text> opera mediante el modelo de alta capacidad{' '}
                <Text style={{ fontWeight: '700' }}>GPT-OSS 120B (Groq LPU)</Text> y ha sido configurado bajo estrictas directrices éticas:
              </Text>

              <View style={styles.bulletItem}>
                <Ionicons name="checkmark-circle" size={16} color="#059669" style={{ marginTop: 2, marginRight: 8 }} />
                <Text style={styles.bulletItemText}>
                  <Text style={{ fontWeight: '700' }}>Enfoque clínico exclusivo:</Text> Atiende solo preguntas de salud, triaje orientativo, síntomas y servicios de Clínica Médica Milán.
                </Text>
              </View>

              <View style={styles.bulletItem}>
                <Ionicons name="close-circle" size={16} color="#dc2626" style={{ marginTop: 2, marginRight: 8 }} />
                <Text style={styles.bulletItemText}>
                  <Text style={{ fontWeight: '700' }}>Temas no autorizados:</Text> No responderá consultas ajenas a la medicina (programación, entretenimiento, política, etc.).
                </Text>
              </View>

              <View style={styles.bulletItem}>
                <Ionicons name="alert-circle" size={16} color="#d97706" style={{ marginTop: 2, marginRight: 8 }} />
                <Text style={styles.bulletItemText}>
                  <Text style={{ fontWeight: '700' }}>Aviso importante:</Text> Las respuestas son informativas y de apoyo; no reemplazan el diagnóstico ni la receta de un médico colegiado.
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setModalInfoVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal 2: Instrucciones de Clave API de Groq */}
      <Modal
        visible={modalKeyAyudaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalKeyAyudaVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalKeyAyudaVisible(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconWrap, { backgroundColor: '#fef3c7' }]}>
                <MaterialCommunityIcons name="key" size={20} color="#b45309" />
              </View>
              <Text style={styles.modalTitle}>Configurar Clave Groq</Text>
            </View>

            <ScrollView style={styles.modalBodyScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.modalParagraph}>
                Para habilitar las respuestas del Asistente IA necesitas ingresar tu clave API de Groq Cloud:
              </Text>

              <Text style={styles.stepTitle}>1. Obtén tu clave gratuita en Groq:</Text>
              <Text style={styles.stepSubtitle}>
                Inicia sesión en console.groq.com/keys y copia tu API Key (empieza con "gsk_...").
              </Text>

              <Text style={styles.stepTitle}>2. Pégala en tu archivo .env:</Text>
              <View style={styles.codeSnippetBox}>
                <Text style={styles.codeSnippetText}>
                  EXPO_PUBLIC_GROQ_API_KEY=gsk_tu_clave_aqui
                </Text>
              </View>

              <Text style={styles.stepTitle}>3. Reinicia la app:</Text>
              <Text style={styles.stepSubtitle}>
                Guarda el archivo y reinicia Metro (presionando "r" en la consola) para cargar la nueva variable.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setModalKeyAyudaVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal 3: Historial de Consultas Médicas */}
      <Modal
        visible={modalHistorialVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalHistorialVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalHistorialVisible(false)}
        >
          <View style={styles.modalCardWide} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconWrap}>
                <Feather name="clock" size={18} color="#0047a6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Historial de Consultas</Text>
                <Text style={styles.modalSubtitle}>Consultas anteriores archivadas en este móvil</Text>
              </View>
              {historialSesiones.length > 0 && (
                <TouchableOpacity
                  style={styles.clearAllBtn}
                  onPress={handleBorrarTodoHistorial}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Feather name="trash-2" size={16} color="#dc2626" />
                </TouchableOpacity>
              )}
            </View>

            {historialSesiones.length === 0 ? (
              <View style={styles.emptyHistorialBox}>
                <MaterialCommunityIcons name="chat-outline" size={42} color="#94a3b8" />
                <Text style={styles.emptyHistorialTitle}>No hay consultas archivadas</Text>
                <Text style={styles.emptyHistorialSub}>
                  Cuando toques el botón "Nueva" en el chat, tu conversación actual se guardará automáticamente aquí para que puedas revisarla en cualquier momento.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.historialListScroll} showsVerticalScrollIndicator={false}>
                {historialSesiones.map((sesion) => (
                  <View key={sesion.id} style={styles.sesionCard}>
                    <TouchableOpacity
                      style={styles.sesionCardMain}
                      activeOpacity={0.7}
                      onPress={() => handleCargarSesion(sesion)}
                    >
                      <View style={styles.sesionCardTop}>
                        <View style={styles.sesionBadge}>
                          <Feather name="message-circle" size={10} color="#0047a6" />
                          <Text style={styles.sesionBadgeText}>{sesion.totalMensajes || sesion.mensajes?.length || 0} msgs</Text>
                        </View>
                        <Text style={styles.sesionFecha}>{sesion.fecha}</Text>
                      </View>
                      <Text style={styles.sesionTitulo} numberOfLines={2}>
                        {sesion.titulo}
                      </Text>
                      <Text style={styles.sesionPreviewAction}>Toca para abrir esta consulta →</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sesionDeleteBtn}
                      onPress={() => handleEliminarSesion(sesion.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Feather name="trash" size={14} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setModalHistorialVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  /* Status Strip Sub-Header */
  assistantStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  statusBadgeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1fae5',
    flexShrink: 0,
  },
  onlineDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
    backgroundColor: '#10b981',
    marginRight: 5,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  statusActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  statusIconBtn: {
    width: 27,
    height: 27,
    borderRadius: 7,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 7,
    paddingVertical: 4.5,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 3.5,
    flexShrink: 0,
  },
  statusActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0047a6',
  },
  statusActionBtnBubbleActive: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  statusActionTextBubbleActive: {
    color: '#0284c7',
    fontWeight: '700',
  },
  bubbleStatusDotActive: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#0284c7',
  },
  statusActionBtnNueva: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  statusActionTextNueva: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },

  /* Warning Banner API Key */
  apiKeyWarningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fffbeb',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#fef3c7',
  },
  apiKeyWarningLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  apiKeyWarningTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#92400e',
  },
  apiKeyWarningSub: {
    fontSize: 11,
    color: '#b45309',
    marginTop: 1,
  },

  /* Messages List */
  messagesList: {
    flex: 1,
  },
  messagesListContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },

  /* User Message */
  userMessageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  userBubbleContainer: {
    alignItems: 'flex-end',
    maxWidth: '80%',
  },
  userBubble: {
    backgroundColor: '#0047a6',
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  userMessageText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#ffffff',
    fontWeight: '500',
  },
  messageTimestampUser: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 4,
    marginRight: 4,
  },
  userAvatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  userAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0047a6',
  },

  /* IA Message */
  iaMessageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 18,
    alignItems: 'flex-start',
  },
  iaAvatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: '#dbeafe',
  },
  iaAvatarCircleError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  iaBubbleContainer: {
    alignItems: 'flex-start',
    maxWidth: '85%',
  },
  iaBubble: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderTopLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  iaBubbleError: {
    backgroundColor: '#fff5f5',
    borderColor: '#fed7d7',
  },
  iaBubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  iaSenderName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0047a6',
  },
  actionIconBtn: {
    padding: 3,
  },
  iaBubbleBody: {
    marginBottom: 8,
  },
  bubbleParagraph: {
    fontSize: 13.5,
    lineHeight: 21,
    color: '#1e293b',
  },
  bubbleBulletItem: {
    paddingLeft: 4,
  },
  bubbleBoldText: {
    fontWeight: '700',
    color: '#0f172a',
  },
  disclaimerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  disclaimerPillText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '500',
    flex: 1,
  },
  messageTimestampIA: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 4,
    marginLeft: 4,
  },

  /* Typing Indicator */
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iaAvatarCircleTyping: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  typingBubble: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderTopLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  typingText: {
    fontSize: 12,
    color: '#64748b',
    fontStyle: 'italic',
  },

  /* Suggestions */
  suggestionsContainer: {
    backgroundColor: '#ffffff',
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  suggestionsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginHorizontal: 16,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  suggestionsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  suggestionChipText: {
    fontSize: 12,
    color: '#0047a6',
    fontWeight: '600',
  },

  /* Input Bar */
  inputBarContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: '#0f172a',
    maxHeight: 110,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  sendButtonDisabled: {
    backgroundColor: '#cbd5e1',
    elevation: 0,
    shadowOpacity: 0,
  },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 20,
    maxHeight: '80%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalBodyScroll: {
    marginBottom: 16,
  },
  modalParagraph: {
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
    marginBottom: 12,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  bulletItemText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#334155',
    flex: 1,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 8,
    marginBottom: 2,
  },
  stepSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
  },
  codeSnippetBox: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 10,
    marginVertical: 6,
  },
  codeSnippetText: {
    fontSize: 11.5,
    color: '#38bdf8',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  modalCloseBtn: {
    backgroundColor: '#0047a6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* Historial Styles */
  historialCountPill: {
    backgroundColor: '#0047a6',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 2,
  },
  historialCountText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
  },
  modalCardWide: {
    backgroundColor: '#ffffff',
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    padding: 18,
    maxHeight: '82%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  modalSubtitle: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  clearAllBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
  },
  emptyHistorialBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  emptyHistorialTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    marginTop: 10,
    marginBottom: 4,
  },
  emptyHistorialSub: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
  },
  historialListScroll: {
    maxHeight: 380,
    marginBottom: 14,
  },
  sesionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    padding: 12,
  },
  sesionCardMain: {
    flex: 1,
    marginRight: 8,
  },
  sesionCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  sesionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  sesionBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0047a6',
  },
  sesionFecha: {
    fontSize: 10,
    color: '#94a3b8',
  },
  sesionTitulo: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 18,
    marginBottom: 4,
  },
  sesionPreviewAction: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0047a6',
  },
  sesionDeleteBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
});
