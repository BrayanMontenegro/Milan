import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Modal,
  FlatList,
} from '@web/primitives';
import { StatusBar } from '@web/status-bar';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { useSafeAreaInsets } from '@web/safe-area';
import { supabase } from '../../database/supabase';

export default function AtenderConsultaScreen({ route, navigation }) {
  const { id_cita } = route.params;
  const insets = useSafeAreaInsets();

  const [cita, setCita] = useState(null);
  const [signosVitales, setSignosVitales] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  // Formulario Clínico de Consulta
  const [formulario, setFormulario] = useState({
    motivo_consulta: '',
    sintomas: '',
    diagnostico: '',
    tratamiento: '',
    indicaciones: '',
    observaciones: '',
  });

  // Catálogo de procedimientos del especialista y seleccionados en esta consulta
  const [catalogoProcedimientos, setCatalogoProcedimientos] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [procedimientosSeleccionados, setProcedimientosSeleccionados] = useState([]);

  // Modal para seleccionar procedimiento
  const [modalSelectorVisible, setModalSelectorVisible] = useState(false);
  const [busquedaProcedimiento, setBusquedaProcedimiento] = useState('');

  useEffect(() => {
    cargarInformacion();
  }, [id_cita]);

  const cargarInformacion = async () => {
    try {
      setCargando(true);
      // 1. Cargar Cita con Paciente y Especialista
      const { data: citaData, error: citaError } = await supabase
        .from('citas')
        .select(`
          id_cita,
          id_paciente,
          id_especialista,
          fecha_cita,
          hora_inicio,
          hora_fin,
          motivo,
          estado,
          observaciones,
          tipo_consulta,
          pacientes (
            id_paciente,
            nombres,
            apellidos,
            codigo_expediente,
            telefono
          ),
          especialistas (
            id_especialista,
            nombres,
            apellidos,
            especialidades (
              nombre
            )
          )
        `)
        .eq('id_cita', id_cita)
        .single();

      if (citaError) throw citaError;
      setCita(citaData);

      // 2. Cargar Signos Vitales más recientes del paciente
      const { data: signosData, error: signosError } = await supabase
        .from('registros_enfermeria')
        .select('*')
        .eq('id_paciente', citaData.id_paciente)
        .order('fecha_registro', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!signosError && signosData) {
        setSignosVitales(signosData);
      }

      setFormulario((prev) => ({
        ...prev,
        motivo_consulta: citaData.motivo || '',
      }));

      // 3. Cargar catálogo de procedimientos activos del especialista de esta cita
      if (citaData.id_especialista) {
        await cargarCatalogoEspecialista(citaData.id_especialista);
      }
    } catch (error) {
      console.error('Error al cargar datos de consulta:', error);
      Alert.alert('Error', 'No se pudo cargar la información de la consulta médica.');
      navigation.goBack();
    } finally {
      setCargando(false);
    }
  };

  const cargarCatalogoEspecialista = async (idEspecialista) => {
    try {
      setCargandoCatalogo(true);
      const { data, error } = await supabase
        .from('procedimientos_especialistas')
        .select(`
          id_procedimiento_especialista,
          id_especialista,
          nombre,
          descripcion,
          precio,
          activo
        `)
        .eq('id_especialista', idEspecialista)
        .eq('activo', true)
        .order('nombre', { ascending: true });

      if (error) {
        console.error('Error cargando procedimientos_especialistas:', error);
        return;
      }

      setCatalogoProcedimientos(data || []);
    } catch (err) {
      console.error('Error en cargarCatalogoEspecialista:', err);
    } finally {
      setCargandoCatalogo(false);
    }
  };

  // Cálculo del IMC
  const calculoIMC = useMemo(() => {
    if (!signosVitales?.peso || !signosVitales?.talla) return null;
    const p = parseFloat(signosVitales.peso);
    const t = parseFloat(signosVitales.talla);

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
  }, [signosVitales?.peso, signosVitales?.talla]);

  // ========================================================
  // LÓGICA DE PROCEDIMIENTOS REALIZADOS
  // ========================================================

  // Validación: solo se puede seleccionar 1 vez el procedimiento del catálogo
  const handleSeleccionarProcedimiento = (proc) => {
    const yaExiste = procedimientosSeleccionados.some(
      (p) => p.id_procedimiento_especialista === proc.id_procedimiento_especialista
    );

    if (yaExiste) {
      Alert.alert(
        'Procedimiento ya seleccionado',
        'Este procedimiento ya se encuentra agregado en la lista. Si deseas registrar más unidades, puedes modificar la cantidad en la tarjeta del procedimiento.'
      );
      return;
    }

    setProcedimientosSeleccionados((prev) => [
      ...prev,
      {
        id_procedimiento_especialista: proc.id_procedimiento_especialista,
        nombre: proc.nombre,
        descripcion: proc.descripcion || '',
        precio_unitario: Number(proc.precio) || 0,
        cantidad: 1,
        observaciones: '',
      },
    ]);

    setModalSelectorVisible(false);
    setBusquedaProcedimiento('');
  };

  // Modificar cantidad (1, 2, 3...)
  const handleCambiarCantidad = (idProcedimientoEspecialista, delta) => {
    setProcedimientosSeleccionados((prev) =>
      prev.map((item) => {
        if (item.id_procedimiento_especialista === idProcedimientoEspecialista) {
          const nuevaCantidad = Math.max(1, (Number(item.cantidad) || 1) + delta);
          return { ...item, cantidad: nuevaCantidad };
        }
        return item;
      })
    );
  };

  // Modificar observaciones específicas del procedimiento
  const handleCambiarObservaciones = (idProcedimientoEspecialista, obs) => {
    setProcedimientosSeleccionados((prev) =>
      prev.map((item) => {
        if (item.id_procedimiento_especialista === idProcedimientoEspecialista) {
          return { ...item, observaciones: obs };
        }
        return item;
      })
    );
  };

  // Quitar procedimiento de la consulta
  const handleEliminarProcedimiento = (idProcedimientoEspecialista) => {
    setProcedimientosSeleccionados((prev) =>
      prev.filter((p) => p.id_procedimiento_especialista !== idProcedimientoEspecialista)
    );
  };

  // Total acumulado de procedimientos
  const totalProcedimientosCaja = useMemo(() => {
    return procedimientosSeleccionados.reduce((acc, item) => {
      const cant = Number(item.cantidad) || 1;
      const unit = Number(item.precio_unitario) || 0;
      return acc + cant * unit;
    }, 0);
  }, [procedimientosSeleccionados]);

  // Filtrado de procedimientos en el modal selector
  const catalogoFiltradoModal = useMemo(() => {
    if (!busquedaProcedimiento.trim()) return catalogoProcedimientos;
    const q = busquedaProcedimiento.toLowerCase().trim();
    return catalogoProcedimientos.filter(
      (p) =>
        (p.nombre && p.nombre.toLowerCase().includes(q)) ||
        (p.descripcion && p.descripcion.toLowerCase().includes(q))
    );
  }, [catalogoProcedimientos, busquedaProcedimiento]);

  // ========================================================
  // GUARDAR CONSULTA MÉDICA Y PROCEDIMIENTOS REALIZADOS
  // ========================================================
  const guardarConsulta = async () => {
    if (!formulario.motivo_consulta.trim()) {
      Alert.alert('Atención', 'El motivo de consulta médica es obligatorio.');
      return;
    }

    try {
      setGuardando(true);

      // 1. Insertar registro de consulta médica
      const { data: consultaData, error: consultaError } = await supabase
        .from('consultas')
        .insert({
          id_paciente: cita.id_paciente,
          id_especialista: cita.id_especialista,
          id_cita: cita.id_cita,
          motivo_consulta: formulario.motivo_consulta.trim(),
          sintomas: formulario.sintomas.trim() || null,
          diagnostico: formulario.diagnostico.trim() || null,
          tratamiento: formulario.tratamiento.trim() || null,
          indicaciones: formulario.indicaciones.trim() || null,
          observaciones: formulario.observaciones.trim() || null,
        })
        .select('id_consulta')
        .single();

      if (consultaError) throw consultaError;

      // 2. Insertar procedimientos realizados en procedimiento_consulta
      // ⚠️ NOTA: NO enviamos "subtotal" porque es columna generada
      //    (GENERATED ALWAYS AS (cantidad * precio_unitario) STORED)
      if (procedimientosSeleccionados.length > 0) {
        const registrosProcedimientos = procedimientosSeleccionados.map((item) => {
          const cant = parseInt(item.cantidad, 10) || 1;
          const precio = Number(item.precio_unitario) || 0;
          return {
            id_consulta: consultaData.id_consulta,
            id_procedimiento_especialista: item.id_procedimiento_especialista,
            nombre: item.nombre,
            descripcion: item.descripcion?.trim() || null,
            observaciones: item.observaciones?.trim() || null,
            cantidad: cant,
            precio_unitario: precio,
            // ❌ subtotal: NO se envía — la BD lo calcula automáticamente
          };
        });

        const { error: procError } = await supabase
          .from('procedimientos_consulta')
          .insert(registrosProcedimientos);

        if (procError) throw procError;
      }

      // 3. Actualizar estado de la cita a ATENDIDA
      const { error: citaError } = await supabase
        .from('citas')
        .update({
          estado: 'ATENDIDA',
          updated_at: new Date().toISOString(),
        })
        .eq('id_cita', id_cita);

      if (citaError) throw citaError;

      const mensajeExito =
        procedimientosSeleccionados.length > 0
          ? `La consulta médica fue registrada con éxito junto con ${procedimientosSeleccionados.length} procedimiento(s) realizado(s). El cobro por C$ ${totalProcedimientosCaja.toLocaleString('es-NI')} ya se encuentra disponible en Recepción/Caja.`
          : 'La consulta médica ha sido registrada con éxito y la cita ha quedado como atendida.';

      Alert.alert('Consulta Finalizada', mensajeExito, [
        { text: 'Continuar', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error('Error al guardar consulta:', error);
      Alert.alert('Error', error?.message || 'Ocurrió un error al guardar la consulta médica.');
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
        <StatusBar style="light" backgroundColor="#0047a6" />
        <ActivityIndicator size="large" color="#0047a6" />
        <Text style={styles.loadingText}>Cargando expediente e historial del paciente...</Text>
      </View>
    );
  }

  if (!cita) return null;

  const paciente = cita.pacientes || {};
  const doctor = cita.especialistas || {};
  const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
  const nombreDoctor = `${doctor.nombres || ''} ${doctor.apellidos || ''}`.trim() || 'Médico';
  const especialidadDoctor = doctor.especialidades?.nombre || 'Consulta General';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* Cabecera Azul Clínica con Safe Area aplicado */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Feather name="arrow-left" size={22} color="#ffffff" />
        </TouchableOpacity>

        <View style={styles.headerTitleBox}>
          <Text style={styles.headerSubtitle}>ATENCIÓN MÉDICA</Text>
          <Text style={styles.headerTitle}>Atender Consulta</Text>
        </View>

        <TouchableOpacity
          style={[styles.headerSaveButton, guardando && styles.buttonDisabled]}
          onPress={guardarConsulta}
          disabled={guardando}
          activeOpacity={0.8}
        >
          {guardando ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Feather name="check" size={15} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.headerSaveButtonText}>Finalizar</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Tarjeta Informativa del Paciente */}
        <View style={styles.card}>
          <View style={styles.patientRow}>
            <View style={styles.avatarCircle}>
              <Feather name="user" size={20} color="#0047a6" />
            </View>
            <View style={styles.patientInfo}>
              <Text style={styles.patientName}>{nombrePaciente}</Text>
              <View style={styles.metaBadgeRow}>
                {paciente.codigo_expediente ? (
                  <View style={styles.expBadge}>
                    <Feather name="folder" size={10} color="#475569" style={{ marginRight: 3 }} />
                    <Text style={styles.expBadgeText}>Exp: {paciente.codigo_expediente}</Text>
                  </View>
                ) : null}
                <View style={styles.doctorBadge}>
                  <FontAwesome5 name="user-md" size={10} color="#0047a6" style={{ marginRight: 4 }} />
                  <Text style={styles.doctorBadgeText}>
                    Dr/a. {nombreDoctor} • {especialidadDoctor}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Tarjeta de Signos Vitales de Enfermería */}
        <View style={styles.card}>
          <View style={styles.cardSectionHeader}>
            <MaterialCommunityIcons name="heart-pulse" size={18} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.cardSectionTitle}>Signos Vitales Tomados</Text>
          </View>

          {signosVitales ? (
            <>
              <View style={styles.vitalsGrid}>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Presión Arterial</Text>
                  <Text style={styles.vitalValue}>{signosVitales.presion_arterial || '--'}</Text>
                </View>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Frec. Cardíaca</Text>
                  <Text style={styles.vitalValue}>
                    {signosVitales.frecuencia_cardiaca ? `${signosVitales.frecuencia_cardiaca} lpm` : '--'}
                  </Text>
                </View>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Temperatura</Text>
                  <Text style={styles.vitalValue}>
                    {signosVitales.temperatura ? `${signosVitales.temperatura} °C` : '--'}
                  </Text>
                </View>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Peso</Text>
                  <Text style={styles.vitalValue}>
                    {signosVitales.peso ? `${signosVitales.peso} kg` : '--'}
                  </Text>
                </View>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Talla</Text>
                  <Text style={styles.vitalValue}>
                    {signosVitales.talla ? `${signosVitales.talla} m` : '--'}
                  </Text>
                </View>
                <View style={styles.vitalItem}>
                  <Text style={styles.vitalLabel}>Saturación SpO2</Text>
                  <Text style={styles.vitalValue}>
                    {signosVitales.saturacion_oxigeno ? `${signosVitales.saturacion_oxigeno} %` : '--'}
                  </Text>
                </View>
              </View>

              {calculoIMC && (
                <View style={[styles.imcBadge, { backgroundColor: calculoIMC.bg, borderColor: calculoIMC.color }]}>
                  <MaterialCommunityIcons
                    name="scale-bathroom"
                    size={16}
                    color={calculoIMC.color}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.imcText, { color: calculoIMC.color }]}>
                    IMC: {calculoIMC.valor} kg/m² • {calculoIMC.estado}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.noVitalsBox}>
              <Feather name="info" size={15} color="#94a3b8" style={{ marginRight: 6 }} />
              <Text style={styles.noVitalsText}>No hay registro previo de signos vitales para esta cita.</Text>
            </View>
          )}
        </View>

        {/* ========================================================
            SECCIÓN DESTACADA: PROCEDIMIENTOS REALIZADOS
            ======================================================== */}
        <View style={[styles.card, styles.cardProcedimientos]}>
          <View style={styles.cardSectionHeaderBetween}>
            <View style={styles.procHeaderLeft}>
              <MaterialCommunityIcons name="needle" size={20} color="#0047a6" style={{ marginRight: 6 }} />
              <View style={styles.procHeaderTextBox}>
                <Text style={styles.cardSectionTitle} numberOfLines={2}>
                  Procedimientos Realizados
                </Text>
                <Text style={styles.cardSectionSubtitle} numberOfLines={2}>
                  Selecciona los procedimientos efectuados por el especialista
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.btnAgregarProcedimiento}
              onPress={() => setModalSelectorVisible(true)}
              activeOpacity={0.8}
            >
              <Feather name="plus" size={15} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.btnAgregarProcedimientoText}>Agregar</Text>
            </TouchableOpacity>
          </View>

          {/* Lista de procedimientos agregados a esta consulta */}
          {procedimientosSeleccionados.length === 0 ? (
            <View style={styles.emptyProcedimientosBox}>
              <MaterialCommunityIcons name="medical-bag" size={28} color="#94a3b8" />
              <Text style={styles.emptyProcedimientosTitle}>Sin procedimientos agregados</Text>
              <Text style={styles.emptyProcedimientosSubtitle}>
                Si realizaste alguna intervención o procedimiento, presiona "Agregar" para seleccionarlo de tu catálogo y cobrarlo en caja.
              </Text>
            </View>
          ) : (
            <View style={styles.listaProcedimientosWrapper}>
              {procedimientosSeleccionados.map((proc, index) => {
                const subtotalItem = (Number(proc.cantidad) || 1) * (Number(proc.precio_unitario) || 0);

                return (
                  <View key={proc.id_procedimiento_especialista || index} style={styles.itemProcedimientoCard}>
                    {/* Fila Superior: Nombre y Precio Unitario */}
                    <View style={styles.itemProcHeaderRow}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.itemProcNombre} numberOfLines={1}>
                          {proc.nombre}
                        </Text>
                        {proc.descripcion ? (
                          <Text style={styles.itemProcDescripcion} numberOfLines={1}>
                            {proc.descripcion}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.itemProcPrecioBadge}>
                        <Text style={styles.itemProcPrecioText}>
                          C$ {Number(proc.precio_unitario).toLocaleString('es-NI')} c/u
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={styles.btnEliminarProc}
                        onPress={() => handleEliminarProcedimiento(proc.id_procedimiento_especialista)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Feather name="trash-2" size={16} color="#ef4444" />
                      </TouchableOpacity>
                    </View>

                    {/* Fila Central: Control de Cantidad y Subtotal */}
                    <View style={styles.itemProcControlsRow}>
                      <View style={styles.cantidadControl}>
                        <Text style={styles.cantidadLabel}>Cantidad:</Text>
                        <TouchableOpacity
                          style={styles.btnQty}
                          onPress={() => handleCambiarCantidad(proc.id_procedimiento_especialista, -1)}
                          disabled={proc.cantidad <= 1}
                        >
                          <Feather
                            name="minus"
                            size={14}
                            color={proc.cantidad <= 1 ? '#cbd5e1' : '#0047a6'}
                          />
                        </TouchableOpacity>

                        <Text style={styles.cantidadValor}>{proc.cantidad}</Text>

                        <TouchableOpacity
                          style={styles.btnQty}
                          onPress={() => handleCambiarCantidad(proc.id_procedimiento_especialista, 1)}
                        >
                          <Feather name="plus" size={14} color="#0047a6" />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.subtotalBox}>
                        <Text style={styles.subtotalLabel}>Subtotal:</Text>
                        <Text style={styles.subtotalValor}>
                          C$ {subtotalItem.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                        </Text>
                      </View>
                    </View>

                    {/* Fila Inferior: Observaciones específicas del procedimiento */}
                    <View style={styles.itemProcObsRow}>
                      <TextInput
                        style={styles.inputProcObs}
                        placeholder="Observaciones de este procedimiento (opcional)..."
                        placeholderTextColor="#94a3b8"
                        value={proc.observaciones}
                        onChangeText={(txt) =>
                          handleCambiarObservaciones(proc.id_procedimiento_especialista, txt)
                        }
                      />
                    </View>
                  </View>
                );
              })}

              {/* Tarjeta de Resumen Total de Procedimientos */}
              <View style={styles.totalProcedimientosCard}>
                <View style={styles.totalProcedimientosRow}>
                  <Text style={styles.totalProcedimientosLabel}>
                    Total a Cobrar en Caja ({procedimientosSeleccionados.length}{' '}
                    {procedimientosSeleccionados.length === 1 ? 'procedimiento' : 'procedimientos'}):
                  </Text>
                  <Text style={styles.totalProcedimientosMonto}>
                    C$ {totalProcedimientosCaja.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                  </Text>
                </View>
                <Text style={styles.totalProcedimientosNota}>
                  * Este monto y el desglose de procedimientos se transferirán a Recepción/Caja automáticamente al finalizar la atención.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Formulario Clínico de Consulta */}
        <View style={styles.card}>
          <View style={styles.cardSectionHeader}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={18} color="#0047a6" style={{ marginRight: 6 }} />
            <Text style={styles.cardSectionTitle}>Registro Clínico</Text>
          </View>

          {/* Motivo de Consulta */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Motivo de consulta *</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Ingresar motivo principal de la consulta médica..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.motivo_consulta}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, motivo_consulta: t }))}
            />
          </View>

          {/* Síntomas */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Síntomas y Cuadro Clínico</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Describir síntomas referidos y tiempo de evolución..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.sintomas}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, sintomas: t }))}
            />
          </View>

          {/* Diagnóstico */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Diagnóstico Clínico</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Escribir diagnóstico presuntivo o definitivo..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.diagnostico}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, diagnostico: t }))}
            />
          </View>

          {/* Tratamiento / Prescripción */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Tratamiento y Prescripción Médica</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Medicamentos, dosis, frecuencia y duración..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.tratamiento}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, tratamiento: t }))}
            />
          </View>

          {/* Indicaciones */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Indicaciones al Paciente</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Cuidados generales, recomendaciones y signos de alarma..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.indicaciones}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, indicaciones: t }))}
            />
          </View>

          {/* Observaciones generales */}
          <View style={styles.formGroup}>
            <Text style={styles.fieldLabel}>Observaciones Generales</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Notas adicionales o seguimiento..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={3}
              value={formulario.observaciones}
              onChangeText={(t) => setFormulario((prev) => ({ ...prev, observaciones: t }))}
            />
          </View>
        </View>

        {/* Botón Finalizar Consulta Inferior */}
        <TouchableOpacity
          style={[styles.bottomSaveButton, guardando && styles.buttonDisabled]}
          onPress={guardarConsulta}
          disabled={guardando}
          activeOpacity={0.8}
        >
          {guardando ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Feather name="check-circle" size={18} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.bottomSaveButtonText}>
                Finalizar Consulta y Enviar a Caja
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* ========================================================
          MODAL SELECTOR DE PROCEDIMIENTOS DEL ESPECIALISTA
          Valida que sólo se pueda seleccionar 1 vez cada procedimiento
          ======================================================== */}
      <Modal
        visible={modalSelectorVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalSelectorVisible(false)}
      >
        <View style={styles.selectorModalContainer}>
          <View style={[styles.selectorModalHeader, { paddingTop: insets.top + 14 }]}>
            <TouchableOpacity
              style={styles.selectorModalCloseBtn}
              onPress={() => setModalSelectorVisible(false)}
            >
              <Feather name="x" size={22} color="#ffffff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectorModalSubtitle}>CATÁLOGO DEL ESPECIALISTA</Text>
              <Text style={styles.selectorModalTitle}>Seleccionar Procedimiento</Text>
            </View>
          </View>

          {/* Buscador */}
          <View style={styles.selectorSearchWrapper}>
            <View style={styles.selectorSearchBar}>
              <Feather name="search" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.selectorSearchInput}
                placeholder="Buscar procedimiento por nombre..."
                placeholderTextColor="#94a3b8"
                value={busquedaProcedimiento}
                onChangeText={setBusquedaProcedimiento}
              />
              {busquedaProcedimiento.length > 0 && (
                <TouchableOpacity onPress={() => setBusquedaProcedimiento('')}>
                  <Feather name="x" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Lista de procedimientos del catálogo */}
          {cargandoCatalogo ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color="#0047a6" />
              <Text style={styles.loadingText}>Cargando catálogo del especialista...</Text>
            </View>
          ) : (
            <FlatList
              data={catalogoFiltradoModal}
              keyExtractor={(item) => item.id_procedimiento_especialista}
              contentContainerStyle={[
                styles.selectorListContent,
                { paddingBottom: Math.max(insets.bottom, 24) + 24 },
              ]}
              renderItem={({ item }) => {
                // Verificar si ya está seleccionado en la consulta
                const yaSeleccionado = procedimientosSeleccionados.some(
                  (p) => p.id_procedimiento_especialista === item.id_procedimiento_especialista
                );

                return (
                  <TouchableOpacity
                    style={[
                      styles.selectorItemCard,
                      yaSeleccionado && styles.selectorItemCardDisabled,
                    ]}
                    activeOpacity={yaSeleccionado ? 1 : 0.75}
                    onPress={() => {
                      if (!yaSeleccionado) {
                        handleSeleccionarProcedimiento(item);
                      }
                    }}
                  >
                    <View style={styles.selectorItemIconCircle}>
                      <MaterialCommunityIcons
                        name="needle"
                        size={20}
                        color={yaSeleccionado ? '#94a3b8' : '#0047a6'}
                      />
                    </View>

                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text
                        style={[
                          styles.selectorItemNombre,
                          yaSeleccionado && styles.selectorItemNombreDisabled,
                        ]}
                        numberOfLines={1}
                      >
                        {item.nombre}
                      </Text>
                      {item.descripcion ? (
                        <Text
                          style={[
                            styles.selectorItemDesc,
                            yaSeleccionado && styles.selectorItemDescDisabled,
                          ]}
                          numberOfLines={2}
                        >
                          {item.descripcion}
                        </Text>
                      ) : null}
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.selectorItemPrecio}>
                        C$ {Number(item.precio).toLocaleString('es-NI')}
                      </Text>
                      {yaSeleccionado ? (
                        <View style={styles.yaAgregadoBadge}>
                          <Feather name="check" size={11} color="#059669" style={{ marginRight: 3 }} />
                          <Text style={styles.yaAgregadoText}>Ya agregado</Text>
                        </View>
                      ) : (
                        <View style={styles.btnSeleccionarPill}>
                          <Text style={styles.btnSeleccionarPillText}>Seleccionar</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <MaterialCommunityIcons name="needle" size={42} color="#cbd5e1" />
                  <Text style={styles.emptyTitle}>No hay procedimientos disponibles</Text>
                  <Text style={styles.emptySubtitle}>
                    {busquedaProcedimiento
                      ? 'No hay procedimientos que coincidan con la búsqueda.'
                      : 'Este especialista aún no tiene procedimientos registrados en su catálogo. Puedes crearlos en el menú Procedimientos.'}
                  </Text>
                </View>
              }
            />
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  header: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    // ⚠️ paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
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
    fontWeight: '800',
    color: '#ffffff',
  },
  headerSaveButton: {
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  headerSaveButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  scrollContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  card: {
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
  cardSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardSectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 8,
  },
  cardSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
  },
  cardSectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
    flexShrink: 1,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  patientInfo: {
    flex: 1,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  expBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  doctorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  doctorBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  vitalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  vitalItem: {
    width: '31%',
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  vitalLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 2,
    textAlign: 'center',
  },
  vitalValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  imcBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  imcText: {
    fontSize: 12,
    fontWeight: '800',
  },
  noVitalsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
  },
  noVitalsText: {
    fontSize: 12,
    color: '#64748b',
  },
  cardProcedimientos: {
    borderLeftWidth: 4,
    borderLeftColor: '#0047a6',
  },
  // Estilos del header de procedimientos (evitan desborde del botón)
  procHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  procHeaderTextBox: {
    flex: 1,
    minWidth: 0,
  },
  btnAgregarProcedimiento: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexShrink: 0,
    marginLeft: 6,
  },
  btnAgregarProcedimientoText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyProcedimientosBox: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  emptyProcedimientosTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginTop: 6,
  },
  emptyProcedimientosSubtitle: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 3,
    lineHeight: 15,
  },
  listaProcedimientosWrapper: {
    gap: 10,
  },
  itemProcedimientoCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itemProcHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemProcNombre: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemProcDescripcion: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  itemProcPrecioBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  itemProcPrecioText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },
  btnEliminarProc: {
    padding: 4,
  },
  itemProcControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginBottom: 8,
  },
  cantidadControl: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cantidadLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginRight: 8,
  },
  btnQty: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cantidadValor: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginHorizontal: 10,
    minWidth: 16,
    textAlign: 'center',
  },
  subtotalBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  subtotalLabel: {
    fontSize: 12,
    color: '#64748b',
    marginRight: 4,
  },
  subtotalValor: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  itemProcObsRow: {},
  inputProcObs: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#0f172a',
  },
  totalProcedimientosCard: {
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    marginTop: 4,
  },
  totalProcedimientosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalProcedimientosLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065f46',
    flex: 1,
  },
  totalProcedimientosMonto: {
    fontSize: 16,
    fontWeight: '800',
    color: '#059669',
  },
  totalProcedimientosNota: {
    fontSize: 10,
    color: '#047857',
    marginTop: 4,
    lineHeight: 13,
  },
  formGroup: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 5,
  },
  textArea: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 70,
    textAlignVertical: 'top',
  },
  bottomSaveButton: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 6,
    ...Platform.select({
      ios: { shadowColor: '#0047a6', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 5 },
      android: { elevation: 3 },
    }),
  },
  bottomSaveButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },

  // Estilos del Modal Selector
  selectorModalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  selectorModalHeader: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    // ⚠️ paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 16,
  },
  selectorModalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  selectorModalSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#93c5fd',
    letterSpacing: 0.8,
  },
  selectorModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
  },
  selectorSearchWrapper: {
    padding: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  selectorSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  selectorSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
  },
  selectorListContent: {
    padding: 14,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  selectorItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  selectorItemCardDisabled: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
    opacity: 0.7,
  },
  selectorItemIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  selectorItemNombre: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  selectorItemNombreDisabled: {
    color: '#64748b',
  },
  selectorItemDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  selectorItemDescDisabled: {
    color: '#94a3b8',
  },
  selectorItemPrecio: {
    fontSize: 14,
    fontWeight: '800',
    color: '#059669',
    marginBottom: 4,
  },
  yaAgregadoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  yaAgregadoText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  btnSeleccionarPill: {
    backgroundColor: '#0047a6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  btnSeleccionarPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
});