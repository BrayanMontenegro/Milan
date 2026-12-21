import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';

const normalizarTexto = (str) => {
  if (!str) return '';
  return str
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

export default function ProcedimientoFormModal({ visible, procedimiento, onClose, onSaved }) {
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(1);
  const totalSteps = 2;

  const [consultaSeleccionada, setConsultaSeleccionada] = useState(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [idProcedimientoEspecialista, setIdProcedimientoEspecialista] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [precioUnitario, setPrecioUnitario] = useState('0');

  const [catalogo, setCatalogo] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);

  const [consultas, setConsultas] = useState([]);
  const [busquedaConsulta, setBusquedaConsulta] = useState('');
  const [cargandoConsultas, setCargandoConsultas] = useState(false);

  const [guardando, setGuardando] = useState(false);
  const [errorNombre, setErrorNombre] = useState('');

  const stepsInfo = [
    { title: 'Seleccionar Consulta Médica', sub: '¿A qué paciente y consulta se aplica el procedimiento?' },
    { title: 'Detalles y Tarifario', sub: 'Catálogo de especialista, cobro en caja e indicaciones' }
  ];

  useEffect(() => {
    if (visible) {
      cargarConsultas();
      setErrorNombre('');
      setBusquedaConsulta('');

      if (procedimiento) {
        setStep(2);
        setNombre(procedimiento.nombre || '');
        setDescripcion(procedimiento.descripcion || '');
        setObservaciones(procedimiento.observaciones || '');
        setIdProcedimientoEspecialista(procedimiento.id_procedimiento_especialista || null);
        setCantidad(procedimiento.cantidad != null ? procedimiento.cantidad : 1);
        setPrecioUnitario(procedimiento.precio_unitario != null ? String(procedimiento.precio_unitario) : '0');

        const selConsulta = procedimiento.consultas ? {
          id_consulta: procedimiento.id_consulta,
          ...procedimiento.consultas
        } : null;
        setConsultaSeleccionada(selConsulta);

        if (selConsulta?.especialistas?.id_especialista) {
          cargarCatalogoEspecialista(selConsulta.especialistas.id_especialista);
        } else {
          cargarCatalogoEspecialista(null);
        }
      } else {
        setStep(1);
        setNombre('');
        setDescripcion('');
        setObservaciones('');
        setIdProcedimientoEspecialista(null);
        setCantidad(1);
        setPrecioUnitario('0');
        setConsultaSeleccionada(null);
        setCatalogo([]);
      }
    }
  }, [visible, procedimiento]);

  const cargarConsultas = async () => {
    try {
      setCargandoConsultas(true);
      const { data, error } = await supabase
        .from('consultas')
        .select(`
          id_consulta,
          fecha_consulta,
          motivo_consulta,
          diagnostico,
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
        .order('fecha_consulta', { ascending: false });

      if (error) throw error;
      setConsultas(data || []);
    } catch (err) {
      console.error('Error al cargar consultas:', err);
    } finally {
      setCargandoConsultas(false);
    }
  };

  const cargarCatalogoEspecialista = async (idEspecialista) => {
    try {
      setCargandoCatalogo(true);
      let query = supabase
        .from('procedimientos_especialistas')
        .select('*')
        .eq('activo', true);

      if (idEspecialista) {
        query = query.eq('id_especialista', idEspecialista);
      }

      const { data, error } = await query.order('nombre', { ascending: true });
      if (error) throw error;
      setCatalogo(data || []);
    } catch (err) {
      console.error('Error al cargar catálogo de especialista:', err);
    } finally {
      setCargandoCatalogo(false);
    }
  };

  const handleSeleccionarCatalogo = (item) => {
    if (idProcedimientoEspecialista === item.id_procedimiento_especialista) {
      setIdProcedimientoEspecialista(null);
      return;
    }
    setIdProcedimientoEspecialista(item.id_procedimiento_especialista);
    setNombre(item.nombre || '');
    if (item.descripcion) {
      setDescripcion(item.descripcion);
    }
    const precio = item.precio != null ? item.precio : 0;
    setPrecioUnitario(String(precio));
    if (errorNombre) setErrorNombre('');
  };

  const numCantidad = useMemo(() => {
    const val = parseInt(cantidad, 10);
    return isNaN(val) || val < 1 ? 1 : val;
  }, [cantidad]);

  const numPrecio = useMemo(() => {
    const val = parseFloat(precioUnitario);
    return isNaN(val) || val < 0 ? 0 : val;
  }, [precioUnitario]);

  const subtotal = useMemo(() => {
    return numCantidad * numPrecio;
  }, [numCantidad, numPrecio]);

  const consultasFiltradas = useMemo(() => {
    if (!busquedaConsulta.trim()) return consultas;
    const q = normalizarTexto(busquedaConsulta);

    return consultas.filter(c => {
      const nombrePaciente = normalizarTexto(`${c.pacientes?.nombres || ''} ${c.pacientes?.apellidos || ''}`);
      const expediente = normalizarTexto(c.pacientes?.codigo_expediente || '');
      const doctor = normalizarTexto(`${c.especialistas?.nombres || ''} ${c.especialistas?.apellidos || ''}`);
      const motivo = normalizarTexto(c.motivo_consulta || '');
      const diagnostico = normalizarTexto(c.diagnostico || '');

      return (
        nombrePaciente.includes(q) ||
        expediente.includes(q) ||
        doctor.includes(q) ||
        motivo.includes(q) ||
        diagnostico.includes(q)
      );
    });
  }, [consultas, busquedaConsulta]);

  const formatearFecha = (fecha) => {
    if (!fecha) return 'Sin fecha';
    try {
      return new Date(fecha).toLocaleDateString('es-NI', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return fecha;
    }
  };

  const handleNext = () => {
    if (step === 1) {
      if (!consultaSeleccionada?.id_consulta) {
        Alert.alert('Atención', 'Selecciona una consulta médica de la lista para continuar.');
        return;
      }
      if (consultaSeleccionada.especialistas?.id_especialista) {
        cargarCatalogoEspecialista(consultaSeleccionada.especialistas.id_especialista);
      } else {
        cargarCatalogoEspecialista(null);
      }
      setStep(2);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      onClose();
    }
  };

  const handleGuardar = async () => {
    if (!consultaSeleccionada?.id_consulta) {
      Alert.alert('Atención', 'Debes seleccionar una consulta médica.');
      setStep(1);
      return;
    }

    if (!nombre.trim()) {
      setErrorNombre('El nombre del procedimiento es obligatorio.');
      Alert.alert('Atención', 'Por favor ingresa el nombre del procedimiento.');
      return;
    }

    try {
      setGuardando(true);

      const payload = {
        id_consulta: consultaSeleccionada.id_consulta,
        id_procedimiento_especialista: idProcedimientoEspecialista || null,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        observaciones: observaciones.trim() || null,
        cantidad: numCantidad,
        precio_unitario: numPrecio,
        updated_at: new Date().toISOString()
      };

      if (procedimiento?.id_procedimiento) {
        const { error } = await supabase
          .from('procedimientos_consulta')
          .update(payload)
          .eq('id_procedimiento', procedimiento.id_procedimiento);

        if (error) throw error;
        Alert.alert('Éxito', 'Procedimiento actualizado correctamente.');
      } else {
        const { error } = await supabase
          .from('procedimientos_consulta')
          .insert(payload);

        if (error) throw error;
        Alert.alert('Éxito', 'Procedimiento registrado correctamente en la base de datos.');
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      console.error('Error al guardar procedimiento:', err);
      Alert.alert('Error', err?.message || 'No se pudo guardar el procedimiento.');
    } finally {
      setGuardando(false);
    }
  };

  const renderPasoConsulta = () => (
    <View style={styles.stepContainer}>
      <View style={styles.searchCard}>
        <Feather name="search" size={17} color="#0047a6" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por paciente, expediente o diagnóstico..."
          value={busquedaConsulta}
          onChangeText={setBusquedaConsulta}
          placeholderTextColor="#94a3b8"
          returnKeyType="search"
          autoCorrect={false}
        />
        {busquedaConsulta.length > 0 && (
          <TouchableOpacity onPress={() => setBusquedaConsulta('')} style={{ padding: 4 }}>
            <Feather name="x" size={16} color="#94a3b8" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.resultsInfoRow}>
        <Text style={styles.resultsInfoText}>
          <Text style={styles.resultsInfoBold}>{consultasFiltradas.length}</Text>{' '}
          {consultasFiltradas.length === 1 ? 'consulta disponible' : 'consultas disponibles'}
        </Text>
      </View>

      {cargandoConsultas ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando consultas de pacientes...</Text>
        </View>
      ) : consultasFiltradas.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Feather name="user-x" size={26} color="#94a3b8" />
          </View>
          <Text style={styles.emptyTitle}>No se encontraron consultas</Text>
          <Text style={styles.emptySub}>
            {busquedaConsulta
              ? `No hay consultas médicas que coincidan con "${busquedaConsulta}".`
              : 'Aún no hay consultas médicas registradas para asociar procedimientos.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={consultasFiltradas}
          keyExtractor={(item) => item.id_consulta}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const isSelected = consultaSeleccionada?.id_consulta === item.id_consulta;
            const paciente = item.pacientes || {};
            const doctor = item.especialistas || {};
            const nombreCompleto = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';
            const iniciales = `${paciente.nombres?.charAt(0) || ''}${paciente.apellidos?.charAt(0) || ''}`.toUpperCase() || 'P';

            return (
              <TouchableOpacity
                style={[styles.itemCard, isSelected && styles.itemCardSelected]}
                activeOpacity={0.85}
                onPress={() => setConsultaSeleccionada(item)}
              >
                <View style={[styles.avatarCircle, isSelected && styles.avatarCircleSelected]}>
                  <Text style={[styles.avatarText, isSelected && styles.avatarTextSelected]}>
                    {iniciales}
                  </Text>
                </View>

                <View style={styles.itemInfo}>
                  <Text style={[styles.itemTitle, isSelected && styles.itemTitleSelected]} numberOfLines={1}>
                    {nombreCompleto}
                  </Text>

                  <View style={styles.itemMetaRow}>
                    <View style={[styles.expedientePill, isSelected && styles.expedientePillSelected]}>
                      <Feather name="folder" size={10} color={isSelected ? '#0047a6' : '#64748b'} style={{ marginRight: 3 }} />
                      <Text style={[styles.expedienteText, isSelected && styles.expedienteTextSelected]}>
                        {paciente.codigo_expediente || 'S/E'}
                      </Text>
                    </View>

                    <View style={styles.datePill}>
                      <Feather name="calendar" size={10} color="#64748b" style={{ marginRight: 3 }} />
                      <Text style={styles.dateText}>{formatearFecha(item.fecha_consulta)}</Text>
                    </View>
                  </View>

                  {doctor.nombres ? (
                    <Text style={styles.doctorSubText} numberOfLines={1}>
                      Dr/a. {doctor.nombres} {doctor.apellidos}
                    </Text>
                  ) : null}

                  {item.motivo_consulta ? (
                    <Text style={styles.motivoSubText} numberOfLines={1}>
                      Motivo: {item.motivo_consulta}
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                  {isSelected ? (
                    <Feather name="check" size={13} color="#ffffff" />
                  ) : (
                    <View style={styles.checkCircleInner} />
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );

  const renderPasoDetalles = () => {
    const paciente = consultaSeleccionada?.pacientes || {};
    const doctor = consultaSeleccionada?.especialistas || {};
    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Paciente';

    return (
      <ScrollView
        style={styles.stepContainer}
        contentContainerStyle={{ paddingBottom: 35 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.selectedVoucherCard}>
          <View style={styles.voucherHeaderRow}>
            <View style={styles.voucherAvatar}>
              <Feather name="user-check" size={18} color="#0047a6" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.voucherPatientName}>{nombrePaciente}</Text>
              <Text style={styles.voucherMeta}>
                Expediente: {paciente.codigo_expediente || 'Sin código'} • Consulta: {formatearFecha(consultaSeleccionada?.fecha_consulta)}
              </Text>
              {doctor.nombres ? (
                <Text style={styles.voucherDoctor} numberOfLines={1}>
                  Atendido por: Dr/a. {doctor.nombres} {doctor.apellidos}
                </Text>
              ) : null}
            </View>

            {!procedimiento && (
              <TouchableOpacity
                style={styles.btnChangePatient}
                onPress={() => setStep(1)}
                activeOpacity={0.7}
              >
                <Feather name="edit-3" size={13} color="#0047a6" style={{ marginRight: 3 }} />
                <Text style={styles.btnChangePatientText}>Cambiar</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.catalogoCard}>
          <View style={styles.catalogoHeader}>
            <View style={styles.catalogoIconCircle}>
              <MaterialCommunityIcons name="tag-multiple" size={16} color="#0047a6" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.catalogoTitle}>Catálogo y Tarifario del Especialista</Text>
              <Text style={styles.catalogoSub}>
                {doctor.nombres
                  ? `Procedimientos oficiales del Dr/a. ${doctor.nombres} con precio sugerido`
                  : 'Procedimientos activos en el tarifario de la clínica'}
              </Text>
            </View>
          </View>

          {cargandoCatalogo ? (
            <View style={{ paddingVertical: 14, alignItems: 'center' }}>
              <ActivityIndicator size="small" color="#0047a6" />
              <Text style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Cargando catálogo...</Text>
            </View>
          ) : catalogo.length > 0 ? (
            <View style={{ marginTop: 10 }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
              >
                {catalogo.map((item) => {
                  const isItemSel = idProcedimientoEspecialista === item.id_procedimiento_especialista;
                  return (
                    <TouchableOpacity
                      key={item.id_procedimiento_especialista}
                      style={[styles.catalogoChip, isItemSel && styles.catalogoChipSelected]}
                      onPress={() => handleSeleccionarCatalogo(item)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                        {isItemSel ? (
                          <Feather name="check-circle" size={13} color="#0047a6" style={{ marginRight: 5 }} />
                        ) : (
                          <Feather name="tag" size={12} color="#64748b" style={{ marginRight: 5 }} />
                        )}
                        <Text style={[styles.catalogoChipTitle, isItemSel && styles.catalogoChipTitleSelected]}>
                          {item.nombre}
                        </Text>
                      </View>
                      <View style={[styles.catalogoChipPriceBadge, isItemSel && styles.catalogoChipPriceBadgeSelected]}>
                        <Text style={[styles.catalogoChipPriceText, isItemSel && styles.catalogoChipPriceTextSelected]}>
                          C$ {Number(item.precio || 0).toLocaleString('es-NI')}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {idProcedimientoEspecialista ? (
                <View style={styles.catalogoVinculadoRow}>
                  <Feather name="link-2" size={12} color="#059669" style={{ marginRight: 5 }} />
                  <Text style={styles.catalogoVinculadoText}>
                    Vinculado al tarifario oficial. Precio sugerido aplicado.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setIdProcedimientoEspecialista(null)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Text style={styles.catalogoDesvincularText}>Modo Libre</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.catalogoVacioBox}>
              <Feather name="info" size={13} color="#94a3b8" style={{ marginRight: 6 }} />
              <Text style={styles.catalogoVacioText}>
                Este especialista aún no tiene servicios en su tarifario. Puedes ingresar el procedimiento manualmente.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.formCard}>
          <View style={styles.formSectionHeader}>
            <View style={styles.formIconCircle}>
              <MaterialCommunityIcons name="needle" size={16} color="#0047a6" />
            </View>
            <Text style={styles.formSectionTitle}>Información del Procedimiento</Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.fieldLabel}>Nombre del Procedimiento *</Text>
            <TextInput
              style={[styles.textInput, errorNombre ? styles.inputError : null]}
              placeholder="Ingresa el nombre del procedimiento médico..."
              value={nombre}
              onChangeText={(t) => {
                setNombre(t);
                if (errorNombre) setErrorNombre('');
              }}
              placeholderTextColor="#94a3b8"
            />
            {errorNombre ? (
              <Text style={styles.errorText}>{errorNombre}</Text>
            ) : null}
          </View>

          <View style={[styles.inputGroup, { marginTop: 14 }]}>
            <Text style={styles.fieldLabel}>Descripción del Procedimiento</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="Detalle técnico de la atención, técnica empleada, medicamentos o insumos aplicados..."
              value={descripcion}
              onChangeText={setDescripcion}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              placeholderTextColor="#94a3b8"
            />
          </View>

          <View style={[styles.inputGroup, { marginTop: 14 }]}>
            <Text style={styles.fieldLabel}>Observaciones Clínicas</Text>
            <TextInput
              style={[styles.textInput, styles.textArea, { height: 75 }]}
              placeholder="Evolución clínica, respuesta del paciente, indicaciones o cuidados posteriores..."
              value={observaciones}
              onChangeText={setObservaciones}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              placeholderTextColor="#94a3b8"
            />
          </View>
        </View>

        <View style={styles.billingCard}>
          <View style={styles.billingSectionHeader}>
            <View style={styles.billingIconCircle}>
              <MaterialCommunityIcons name="cash-register" size={16} color="#059669" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.billingSectionTitle}>Valores para Cobro en Caja</Text>
              <Text style={styles.billingSectionSub}>
                Recepción utilizará estos valores al cobrar al paciente
              </Text>
            </View>
          </View>

          <View style={styles.billingFieldsRow}>
            <View style={{ flex: 1.2 }}>
              <Text style={styles.fieldLabel}>Precio Unitario (C$)</Text>
              <View style={styles.priceInputWrapper}>
                <Text style={styles.currencyPrefix}>C$</Text>
                <TextInput
                  style={styles.priceInput}
                  keyboardType="numeric"
                  value={precioUnitario}
                  onChangeText={(val) => {
                    const clean = val.replace(/[^0-9.]/g, '');
                    setPrecioUnitario(clean);
                  }}
                  placeholder="0.00"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Cantidad</Text>
              <View style={styles.counterRow}>
                <TouchableOpacity
                  style={styles.counterBtn}
                  onPress={() => setCantidad(Math.max(1, numCantidad - 1))}
                  activeOpacity={0.7}
                >
                  <Feather name="minus" size={14} color="#0047a6" />
                </TouchableOpacity>

                <TextInput
                  style={styles.counterInput}
                  keyboardType="number-pad"
                  value={String(cantidad)}
                  onChangeText={(val) => {
                    const clean = val.replace(/[^0-9]/g, '');
                    setCantidad(clean);
                  }}
                />

                <TouchableOpacity
                  style={styles.counterBtn}
                  onPress={() => setCantidad(numCantidad + 1)}
                  activeOpacity={0.7}
                >
                  <Feather name="plus" size={14} color="#0047a6" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.subtotalBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subtotalBannerLabel}>Subtotal de este Procedimiento</Text>
              <Text style={styles.subtotalBannerSub}>
                {numCantidad} unidad(es) × C$ {numPrecio.toLocaleString('es-NI')}
              </Text>
            </View>
            <View style={styles.subtotalBadge}>
              <Text style={styles.subtotalBadgeText}>C$ {subtotal.toLocaleString('es-NI')}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => {
        if (!guardando) onClose();
      }}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.screenWrapper}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <RNStatusBar barStyle="light-content" translucent />

        {/* Hero Header Clínico Azul con Stepper (con safe area) */}
        <View style={[styles.heroHeader, { paddingTop: insets.top + 12 }]}>
          <View style={styles.heroGlowWide} pointerEvents="none" />
          <View style={styles.heroGlowRight} pointerEvents="none" />

          <View style={styles.heroTopBar}>
            <TouchableOpacity
              onPress={handleBack}
              disabled={guardando}
              style={styles.heroIconButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name={step > 1 && !procedimiento ? 'arrow-left' : 'x'} size={20} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.heroCenterCol}>
              <Text style={styles.heroSubtitleText}>{stepsInfo[step - 1].sub}</Text>
              <Text style={styles.heroTitleText}>{stepsInfo[step - 1].title}</Text>
            </View>

            <View style={{ width: 36 }} />
          </View>

          <View style={styles.stepperContainer}>
            {[1, 2].map((num) => {
              const isPassed = step > num;
              const isCurrent = step === num;

              return (
                <React.Fragment key={num}>
                  <View
                    style={[
                      styles.stepperDot,
                      isPassed && styles.stepperDotPassed,
                      isCurrent && styles.stepperDotCurrent
                    ]}
                  >
                    {isPassed ? (
                      <Feather name="check" size={13} color="#0047a6" />
                    ) : (
                      <Text
                        style={[
                          styles.stepperDotText,
                          isCurrent && styles.stepperDotTextCurrent
                        ]}
                      >
                        {num}
                      </Text>
                    )}
                  </View>
                  {num < 2 && (
                    <View
                      style={[
                        styles.stepperLine,
                        step > num && styles.stepperLinePassed
                      ]}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </View>

          <View style={styles.heroWaveWrapper}>
            <Svg width="100%" height={20} viewBox="0 0 400 20" preserveAspectRatio="none">
              <Path
                fill="#f8fafc"
                d="M 0,10 C 120,2 250,18 400,10 L 400,20 L 0,20 Z"
              />
            </Svg>
          </View>
        </View>

        {/* Contenido dinámico del paso */}
        <View style={styles.mainContent}>
          {step === 1 && renderPasoConsulta()}
          {step === 2 && renderPasoDetalles()}
        </View>

        {/* Footer de navegación (con safe area) */}
        <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
          <TouchableOpacity
            style={styles.footerBackBtn}
            onPress={handleBack}
            disabled={guardando}
            activeOpacity={0.8}
          >
            <Text style={styles.footerBackBtnText}>
              {step === 1 || procedimiento ? 'Cancelar' : 'Atrás'}
            </Text>
          </TouchableOpacity>

          {step === 1 ? (
            <TouchableOpacity
              style={[
                styles.footerNextBtn,
                !consultaSeleccionada && styles.footerBtnDisabled
              ]}
              onPress={handleNext}
              disabled={!consultaSeleccionada}
              activeOpacity={0.88}
            >
              <Text style={styles.footerNextBtnText}>Continuar a Detalles</Text>
              <Feather name="arrow-right" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.footerConfirmBtn, guardando && styles.footerBtnDisabled]}
              onPress={handleGuardar}
              disabled={guardando}
              activeOpacity={0.88}
            >
              {guardando ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Text style={styles.footerConfirmBtnText}>
                    {procedimiento ? 'Guardar Cambios' : 'Registrar Procedimiento'}
                  </Text>
                  <Feather name="check" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },

  /* 1. Hero Header (sin paddingTop fijo; viene de insets) */
  heroHeader: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingBottom: 0,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -25,
    left: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    top: 10,
    right: -35,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heroIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenterCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  heroSubtitleText: {
    fontSize: 11,
    color: '#bae6fd',
    fontWeight: '500',
    marginBottom: 2,
    textAlign: 'center',
  },
  heroTitleText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
    textAlign: 'center',
  },

  /* Stepper */
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 60,
    paddingBottom: 10,
  },
  stepperDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDotPassed: {
    backgroundColor: '#ffffff',
  },
  stepperDotCurrent: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  stepperDotText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  stepperDotTextCurrent: {
    color: '#0047a6',
    fontWeight: '800',
  },
  stepperLine: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    marginHorizontal: 8,
  },
  stepperLinePassed: {
    backgroundColor: '#ffffff',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 20,
    backgroundColor: '#0047a6',
  },

  /* 2. Main Content */
  mainContent: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  stepContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
  },

  /* Search Card */
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
    paddingVertical: 0,
  },
  resultsInfoRow: {
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  resultsInfoText: {
    fontSize: 12,
    color: '#64748b',
  },
  resultsInfoBold: {
    fontWeight: '800',
    color: '#0047a6',
  },

  /* Lista de Consultas */
  listContent: {
    paddingBottom: 20,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 13,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 5,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  itemCardSelected: {
    borderColor: '#0047a6',
    backgroundColor: '#f0f7ff',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  avatarCircleSelected: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  avatarText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0047a6',
  },
  avatarTextSelected: {
    color: '#ffffff',
  },
  itemInfo: {
    flex: 1,
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 3,
  },
  itemTitleSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  expedientePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expedientePillSelected: {
    backgroundColor: '#dbeafe',
  },
  expedienteText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  expedienteTextSelected: {
    color: '#0047a6',
    fontWeight: '700',
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dateText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  doctorSubText: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '600',
    marginTop: 2,
  },
  motivoSubText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleSelected: {
    backgroundColor: '#0047a6',
  },
  checkCircleInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#cbd5e1',
  },
  centerLoading: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    paddingHorizontal: 20,
  },

  /* Paso 2: Voucher y Formulario */
  selectedVoucherCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  voucherHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voucherAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voucherPatientName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  voucherMeta: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 2,
  },
  voucherDoctor: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '600',
    marginTop: 2,
  },
  btnChangePatient: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  btnChangePatientText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  formSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  formIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  formSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  inputGroup: {
    width: '100%',
  },
  fieldLabel: {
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
  textArea: {
    height: 90,
    paddingTop: 10,
    paddingBottom: 10,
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
  /* Catálogo del Especialista */
  catalogoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  catalogoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  catalogoIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  catalogoTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  catalogoSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  catalogoChip: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    minWidth: 130,
  },
  catalogoChipSelected: {
    borderColor: '#0047a6',
    backgroundColor: '#eff6ff',
  },
  catalogoChipTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  catalogoChipTitleSelected: {
    color: '#0047a6',
    fontWeight: '800',
  },
  catalogoChipPriceBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catalogoChipPriceBadgeSelected: {
    backgroundColor: '#0047a6',
  },
  catalogoChipPriceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  catalogoChipPriceTextSelected: {
    color: '#ffffff',
  },
  catalogoVinculadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  catalogoVinculadoText: {
    flex: 1,
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },
  catalogoDesvincularText: {
    fontSize: 11,
    color: '#dc2626',
    fontWeight: '700',
    marginLeft: 6,
  },
  catalogoVacioBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  catalogoVacioText: {
    flex: 1,
    fontSize: 11.5,
    color: '#64748b',
    lineHeight: 16,
  },

  /* Detalle Económico y Facturación */
  billingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginTop: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  billingSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  billingIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f0fdf4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  billingSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#065f46',
  },
  billingSectionSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  billingFieldsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  priceInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 44,
  },
  currencyPrefix: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
    marginRight: 6,
  },
  priceInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    paddingVertical: 0,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 4,
  },
  counterBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#0047a6',
    textAlign: 'center',
    paddingVertical: 0,
  },
  subtotalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  subtotalBannerLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#166534',
  },
  subtotalBannerSub: {
    fontSize: 11,
    color: '#15803d',
    marginTop: 1,
  },
  subtotalBadge: {
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  subtotalBadgeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Footer (sin paddingBottom fijo; viene de insets) */
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10,
  },
  footerBackBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBackBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  footerNextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 12,
    borderRadius: 12,
  },
  footerNextBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  footerConfirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 12,
    borderRadius: 12,
  },
  footerConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  footerBtnDisabled: {
    opacity: 0.5,
  },
});