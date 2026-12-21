import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import UsuarioFormModal from './UsuarioFormModal';

const formatearFecha = (fecha) => {
  if (!fecha) return 'No registrada';
  try {
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return fecha;
    return d.toLocaleDateString('es-NI', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return fecha;
  }
};

const formatearFechaHora = (fecha) => {
  if (!fecha) return 'No registrada';
  try {
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return fecha;
    return d.toLocaleDateString('es-NI', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return fecha;
  }
};

function DatoFila({ icono, etiqueta, valor, isMCI = false, colorIcono = '#0047a6' }) {
  return (
    <View style={styles.datoFila}>
      <View style={styles.datoIconoContainer}>
        {isMCI ? (
          <MaterialCommunityIcons name={icono} size={16} color={colorIcono} />
        ) : (
          <Feather name={icono} size={16} color={colorIcono} />
        )}
      </View>
      <View style={styles.datoTextContainer}>
        <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
        <Text style={styles.datoValor}>{valor || 'No registrado'}</Text>
      </View>
    </View>
  );
}

export default function UsuarioDetalleModal({ usuario, visible, onClose, onStateChanged }) {
  const insets = useSafeAreaInsets();

  const [procesando, setProcesando] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  if (!usuario && !visible) return null;

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'U';
  };

  const obtenerNombreRol = () => {
    if (!usuario?.roles) return "Sin rol";
    if (Array.isArray(usuario.roles)) return usuario.roles[0]?.nombre || "Sin rol";
    return usuario.roles.nombre || "Sin rol";
  };

  const toggleEstado = async () => {
    if (!usuario) return;

    const nuevoEstado = !usuario.activo;

    Alert.alert(
      "Confirmar Cambio de Estado",
      `¿Deseas ${nuevoEstado ? 'activar' : 'desactivar'} el acceso para ${usuario.nombres} ${usuario.apellidos}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: nuevoEstado ? "Sí, Activar" : "Sí, Desactivar",
          style: nuevoEstado ? "default" : "destructive",
          onPress: async () => {
            try {
              setProcesando(true);
              const { error } = await supabase
                .from('usuarios')
                .update({ activo: nuevoEstado, updated_at: new Date().toISOString() })
                .eq('id_usuario', usuario.id_usuario);

              if (error) throw error;

              if (onStateChanged) onStateChanged();
              Alert.alert("Éxito", `Usuario ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`);
            } catch (error) {
              console.error("Error actualizando estado:", error);
              Alert.alert("Error", "No se pudo actualizar el estado del usuario.");
            } finally {
              setProcesando(false);
            }
          }
        }
      ]
    );
  };

  const rolNombre = obtenerNombreRol();
  const esActivo = usuario?.activo !== false;
  const nombreCompleto = `${usuario?.nombres || ''} ${usuario?.apellidos || ''}`.trim() || 'Usuario';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.screenContainer}>
        <RNStatusBar barStyle="light-content" translucent />

        {/* Header Clínico Unificado (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="x" size={20} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.headerBadge}>
              <MaterialCommunityIcons name="badge-account-outline" size={12} color="#bae6fd" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>PERSONAL DEL SISTEMA</Text>
            </View>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Detalle de Usuario
            </Text>
          </View>

          <View style={{ width: 38 }} />
        </View>

        {usuario ? (
          <View style={styles.bodyWrapper}>
            <ScrollView
              style={styles.content}
              contentContainerStyle={[
                styles.scrollInner,
                { paddingBottom: 20 + Math.max(insets.bottom, 10) },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Tarjeta de Perfil del Usuario */}
              <View style={styles.profileCard}>
                <View style={styles.profileTop}>
                  <View style={styles.avatarWrapper}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {obtenerIniciales(usuario.nombres, usuario.apellidos)}
                      </Text>
                    </View>
                    <View style={[styles.statusDotCorner, { backgroundColor: esActivo ? '#10b981' : '#ef4444' }]} />
                  </View>

                  <View style={styles.profileInfo}>
                    <Text style={styles.profileName}>{nombreCompleto}</Text>

                    <View style={styles.badgesRow}>
                      <View style={styles.roleBadge}>
                        <MaterialCommunityIcons name="shield-check-outline" size={12} color="#0047a6" style={{ marginRight: 4 }} />
                        <Text style={styles.roleBadgeText}>{rolNombre}</Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          esActivo ? styles.badgeSuccess : styles.badgeDanger
                        ]}
                      >
                        <Feather
                          name={esActivo ? 'check-circle' : 'slash'}
                          size={12}
                          color={esActivo ? '#059669' : '#dc2626'}
                          style={{ marginRight: 4 }}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: esActivo ? '#059669' : '#dc2626' }
                          ]}
                        >
                          {esActivo ? 'Activo' : 'Inactivo'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* Información de Cuenta */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconCircle}>
                    <Feather name="info" size={15} color="#0047a6" />
                  </View>
                  <Text style={styles.sectionTitle}>Información de Cuenta</Text>
                </View>

                <DatoFila
                  icono="user"
                  etiqueta="Nombres y Apellidos"
                  valor={nombreCompleto}
                />
                <DatoFila
                  icono="shield"
                  etiqueta="Rol Asignado"
                  valor={rolNombre}
                />
                <DatoFila
                  icono="phone"
                  etiqueta="Teléfono de Contacto"
                  valor={usuario.telefono || 'Sin teléfono registrado'}
                />
                <DatoFila
                  icono="calendar"
                  etiqueta="Fecha de Registro"
                  valor={formatearFecha(usuario.created_at)}
                />
                <DatoFila
                  icono="clock"
                  etiqueta="Última Actualización"
                  valor={formatearFechaHora(usuario.updated_at || usuario.created_at)}
                />
              </View>

              {/* Permisos y Descripción del Rol */}
              {usuario.roles?.descripcion ? (
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionIconCircle}>
                      <MaterialCommunityIcons name="lock-check-outline" size={16} color="#0047a6" />
                    </View>
                    <Text style={styles.sectionTitle}>Alcance del Rol</Text>
                  </View>
                  <Text style={styles.roleDescText}>{usuario.roles.descripcion}</Text>
                </View>
              ) : null}

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Barra de Acciones Inferior (con safe area) */}
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
              <TouchableOpacity
                style={styles.btnEditar}
                onPress={() => setFormVisible(true)}
                activeOpacity={0.8}
              >
                <Feather name="edit-2" size={16} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.btnEditarText}>Editar Usuario</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.btnEstado,
                  esActivo ? styles.btnDesactivar : styles.btnActivar
                ]}
                onPress={toggleEstado}
                disabled={procesando}
                activeOpacity={0.8}
              >
                {procesando ? (
                  <ActivityIndicator size="small" color={esActivo ? '#dc2626' : '#059669'} />
                ) : (
                  <>
                    <Feather
                      name={esActivo ? "user-x" : "user-check"}
                      size={16}
                      color={esActivo ? '#dc2626' : '#059669'}
                      style={{ marginRight: 6 }}
                    />
                    <Text
                      style={[
                        styles.btnEstadoText,
                        { color: esActivo ? '#dc2626' : '#059669' }
                      ]}
                    >
                      {esActivo ? "Desactivar" : "Activar"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* Modal de Edición de Usuario */}
        <UsuarioFormModal
          visible={formVisible}
          usuario={usuario}
          onClose={() => setFormVisible(false)}
          onSaved={() => {
            if (onStateChanged) onStateChanged();
            setFormVisible(false);
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  bodyWrapper: {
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

  // Perfil
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0047a6',
  },
  statusDotCorner: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0047a6',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  badgeDanger: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Sección de datos
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
  datoFila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  datoIconoContainer: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  datoTextContainer: {
    flex: 1,
  },
  datoEtiqueta: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 2,
  },
  datoValor: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '600',
  },
  roleDescText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },

  // Footer Acciones (sin paddingBottom fijo; viene de insets)
  footer: {
    flexDirection: 'row',
    gap: 10,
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
  btnEditar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnEditarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },
  btnEstado: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
  },
  btnActivar: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  btnDesactivar: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  btnEstadoText: {
    fontSize: 13,
    fontWeight: '700',
  },
});