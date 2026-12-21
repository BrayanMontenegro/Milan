import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Platform, StatusBar as RNStatusBar } from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';

export default function RegistroEnfermeriaDetalleModal({ visible, registro, onClose }) {
  const insets = useSafeAreaInsets();   // ✅ Hook #1 (SIEMPRE se llama)

  // ✅ Hook #2 (SIEMPRE se llama, ANTES del early return)
  const calculoIMC = useMemo(() => {
    if (!registro) return null;         // ← Protegemos el cálculo dentro del hook

    const p = parseFloat(registro.peso);
    const t = parseFloat(registro.talla);

    if (p > 0 && t > 0.5 && t < 2.5) {
      const imc = p / (t * t);
      const imcRedondeado = imc.toFixed(1);

      let estado = 'Normal';
      let color = '#059669';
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
  }, [registro?.peso, registro?.talla]);   // ← Deps opcionales (por si registro es null)

  // ✅ AHORA el early return va DESPUÉS de todos los hooks
  if (!registro) return null;

  const paciente = registro.pacientes || {};
  const enfermera = registro.usuarios || {};

  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return '--/--/---- --:--';
    try {
      const fecha = new Date(fechaStr);
      return fecha.toLocaleString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return fechaStr;
    }
  };

  const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
  const nombreEnfermera = `${enfermera.nombres || ''} ${enfermera.apellidos || ''}`.trim() || 'Personal de Enfermería';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.container}>
        <RNStatusBar barStyle="dark-content" translucent />

        {/* Cabecera (con safe area) */}
        <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Feather name="x" size={20} color="#64748b" />
          </TouchableOpacity>

          <View style={styles.headerTitleBox}>
            <View style={styles.headerBadge}>
              <MaterialCommunityIcons name="clipboard-check" size={12} color="#0047a6" style={{ marginRight: 4 }} />
              <Text style={styles.headerBadgeText}>HISTORIAL CLÍNICO</Text>
            </View>
            <Text style={styles.headerTitle}>Detalle del Registro</Text>
            <Text style={styles.headerSubtitle}>{formatearFecha(registro.fecha_registro)}</Text>
          </View>

          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 30 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Tarjeta Resumen de Paciente y Enfermería */}
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.avatarCircle}>
                <Feather name="user" size={18} color="#0047a6" />
              </View>
              <View style={styles.textCol}>
                <Text style={styles.label}>Paciente</Text>
                <Text style={styles.value}>{nombrePaciente}</Text>
                {paciente.codigo_expediente ? (
                  <View style={styles.expPill}>
                    <Text style={styles.expPillText}>Exp: {paciente.codigo_expediente}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.cardRow}>
              <View style={[styles.avatarCircle, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
                <MaterialCommunityIcons name="account-heart-outline" size={18} color="#059669" />
              </View>
              <View style={styles.textCol}>
                <Text style={styles.label}>Registrado por</Text>
                <Text style={styles.value}>{nombreEnfermera}</Text>
              </View>
            </View>
          </View>

          {/* Sección: Antropometría */}
          <View style={styles.sectionHeaderRow}>
            <MaterialCommunityIcons name="tape-measure" size={16} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Medidas Antropométricas</Text>
          </View>

          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Peso</Text>
              <Text style={styles.gridValue}>
                {registro.peso ? `${registro.peso} kg` : '--'}
              </Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Talla</Text>
              <Text style={styles.gridValue}>
                {registro.talla ? `${registro.talla} m` : '--'}
              </Text>
            </View>
          </View>

          {/* IMC si está disponible */}
          {calculoIMC && (
            <View style={[styles.imcBadgeContainer, { backgroundColor: calculoIMC.bg, borderColor: calculoIMC.color }]}>
              <MaterialCommunityIcons name="scale-bathroom" size={18} color={calculoIMC.color} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.imcValueText, { color: calculoIMC.color }]}>
                  IMC: {calculoIMC.valor} kg/m² • {calculoIMC.estado}
                </Text>
              </View>
            </View>
          )}

          {/* Sección: Constantes Vitales */}
          <View style={[styles.sectionHeaderRow, { marginTop: 14 }]}>
            <MaterialCommunityIcons name="heart-pulse" size={16} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Constantes Vitales</Text>
          </View>

          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Presión Arterial</Text>
              <Text style={styles.gridValue}>
                {registro.presion_arterial ? `${registro.presion_arterial} mmHg` : '--'}
              </Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Frec. Cardíaca</Text>
              <Text style={styles.gridValue}>
                {registro.frecuencia_cardiaca ? `${registro.frecuencia_cardiaca} lpm` : '--'}
              </Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Frec. Respiratoria</Text>
              <Text style={styles.gridValue}>
                {registro.frecuencia_respiratoria ? `${registro.frecuencia_respiratoria} rpm` : '--'}
              </Text>
            </View>

            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Temperatura</Text>
              <Text style={styles.gridValue}>
                {registro.temperatura ? `${registro.temperatura} °C` : '--'}
              </Text>
            </View>

            <View style={styles.gridItemFull}>
              <Text style={styles.gridLabel}>Saturación de Oxígeno (SpO2)</Text>
              <Text style={styles.gridValue}>
                {registro.saturacion_oxigeno ? `${registro.saturacion_oxigeno} %` : '--'}
              </Text>
            </View>
          </View>

          {/* Sección: Notas y Observaciones */}
          <View style={[styles.sectionHeaderRow, { marginTop: 14 }]}>
            <Feather name="file-text" size={15} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Notas y Observaciones</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.detailGroup}>
              <Text style={styles.detailLabel}>Motivo de consulta</Text>
              <Text style={styles.detailText}>{registro.motivo_consulta || 'No especificado'}</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.detailGroup}>
              <Text style={styles.detailLabel}>Observaciones de enfermería</Text>
              <Text style={styles.detailText}>{registro.observaciones || 'Sin observaciones registradas'}</Text>
            </View>
          </View>
        </ScrollView>
      </View>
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
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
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
  },
  scrollContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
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
  textCol: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  value: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 1,
  },
  expPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  expPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  gridItem: {
    width: '48%',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  gridItemFull: {
    width: '100%',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  gridLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
  },
  gridValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  imcBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  imcValueText: {
    fontSize: 13,
    fontWeight: '800',
  },
  detailGroup: {
    paddingVertical: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 14,
    color: '#1e293b',
    lineHeight: 20,
  },
});