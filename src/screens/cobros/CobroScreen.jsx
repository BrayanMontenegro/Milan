import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
  Alert,
  KeyboardAvoidingView,
  ActivityIndicator
} from '@web/primitives';
import { useFocusEffect } from '@web/navigation-hooks';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, Ionicons, FontAwesome5 } from '@web/icons';
import DateTimePicker from '@web/date-picker';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../database/supabase';

export default function CobroScreen({ navigation }) {
  const { perfil, usuario } = useAuth();

  const [filtroEstado, setFiltroEstado] = useState('TODOS'); // 'TODOS' | 'PAGADO' | 'PENDIENTE'
  const [busqueda, setBusqueda] = useState('');
  const [modalNuevoCobro, setModalNuevoCobro] = useState(false);
  const [modalDetalleCobro, setModalDetalleCobro] = useState(null);

  // Modal para confirmar pago inmediato de un pendiente
  const [modalConfirmarCobro, setModalConfirmarCobro] = useState(false);
  const [itemParaCobrar, setItemParaCobrar] = useState(null);
  const [metodoCobroRapido, setMetodoCobroRapido] = useState('EFECTIVO');
  const [referenciaCobroRapido, setReferenciaCobroRapido] = useState('');
  const [guardandoCobroRapido, setGuardandoCobroRapido] = useState(false);

  // Formulario nuevo cobro
  const [fechaCobro, setFechaCobro] = useState(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);
  const [busquedaPacienteModal, setBusquedaPacienteModal] = useState('');
  const [mostrarSelectorPaciente, setMostrarSelectorPaciente] = useState(false);
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [cantidadForm, setCantidadForm] = useState('1');
  const [precioUnitarioForm, setPrecioUnitarioForm] = useState('');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [referenciaForm, setReferenciaForm] = useState('');
  const [consultaVinculadaId, setConsultaVinculadaId] = useState(null);
  const [guardandoNuevoCobro, setGuardandoNuevoCobro] = useState(false);

  // Datos de la base de datos
  const [pacientesBD, setPacientesBD] = useState([]);
  const [procedimientosBD, setProcedimientosBD] = useState([]);
  const [cargandoBD, setCargandoBD] = useState(false);

  // Lista unificada de cobros (PAGADOS de pagos_caja + PENDIENTES de procedimientos_consulta)
  const [cobros, setCobros] = useState([]);

  const cargarDatos = async () => {
    try {
      setCargandoBD(true);

      // 1. Cargar pagos reales de la tabla pagos_caja
      const { data: pagosData, error: errPagos } = await supabase
        .from('pagos_caja')
        .select(`
          id_pago,
          codigo_comprobante,
          id_paciente,
          id_consulta,
          id_cajero,
          monto,
          metodo_pago,
          referencia,
          fecha_pago,
          created_at,
          pacientes (
            id_paciente,
            nombres,
            apellidos,
            codigo_expediente
          ),
          consultas (
            id_consulta,
            fecha_consulta,
            motivo_consulta,
            especialistas (
              id_especialista,
              nombres,
              apellidos,
              especialidades (
                nombre
              )
            )
          ),
          usuarios (
            id_usuario,
            nombres,
            apellidos
          )
        `)
        .order('fecha_pago', { ascending: false });

      if (errPagos) {
        console.error('Error al cargar pagos_caja:', errPagos);
      }

      const listaPagos = pagosData || [];

      // Mapear pagos por id_consulta para enlazar con procedimientos
      const mapaPagosPorConsulta = new Map();
      listaPagos.forEach(p => {
        if (p.id_consulta) {
          mapaPagosPorConsulta.set(p.id_consulta, p);
        }
      });

      // 2. Cargar procedimientos registrados en procedimientos_consulta
      const { data: procData, error: errProc } = await supabase
        .from('procedimientos_consulta')
        .select(`
          id_procedimiento,
          id_consulta,
          nombre,
          descripcion,
          observaciones,
          cantidad,
          precio_unitario,
          subtotal,
          created_at,
          consultas (
            id_consulta,
            fecha_consulta,
            motivo_consulta,
            pacientes (
              id_paciente,
              nombres,
              apellidos,
              codigo_expediente
            ),
            especialistas (
              id_especialista,
              nombres,
              apellidos,
              especialidades (
                nombre
              )
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (errProc) {
        console.error('Error al cargar procedimientos_consulta:', errProc);
      }

      const procList = procData || [];
      setProcedimientosBD(procList);

      // 3. Cargar catálogo de pacientes para el selector
      const { data: pacData, error: errPac } = await supabase
        .from('pacientes')
        .select('id_paciente, nombres, apellidos, codigo_expediente')
        .order('nombres', { ascending: true });

      if (!errPac && pacData) {
        setPacientesBD(pacData);
      }

      // Mapear cobros agrupando procedimientos por consulta médica atendida
      const mapaConsultasProcedimientos = new Map();

      procList.forEach((proc) => {
        const idConsulta = proc.id_consulta;
        if (!idConsulta) return;

        if (!mapaConsultasProcedimientos.has(idConsulta)) {
          mapaConsultasProcedimientos.set(idConsulta, {
            id_consulta: idConsulta,
            paciente: proc.consultas?.pacientes,
            especialista: proc.consultas?.especialistas,
            fecha_consulta: proc.consultas?.fecha_consulta || proc.created_at,
            motivo_consulta: proc.consultas?.motivo_consulta,
            procedimientos: [],
            montoTotal: 0,
            created_at: proc.created_at,
          });
        }

        const cObj = mapaConsultasProcedimientos.get(idConsulta);
        const cant = Number(proc.cantidad) || 1;
        const unitario = Number(proc.precio_unitario) || 0;
        const sub = Number(proc.subtotal) || cant * unitario;

        cObj.procedimientos.push({
          id_procedimiento: proc.id_procedimiento,
          nombre: proc.nombre,
          descripcion: proc.descripcion,
          observaciones: proc.observaciones,
          cantidad: cant,
          precio_unitario: unitario,
          subtotal: sub,
        });

        cObj.montoTotal += sub;
      });

      // Convertir cada consulta atendida con procedimientos en una orden de cobro
      const cobrosProcedimientos = Array.from(mapaConsultasProcedimientos.values()).map((cGroup) => {
        const pac = cGroup.paciente;
        const doc = cGroup.especialista;
        const nomPac = pac ? `${pac.nombres || ''} ${pac.apellidos || ''}`.trim() : 'Paciente Clínico';
        const pagoAsociado = mapaPagosPorConsulta.get(cGroup.id_consulta);
        const estaPagado = !!pagoAsociado;

        let numRecibo = `PENDIENTE`;
        if (pagoAsociado?.codigo_comprobante) {
          numRecibo = `REC-${String(pagoAsociado.codigo_comprobante).padStart(4, '0')}`;
        }

        const nombresProcs = cGroup.procedimientos.map(p => p.nombre);
        let conceptoStr = '';
        if (nombresProcs.length === 1) {
          conceptoStr = nombresProcs[0];
        } else if (nombresProcs.length > 1) {
          conceptoStr = `${nombresProcs[0]} (+${nombresProcs.length - 1} más)`;
        } else {
          conceptoStr = cGroup.motivo_consulta || 'Consulta Médica';
        }

        const d = cGroup.created_at ? new Date(cGroup.created_at) : new Date();
        const fechaStr = d.toISOString().split('T')[0];
        const horaStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return {
          id: `CONS-${cGroup.id_consulta.slice(0, 8)}`,
          id_consulta: cGroup.id_consulta,
          id_paciente: pac?.id_paciente,
          paciente: nomPac,
          codigoExpediente: pac?.codigo_expediente || 'S/E',
          doctor: doc ? `Dr/a. ${doc.nombres || ''} ${doc.apellidos || ''}`.trim() : 'Especialista',
          especialidad: doc?.especialidades?.nombre || 'Consulta Médica',
          concepto: conceptoStr,
          procedimientos: cGroup.procedimientos,
          cantidad: cGroup.procedimientos.length,
          precioUnitario: cGroup.procedimientos.length === 1 ? cGroup.procedimientos[0].precio_unitario : cGroup.montoTotal,
          subtotal: cGroup.montoTotal,
          monto: estaPagado ? Number(pagoAsociado.monto) : cGroup.montoTotal,
          estado: estaPagado ? 'PAGADO' : 'PENDIENTE',
          metodo: estaPagado ? (pagoAsociado.metodo_pago || 'EFECTIVO') : 'PENDIENTE',
          referencia: pagoAsociado?.referencia || null,
          cajero: pagoAsociado?.usuarios ? `${pagoAsociado.usuarios.nombres || ''} ${pagoAsociado.usuarios.apellidos || ''}`.trim() : 'Recepción',
          fecha: estaPagado && pagoAsociado.fecha_pago ? pagoAsociado.fecha_pago.split('T')[0] : fechaStr,
          hora: estaPagado && pagoAsociado.fecha_pago ? new Date(pagoAsociado.fecha_pago).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : horaStr,
          numeroRecibo: numRecibo,
          esProcedimientoReal: true,
          id_pago: pagoAsociado?.id_pago,
        };
      });

      // 4. Agregar pagos de pagos_caja que no estén asociados a los procedimientos procesados
      const idsConsultasProcesadas = new Set(procList.map(p => p.id_consulta).filter(Boolean));
      const pagosDirectos = listaPagos
        .filter(p => !p.id_consulta || !idsConsultasProcesadas.has(p.id_consulta))
        .map(p => {
          const pac = p.pacientes;
          const nomPac = pac ? `${pac.nombres || ''} ${pac.apellidos || ''}`.trim() : 'Paciente Clínico';
          const doc = p.consultas?.especialistas;
          const fechaObj = p.fecha_pago ? new Date(p.fecha_pago) : new Date(p.created_at);
          const fechaStr = fechaObj.toISOString().split('T')[0];
          const horaStr = fechaObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          return {
            id: `PAGO-${p.id_pago.slice(0, 8)}`,
            id_pago: p.id_pago,
            id_consulta: p.id_consulta,
            id_paciente: p.id_paciente,
            paciente: nomPac,
            codigoExpediente: pac?.codigo_expediente || 'S/E',
            doctor: doc ? `Dr/a. ${doc.nombres || ''} ${doc.apellidos || ''}`.trim() : 'Recepción',
            especialidad: doc?.especialidades?.nombre || 'Atención en Caja',
            concepto: p.consultas?.motivo_consulta ? `Consulta: ${p.consultas.motivo_consulta}` : 'Pago Directo en Caja',
            cantidad: 1,
            precioUnitario: Number(p.monto),
            subtotal: Number(p.monto),
            monto: Number(p.monto),
            estado: 'PAGADO',
            metodo: p.metodo_pago || 'EFECTIVO',
            referencia: p.referencia || null,
            cajero: p.usuarios ? `${p.usuarios.nombres || ''} ${p.usuarios.apellidos || ''}`.trim() : 'Recepción',
            fecha: fechaStr,
            hora: horaStr,
            numeroRecibo: `REC-${String(p.codigo_comprobante || 0).padStart(4, '0')}`,
            esPagoDirecto: true,
          };
        });

      // 5. Unificar todos los cobros sin duplicados
      const todosCobros = [...cobrosProcedimientos, ...pagosDirectos];
      const ordenados = todosCobros.sort((a, b) => {
        const strA = `${a.fecha || '2000-01-01'} ${a.hora || '00:00'}`;
        const strB = `${b.fecha || '2000-01-01'} ${b.hora || '00:00'}`;
        return strB.localeCompare(strA);
      });

      setCobros(ordenados);
    } catch (err) {
      console.error('Error cargando datos en CobroScreen:', err);
    } finally {
      setCargandoBD(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      RNStatusBar.setBarStyle('light-content', true);
      if (Platform.OS === 'android') {
        RNStatusBar.setBackgroundColor('#0047a6', true);
      }
      cargarDatos();

      return () => {
        RNStatusBar.setBarStyle('dark-content', true);
        if (Platform.OS === 'android') {
          RNStatusBar.setBackgroundColor('#f8fafc', true);
        }
      };
    }, [])
  );

  // Métricas
  const totalRecaudado = useMemo(() => {
    return cobros
      .filter(c => c.estado === 'PAGADO')
      .reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
  }, [cobros]);

  const totalPendiente = useMemo(() => {
    return cobros
      .filter(c => c.estado === 'PENDIENTE')
      .reduce((acc, curr) => acc + (Number(curr.monto) || 0), 0);
  }, [cobros]);

  const cobrosFiltrados = useMemo(() => {
    return cobros.filter(c => {
      const matchEstado = filtroEstado === 'TODOS' || c.estado === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const matchBusqueda =
        !q ||
        c.paciente.toLowerCase().includes(q) ||
        c.concepto.toLowerCase().includes(q) ||
        c.numeroRecibo.toLowerCase().includes(q) ||
        (c.fecha && c.fecha.includes(q)) ||
        c.codigoExpediente.toLowerCase().includes(q);
      return matchEstado && matchBusqueda;
    });
  }, [cobros, filtroEstado, busqueda]);

  // Pacientes filtrados para el selector
  const pacientesFiltradosSelector = useMemo(() => {
    const q = busquedaPacienteModal.trim().toLowerCase();
    if (!q) return pacientesBD;
    return pacientesBD.filter(p =>
      `${p.nombres} ${p.apellidos}`.toLowerCase().includes(q) ||
      (p.codigo_expediente && p.codigo_expediente.toLowerCase().includes(q))
    );
  }, [pacientesBD, busquedaPacienteModal]);

  // Abrir modal de cobro inmediato
  const handleAbrirCobroInmediato = (item) => {
    if (!item.id_paciente) {
      Alert.alert('Atención', 'Este registro no tiene un paciente asociado válido para emitir el pago.');
      return;
    }
    setItemParaCobrar(item);
    setMetodoCobroRapido('EFECTIVO');
    setReferenciaCobroRapido('');
    setModalConfirmarCobro(true);
  };

  // Confirmar y registrar pago en la tabla pagos_caja
  const handleConfirmarPagoBD = async () => {
    if (!itemParaCobrar) return;

    try {
      setGuardandoCobroRapido(true);

      const cajeroId = usuario?.id;
      if (!cajeroId) {
        Alert.alert('Error', 'No se pudo identificar al usuario cajero autenticado.');
        return;
      }

      const payload = {
        id_paciente: itemParaCobrar.id_paciente,
        id_consulta: itemParaCobrar.id_consulta || null,
        id_cajero: cajeroId,
        monto: Number(itemParaCobrar.monto),
        metodo_pago: metodoCobroRapido,
        referencia: referenciaCobroRapido.trim() || null,
        fecha_pago: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('pagos_caja')
        .insert(payload)
        .select('id_pago, codigo_comprobante, fecha_pago')
        .single();

      if (error) {
        console.error('Error insertando en pagos_caja:', error);
        throw error;
      }

      setModalConfirmarCobro(false);
      if (modalDetalleCobro && modalDetalleCobro.id === itemParaCobrar.id) {
        setModalDetalleCobro(null);
      }

      const numReciboGenerado = `REC-${String(data.codigo_comprobante).padStart(4, '0')}`;
      Alert.alert(
        '¡Cobro Exitoso!',
        `El pago ha sido registrado en caja con el comprobante N° ${numReciboGenerado}.`
      );

      await cargarDatos();
    } catch (err) {
      console.error('Error registrando pago en caja:', err);
      Alert.alert('Error', err?.message || 'No se pudo registrar el pago en caja.');
    } finally {
      setGuardandoCobroRapido(false);
    }
  };

  // Crear cobro manual directo en pagos_caja
  const handleCrearCobro = async () => {
    const num = parseFloat(monto);
    if (!pacienteSeleccionado?.id_paciente) {
      Alert.alert('Atención', 'Por favor selecciona un paciente de la lista.');
      return;
    }
    if (!concepto.trim()) {
      Alert.alert('Atención', 'Por favor ingresa el concepto del cobro.');
      return;
    }
    if (isNaN(num) || num <= 0) {
      Alert.alert('Atención', 'Por favor ingresa un monto válido mayor a 0.');
      return;
    }

    const cajeroId = usuario?.id;
    if (!cajeroId) {
      Alert.alert('Error', 'No se pudo identificar al cajero autenticado.');
      return;
    }

    try {
      setGuardandoNuevoCobro(true);

      const fechaPagoIso = fechaCobro
        ? new Date(`${fechaCobro}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
        : new Date().toISOString();

      const payload = {
        id_paciente: pacienteSeleccionado.id_paciente,
        id_consulta: consultaVinculadaId || null,
        id_cajero: cajeroId,
        monto: num,
        metodo_pago: metodoPago,
        referencia: referenciaForm.trim() || null,
        fecha_pago: fechaPagoIso,
      };

      const { data, error } = await supabase
        .from('pagos_caja')
        .insert(payload)
        .select('id_pago, codigo_comprobante, fecha_pago')
        .single();

      if (error) {
        console.error('Error al emitir cobro en pagos_caja:', error);
        throw error;
      }

      setModalNuevoCobro(false);
      setPacienteSeleccionado(null);
      setConcepto('');
      setMonto('');
      setCantidadForm('1');
      setPrecioUnitarioForm('');
      setReferenciaForm('');
      setConsultaVinculadaId(null);

      const numRecibo = `REC-${String(data.codigo_comprobante).padStart(4, '0')}`;
      Alert.alert(
        '¡Cobro Emitido!',
        `Cobro registrado exitosamente con Comprobante N° ${numRecibo}.`
      );

      await cargarDatos();
    } catch (err) {
      console.error('Error en handleCrearCobro:', err);
      Alert.alert('Error', err?.message || 'No se pudo registrar el cobro en caja.');
    } finally {
      setGuardandoNuevoCobro(false);
    }
  };

  const renderItem = ({ item }) => {
    const esPagado = item.estado === 'PAGADO';
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.88}
        onPress={() => setModalDetalleCobro(item)}
      >
        <View style={styles.cardTopRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.pacienteHeaderRow}>
              <Text style={styles.pacienteText} numberOfLines={1}>{item.paciente}</Text>
              <View style={styles.expedienteBadge}>
                <Text style={styles.expedienteBadgeText}>{item.codigoExpediente}</Text>
              </View>
            </View>
            <Text style={styles.doctorText}>{item.doctor} • {item.especialidad}</Text>
          </View>

          <View style={styles.cardTopRight}>
            <Text style={styles.montoPrincipal}>
              C$ {Number(item.monto).toLocaleString('es-NI', { minimumFractionDigits: 2 })}
            </Text>
            <View style={[styles.badgeEstado, esPagado ? styles.badgePagado : styles.badgePendiente]}>
              <View style={[styles.estadoDot, esPagado ? styles.dotPagado : styles.dotPendiente]} />
              <Text style={[styles.badgeEstadoText, esPagado ? styles.badgePagadoText : styles.badgePendienteText]}>
                {item.estado}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.conceptoText}>{item.concepto}</Text>

        {/* Desglose de Cantidad, Precio Unitario y Subtotal o Procedimientos */}
        {item.procedimientos && item.procedimientos.length > 0 ? (
          <View style={styles.breakdownRow}>
            <View style={styles.breakdownQtyBadge}>
              <MaterialCommunityIcons name="needle" size={11} color="#0047a6" style={{ marginRight: 3 }} />
              <Text style={styles.breakdownQtyText}>
                {item.procedimientos.length} {item.procedimientos.length === 1 ? 'procedimiento' : 'procedimientos'}
              </Text>
            </View>
            <View style={[styles.breakdownSubtotalBadge, { flex: 1 }]}>
              <Text style={styles.breakdownSubtotalText} numberOfLines={1}>
                {item.procedimientos.map(p => `${p.nombre} (x${p.cantidad})`).join(' • ')}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.breakdownRow}>
            <View style={styles.breakdownQtyBadge}>
              <Feather name="layers" size={10} color="#0047a6" style={{ marginRight: 3 }} />
              <Text style={styles.breakdownQtyText}>Cant: {item.cantidad || 1}</Text>
            </View>
            <View style={styles.breakdownUnitBadge}>
              <Text style={styles.breakdownUnitText}>
                Unit: C$ {Number(item.precioUnitario ?? item.monto).toLocaleString('es-NI')}
              </Text>
            </View>
            <View style={styles.breakdownSubtotalBadge}>
              <Text style={styles.breakdownSubtotalText}>
                Subtotal: C$ {Number(item.subtotal ?? item.monto).toLocaleString('es-NI')}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.cardFooter}>
          <View style={styles.footerLeft}>
            <Feather name="file-text" size={12} color="#0047a6" style={{ marginRight: 4 }} />
            <Text style={styles.reciboText}>{item.numeroRecibo}</Text>
            <Text style={styles.horaText}>• {item.hora}</Text>
          </View>

          {esPagado ? (
            <View style={styles.metodoPill}>
              <Feather name="check" size={11} color="#059669" style={{ marginRight: 4 }} />
              <Text style={styles.metodoPillText}>{item.metodo}</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.btnCobrarPill}
              activeOpacity={0.8}
              onPress={() => handleAbrirCobroInmediato(item)}
            >
              <Feather name="dollar-sign" size={12} color="#ffffff" style={{ marginRight: 3 }} />
              <Text style={styles.btnCobrarPillText}>Cobrar ahora</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* Hero Header */}
      <View style={styles.heroSection}>
        <View style={styles.heroContent}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroSubtitle}>Facturación y Caja</Text>
              <Text style={styles.heroTitle}>Gestión de Cobros</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{cobros.length} Transacciones</Text>
            </View>
          </View>

          {/* Tarjetas métricas */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statIconCircleVerde}>
                <Feather name="check-circle" size={16} color="#059669" />
              </View>
              <View>
                <Text style={styles.statLabel}>Total Recaudado</Text>
                <Text style={styles.statValVerde}>C$ {totalRecaudado.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</Text>
              </View>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statIconCircleAmbar}>
                <Feather name="clock" size={16} color="#d97706" />
              </View>
              <View>
                <Text style={styles.statLabel}>Por Cobrar</Text>
                <Text style={styles.statValAmbar}>C$ {totalPendiente.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.heroWaveWrapper}>
          <Svg width="100%" height={24} viewBox="0 0 400 24" preserveAspectRatio="none">
            <Path fill="#f8fafc" d="M 0,12 C 110,4 230,24 400,14 L 400,24 L 0,24 Z" />
          </Svg>
        </View>
      </View>

      {/* Contenido Principal */}
      <View style={styles.mainContainer}>
        {/* Barra de Búsqueda */}
        <View style={styles.searchBar}>
          <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por paciente, recibo o concepto..."
            placeholderTextColor="#94a3b8"
            value={busqueda}
            onChangeText={setBusqueda}
          />
          {busqueda.length > 0 && (
            <TouchableOpacity onPress={() => setBusqueda('')}>
              <Feather name="x" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Chips de Filtro */}
        <View style={styles.tabsRow}>
          {[
            { id: 'TODOS', label: 'Todos', count: cobros.length },
            { id: 'PAGADO', label: 'Pagados', count: cobros.filter(c => c.estado === 'PAGADO').length },
            { id: 'PENDIENTE', label: 'Pendientes', count: cobros.filter(c => c.estado === 'PENDIENTE').length },
          ].map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabChip, filtroEstado === tab.id && styles.tabChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroEstado(tab.id)}
            >
              <Text style={[styles.tabChipText, filtroEstado === tab.id && styles.tabChipTextActive]}>
                {tab.label} ({tab.count})
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Listado */}
        {cargandoBD ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={{ marginTop: 10, color: '#64748b', fontSize: 13, fontWeight: '600' }}>
              Cargando cobros y pagos de caja...
            </Text>
          </View>
        ) : cobrosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="receipt-text-outline" size={48} color="#94a3b8" />
            <Text style={styles.emptyTitle}>Sin cobros registrados</Text>
            <Text style={styles.emptySubtitle}>No se encontraron cobros con los criterios de búsqueda.</Text>
          </View>
        ) : (
          <FlatList
            data={cobrosFiltrados}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* FAB Nuevo Cobro */}
      <TouchableOpacity
        style={styles.fabButton}
        activeOpacity={0.88}
        onPress={() => setModalNuevoCobro(true)}
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </TouchableOpacity>

      {/* ========================================================
          MODAL 1: CONFIRMAR COBRO INMEDIATO EN CAJA
          ======================================================== */}
      <Modal
        visible={modalConfirmarCobro}
        transparent
        animationType="fade"
        onRequestClose={() => !guardandoCobroRapido && setModalConfirmarCobro(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={[styles.detailIconCircle, { backgroundColor: '#ecfdf5' }]}>
                <Feather name="dollar-sign" size={22} color="#059669" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.detailRecibo}>Registrar Cobro en Caja</Text>
                <Text style={styles.detailFecha}>Comprobante oficial de pago</Text>
              </View>
              <TouchableOpacity
                onPress={() => !guardandoCobroRapido && setModalConfirmarCobro(false)}
                disabled={guardandoCobroRapido}
              >
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.detailDivider} />

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Paciente:</Text>
              <Text style={styles.detailValue}>{itemParaCobrar?.paciente}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Expediente:</Text>
              <Text style={styles.detailValue}>{itemParaCobrar?.codigoExpediente}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Concepto:</Text>
              <Text style={styles.detailValue} numberOfLines={2}>{itemParaCobrar?.concepto}</Text>
            </View>

            {/* Desglose de procedimientos si es una consulta con procedimientos */}
            {itemParaCobrar?.procedimientos && itemParaCobrar.procedimientos.length > 0 && (
              <View style={{ backgroundColor: '#f8fafc', padding: 10, borderRadius: 10, marginVertical: 8, borderWidth: 1, borderColor: '#e2e8f0' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0047a6', marginBottom: 6 }}>
                  Procedimientos de la atención ({itemParaCobrar.procedimientos.length}):
                </Text>
                {itemParaCobrar.procedimientos.map((p, pIdx) => (
                  <View key={pIdx} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, color: '#334155', flex: 1, marginRight: 8 }} numberOfLines={1}>
                      • {p.nombre} (x{p.cantidad})
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>
                      C$ {Number(p.subtotal).toLocaleString('es-NI')}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.detailTotalBox}>
              <Text style={styles.detailTotalLabel}>Monto a Cobrar:</Text>
              <Text style={[styles.detailTotalAmount, { color: '#059669' }]}>
                C$ {Number(itemParaCobrar?.monto || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}
              </Text>
            </View>

            {/* Selector de Método de Pago */}
            <Text style={[styles.formLabel, { marginTop: 16, marginBottom: 8 }]}>Método de Pago</Text>
            <View style={styles.metodosModernRow}>
              {[
                { id: 'EFECTIVO', label: 'Efectivo', icon: 'cash' },
                { id: 'TARJETA', label: 'Tarjeta', icon: 'credit-card-outline' },
                { id: 'TRANSFERENCIA', label: 'Transf.', icon: 'bank-transfer' },
              ].map(m => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.metodoModernChip,
                    metodoCobroRapido === m.id && styles.metodoModernChipActive
                  ]}
                  onPress={() => setMetodoCobroRapido(m.id)}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={m.icon}
                    size={16}
                    color={metodoCobroRapido === m.id ? '#0047a6' : '#64748b'}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[
                    styles.metodoModernChipText,
                    metodoCobroRapido === m.id && styles.metodoModernChipTextActive
                  ]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Referencia o N° Voucher opcional */}
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.formLabel, { marginBottom: 6 }]}>Referencia / N° Voucher (Opcional)</Text>
              <View style={styles.modernInputContainer}>
                <View style={styles.inputLeadingIcon}>
                  <Feather name="hash" size={15} color="#0047a6" />
                </View>
                <TextInput
                  style={styles.modernTextInput}
                  placeholder="Ej. TRANSF-4920 o VOUCHER-110"
                  placeholderTextColor="#94a3b8"
                  value={referenciaCobroRapido}
                  onChangeText={setReferenciaCobroRapido}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.detailPayBtn, guardandoCobroRapido && { opacity: 0.7 }]}
              activeOpacity={0.88}
              onPress={handleConfirmarPagoBD}
              disabled={guardandoCobroRapido}
            >
              {guardandoCobroRapido ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Feather name="check" size={17} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.detailPayBtnText}>Confirmar y Registrar Pago</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ========================================================
          MODAL 2: EMITIR COBRO DIRECTO (NUEVO REGISTRO EN PAGOS_CAJA)
          ======================================================== */}
      <Modal
        visible={modalNuevoCobro}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => !guardandoNuevoCobro && setModalNuevoCobro(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalFullContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Cabecera Azul Clínica Unificada */}
          <View style={styles.modalHeaderUnified}>
            <TouchableOpacity
              onPress={() => !guardandoNuevoCobro && setModalNuevoCobro(false)}
              style={styles.modalCloseButtonUnified}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={guardandoNuevoCobro}
            >
              <Feather name="x" size={20} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.modalHeaderTitleContainerUnified}>
              <Text style={styles.modalHeaderSubtitleUnified}>Recepción y Facturación</Text>
              <Text style={styles.modalHeaderTitleUnified}>Emitir Cobro</Text>
            </View>

            <View style={{ width: 36 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.modalFormScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* SECCIÓN 1: PROCEDIMIENTOS PENDIENTES DE LA BD (AUTOCOMPLETAR RÁPIDO) */}
            {procedimientosBD.length > 0 && (
              <View style={styles.modalCardSection}>
                <View style={styles.modalCardHeaderRow}>
                  <View style={styles.modalCardIconCircle}>
                    <FontAwesome5 name="stethoscope" size={13} color="#0047a6" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalCardTitle}>Procedimientos Pendientes de Cobro</Text>
                    <Text style={styles.modalCardSubtitle}>Toca uno para autocompletar paciente y montos</Text>
                  </View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                  {procedimientosBD.slice(0, 10).map(proc => {
                    const pac = proc.consultas?.pacientes;
                    const pacNom = pac ? `${pac.nombres} ${pac.apellidos}`.trim() : 'Paciente Clínico';
                    const cant = proc.cantidad || 1;
                    const pu = Number(proc.precio_unitario || 0);
                    const sub = Number(proc.subtotal || (cant * pu));
                    return (
                      <TouchableOpacity
                        key={proc.id_procedimiento}
                        style={styles.quickProcChip}
                        onPress={() => {
                          if (pac) {
                            setPacienteSeleccionado(pac);
                          }
                          setConsultaVinculadaId(proc.id_consulta);
                          setConcepto(proc.nombre);
                          setCantidadForm(String(cant));
                          setPrecioUnitarioForm(String(pu));
                          setMonto(String(sub));
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.quickProcChipName} numberOfLines={1}>{proc.nombre}</Text>
                        <Text style={styles.quickProcChipSub} numberOfLines={1}>{pacNom} • x{cant}</Text>
                        <Text style={styles.quickProcChipPrice}>C$ {sub.toLocaleString('es-NI')}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* SECCIÓN 2: FECHA Y SELECCIÓN DE PACIENTE (TABLA PACIENTES) */}
            <View style={styles.modalCardSection}>
              <View style={styles.modalCardHeaderRow}>
                <View style={styles.modalCardIconCircle}>
                  <FontAwesome5 name="user-injured" size={13} color="#0047a6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalCardTitle}>Fecha y Datos del Paciente</Text>
                  <Text style={styles.modalCardSubtitle}>Titular asociado al pago en caja</Text>
                </View>
              </View>

              {/* Selector de Fecha */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Fecha de Emisión</Text>
                  <Text style={styles.formRequiredAsterisk}>*</Text>
                </View>
                <TouchableOpacity
                  style={styles.datePickerButton}
                  activeOpacity={0.8}
                  onPress={() => setShowDatePicker(true)}
                >
                  <View style={styles.datePickerLeft}>
                    <View style={styles.inputLeadingIcon}>
                      <Feather name="calendar" size={16} color="#0047a6" />
                    </View>
                    <Text style={styles.datePickerText}>
                      {fechaCobro ? fechaCobro.split('-').reverse().join(' / ') : 'Seleccionar fecha'}
                    </Text>
                  </View>
                  <View style={styles.datePickerPill}>
                    <Feather name="edit-2" size={12} color="#0047a6" style={{ marginRight: 4 }} />
                    <Text style={styles.datePickerPillText}>Cambiar</Text>
                  </View>
                </TouchableOpacity>

                {showDatePicker && (
                  <DateTimePicker
                    value={fechaCobro ? new Date(`${fechaCobro}T12:00:00`) : new Date()}
                    mode="date"
                    display="default"
                    onValueChange={(event, selectedDate) => {
                      if (Platform.OS === 'android') {
                        setShowDatePicker(false);
                      }
                      if (selectedDate) {
                        const yyyy = selectedDate.getFullYear();
                        const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
                        const dd = String(selectedDate.getDate()).padStart(2, '0');
                        setFechaCobro(`${yyyy}-${mm}-${dd}`);
                      }
                    }}
                    onDismiss={() => setShowDatePicker(false)}
                  />
                )}
              </View>

              {/* Selector de Paciente */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Paciente Registrado</Text>
                  <Text style={styles.formRequiredAsterisk}>*</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.datePickerButton,
                    pacienteSeleccionado && { borderColor: '#0047a6', backgroundColor: '#eff6ff' }
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setMostrarSelectorPaciente(true)}
                >
                  <View style={styles.datePickerLeft}>
                    <View style={styles.inputLeadingIcon}>
                      <Feather name="user" size={16} color="#0047a6" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.datePickerText, !pacienteSeleccionado && { color: '#94a3b8', fontWeight: '500' }]} numberOfLines={1}>
                        {pacienteSeleccionado
                          ? `${pacienteSeleccionado.nombres} ${pacienteSeleccionado.apellidos}`
                          : 'Tocar para seleccionar paciente...'}
                      </Text>
                      {pacienteSeleccionado?.codigo_expediente ? (
                        <Text style={{ fontSize: 11, color: '#0047a6', fontWeight: '700' }}>
                          Expediente: {pacienteSeleccionado.codigo_expediente}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.datePickerPill}>
                    <Feather name="search" size={12} color="#0047a6" style={{ marginRight: 4 }} />
                    <Text style={styles.datePickerPillText}>Buscar</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* SECCIÓN 3: CONCEPTO Y MONTO */}
            <View style={styles.modalCardSection}>
              <View style={styles.modalCardHeaderRow}>
                <View style={styles.modalCardIconCircle}>
                  <FontAwesome5 name="file-invoice-dollar" size={13} color="#0047a6" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalCardTitle}>Concepto y Monto a Cobrar</Text>
                  <Text style={styles.modalCardSubtitle}>Cálculo del cobro y forma de pago</Text>
                </View>
              </View>

              {/* Concepto */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Concepto o Servicio</Text>
                  <Text style={styles.formRequiredAsterisk}>*</Text>
                </View>
                <View style={styles.modernInputContainer}>
                  <View style={styles.inputLeadingIcon}>
                    <Feather name="file-text" size={16} color="#0047a6" />
                  </View>
                  <TextInput
                    style={styles.modernTextInput}
                    placeholder="Ej. Consulta Médica General, Nebulización, Curación..."
                    placeholderTextColor="#94a3b8"
                    value={concepto}
                    onChangeText={setConcepto}
                  />
                </View>
              </View>

              {/* Cantidad y Precio Unitario */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <View style={styles.formLabelRow}>
                    <Text style={styles.formLabel}>Cantidad</Text>
                  </View>
                  <View style={styles.modernInputContainer}>
                    <View style={styles.inputLeadingIcon}>
                      <Feather name="layers" size={15} color="#0047a6" />
                    </View>
                    <TextInput
                      style={styles.modernTextInput}
                      placeholder="1"
                      placeholderTextColor="#94a3b8"
                      keyboardType="numeric"
                      value={cantidadForm}
                      onChangeText={(val) => {
                        setCantidadForm(val);
                        const c = parseInt(val, 10) || 1;
                        const p = parseFloat(precioUnitarioForm) || 0;
                        if (p > 0) setMonto(String(c * p));
                      }}
                    />
                  </View>
                </View>

                <View style={{ flex: 1.5 }}>
                  <View style={styles.formLabelRow}>
                    <Text style={styles.formLabel}>Precio Unitario (C$)</Text>
                  </View>
                  <View style={styles.modernInputContainer}>
                    <View style={styles.montoPrefixContainer}>
                      <Text style={styles.montoPrefixText}>C$</Text>
                    </View>
                    <TextInput
                      style={styles.modernTextInput}
                      placeholder="0.00"
                      placeholderTextColor="#94a3b8"
                      keyboardType="numeric"
                      value={precioUnitarioForm}
                      onChangeText={(val) => {
                        setPrecioUnitarioForm(val);
                        const p = parseFloat(val) || 0;
                        const c = parseInt(cantidadForm, 10) || 1;
                        if (p > 0) setMonto(String(c * p));
                      }}
                    />
                  </View>
                </View>
              </View>

              {/* Monto Total */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Total a Cobrar en Caja (C$)</Text>
                  <Text style={styles.formRequiredAsterisk}>*</Text>
                </View>
                <View style={[styles.modernInputContainer, { height: 52 }]}>
                  <View style={styles.montoPrefixContainer}>
                    <Text style={styles.montoPrefixText}>C$</Text>
                  </View>
                  <TextInput
                    style={[styles.modernTextInput, styles.montoTextInput, { color: '#059669' }]}
                    placeholder="0.00"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                    value={monto}
                    onChangeText={setMonto}
                  />
                </View>
              </View>

              {/* Método de Pago */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Método de Pago</Text>
                  <Text style={styles.formRequiredAsterisk}>*</Text>
                </View>
                <View style={styles.metodosModernRow}>
                  {[
                    { id: 'EFECTIVO', label: 'Efectivo', icon: 'cash' },
                    { id: 'TARJETA', label: 'Tarjeta', icon: 'credit-card-outline' },
                    { id: 'TRANSFERENCIA', label: 'Transferencia', icon: 'bank-transfer' },
                  ].map(m => (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.metodoModernChip,
                        metodoPago === m.id && styles.metodoModernChipActive
                      ]}
                      onPress={() => setMetodoPago(m.id)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons
                        name={m.icon}
                        size={16}
                        color={metodoPago === m.id ? '#0047a6' : '#64748b'}
                        style={{ marginRight: 5 }}
                      />
                      <Text style={[
                        styles.metodoModernChipText,
                        metodoPago === m.id && styles.metodoModernChipTextActive
                      ]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Referencia */}
              <View style={styles.formInputGroup}>
                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Referencia / N° Voucher (Opcional)</Text>
                </View>
                <View style={styles.modernInputContainer}>
                  <View style={styles.inputLeadingIcon}>
                    <Feather name="hash" size={16} color="#0047a6" />
                  </View>
                  <TextInput
                    style={styles.modernTextInput}
                    placeholder="Ej. TRANSF-8812 o VOUCHER-BAC"
                    placeholderTextColor="#94a3b8"
                    value={referenciaForm}
                    onChangeText={setReferenciaForm}
                  />
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Barra Inferior de Acciones */}
          <View style={styles.modalActionButtonsContainer}>
            <TouchableOpacity
              style={styles.modalBtnCancel}
              onPress={() => !guardandoNuevoCobro && setModalNuevoCobro(false)}
              activeOpacity={0.7}
              disabled={guardandoNuevoCobro}
            >
              <Text style={styles.modalBtnCancelText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalBtnSave, guardandoNuevoCobro && { opacity: 0.7 }]}
              onPress={handleCrearCobro}
              activeOpacity={0.85}
              disabled={guardandoNuevoCobro}
            >
              {guardandoNuevoCobro ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Feather name="check" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.modalBtnSaveText}>Registrar Cobro</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================
          MODAL 3: SELECTOR DE PACIENTES
          ======================================================== */}
      <Modal
        visible={mostrarSelectorPaciente}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setMostrarSelectorPaciente(false)}
      >
        <View style={styles.modalFullContainer}>
          <View style={styles.modalHeaderUnified}>
            <TouchableOpacity
              onPress={() => setMostrarSelectorPaciente(false)}
              style={styles.modalCloseButtonUnified}
            >
              <Feather name="x" size={20} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.modalHeaderTitleContainerUnified}>
              <Text style={styles.modalHeaderSubtitleUnified}>Directorio</Text>
              <Text style={styles.modalHeaderTitleUnified}>Seleccionar Paciente</Text>
            </View>
            <View style={{ width: 36 }} />
          </View>

          <View style={{ padding: 14 }}>
            <View style={[styles.searchBar, { marginTop: 0 }]}>
              <Feather name="search" size={16} color="#0047a6" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nombre o N° expediente..."
                placeholderTextColor="#94a3b8"
                value={busquedaPacienteModal}
                onChangeText={setBusquedaPacienteModal}
              />
              {busquedaPacienteModal.length > 0 && (
                <TouchableOpacity onPress={() => setBusquedaPacienteModal('')}>
                  <Feather name="x" size={15} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <FlatList
            data={pacientesFiltradosSelector}
            keyExtractor={p => p.id_paciente}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.patientPickCard,
                  pacienteSeleccionado?.id_paciente === item.id_paciente && styles.patientPickCardActive
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  setPacienteSeleccionado(item);
                  setMostrarSelectorPaciente(false);
                }}
              >
                <View style={styles.patientPickAvatar}>
                  <Text style={styles.patientPickAvatarText}>
                    {item.nombres?.charAt(0)}{item.apellidos?.charAt(0)}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientPickName}>{item.nombres} {item.apellidos}</Text>
                  <Text style={styles.patientPickExp}>Expediente: {item.codigo_expediente || 'S/E'}</Text>
                </View>
                <Feather
                  name={pacienteSeleccionado?.id_paciente === item.id_paciente ? "check-circle" : "chevron-right"}
                  size={18}
                  color={pacienteSeleccionado?.id_paciente === item.id_paciente ? "#0047a6" : "#cbd5e1"}
                />
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

      {/* ========================================================
          MODAL 4: DETALLE DE COBRO / VOUCHER
          ======================================================== */}
      <Modal visible={!!modalDetalleCobro} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIconCircle}>
                <MaterialCommunityIcons name="receipt-text-outline" size={20} color="#0047a6" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.detailRecibo}>{modalDetalleCobro?.numeroRecibo}</Text>
                <Text style={styles.detailFecha}>{modalDetalleCobro?.fecha} • {modalDetalleCobro?.hora}</Text>
              </View>
              <TouchableOpacity onPress={() => setModalDetalleCobro(null)}>
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.detailDivider} />

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Paciente:</Text>
              <Text style={styles.detailValue}>{modalDetalleCobro?.paciente}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Expediente:</Text>
              <Text style={styles.detailValue}>{modalDetalleCobro?.codigoExpediente}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Atención:</Text>
              <Text style={styles.detailValue}>{modalDetalleCobro?.doctor}</Text>
            </View>

            {/* TABLA DE DETALLE */}
            <View style={styles.detailTableCard}>
              <View style={styles.detailTableHeader}>
                <MaterialCommunityIcons name="needle" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                <Text style={styles.detailTableTitle}>
                  {modalDetalleCobro?.procedimientos?.length > 1
                    ? `Procedimientos Realizados (${modalDetalleCobro.procedimientos.length})`
                    : 'Desglose del Procedimiento / Cobro'}
                </Text>
              </View>

              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableColHeader, { flex: 2 }]}>Concepto</Text>
                <Text style={[styles.tableColHeader, { flex: 0.8, textAlign: 'center' }]}>Cant.</Text>
                <Text style={[styles.tableColHeader, { flex: 1.2, textAlign: 'right' }]}>P. Unit</Text>
                <Text style={[styles.tableColHeader, { flex: 1.3, textAlign: 'right' }]}>Subtotal</Text>
              </View>

              {modalDetalleCobro?.procedimientos && modalDetalleCobro.procedimientos.length > 0 ? (
                modalDetalleCobro.procedimientos.map((pItem, idx) => (
                  <View key={idx} style={styles.tableDataRow}>
                    <Text style={[styles.tableValueConcepto, { flex: 2 }]} numberOfLines={2}>
                      {pItem.nombre}
                    </Text>
                    <Text style={[styles.tableValueText, { flex: 0.8, textAlign: 'center' }]}>
                      {pItem.cantidad || 1}
                    </Text>
                    <Text style={[styles.tableValueText, { flex: 1.2, textAlign: 'right' }]}>
                      C$ {Number(pItem.precio_unitario || 0).toLocaleString('es-NI')}
                    </Text>
                    <Text style={[styles.tableValueSubtotal, { flex: 1.3, textAlign: 'right' }]}>
                      C$ {Number(pItem.subtotal || 0).toLocaleString('es-NI')}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={styles.tableDataRow}>
                  <Text style={[styles.tableValueConcepto, { flex: 2 }]} numberOfLines={2}>
                    {modalDetalleCobro?.concepto}
                  </Text>
                  <Text style={[styles.tableValueText, { flex: 0.8, textAlign: 'center' }]}>
                    {modalDetalleCobro?.cantidad || 1}
                  </Text>
                  <Text style={[styles.tableValueText, { flex: 1.2, textAlign: 'right' }]}>
                    C$ {Number(modalDetalleCobro?.precioUnitario ?? modalDetalleCobro?.monto).toLocaleString('es-NI')}
                  </Text>
                  <Text style={[styles.tableValueSubtotal, { flex: 1.3, textAlign: 'right' }]}>
                    C$ {Number(modalDetalleCobro?.subtotal ?? modalDetalleCobro?.monto).toLocaleString('es-NI')}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Método de Pago:</Text>
              <Text style={styles.detailValue}>{modalDetalleCobro?.metodo}</Text>
            </View>

            {modalDetalleCobro?.referencia ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Referencia / Voucher:</Text>
                <Text style={styles.detailValue}>{modalDetalleCobro.referencia}</Text>
              </View>
            ) : null}

            {modalDetalleCobro?.cajero ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Cajero Responsable:</Text>
                <Text style={styles.detailValue}>{modalDetalleCobro.cajero}</Text>
              </View>
            ) : null}

            <View style={styles.detailTotalBox}>
              <Text style={styles.detailTotalLabel}>Total:</Text>
              <Text style={styles.detailTotalAmount}>
                C$ {Number(modalDetalleCobro?.monto || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}
              </Text>
            </View>

            {modalDetalleCobro?.estado === 'PENDIENTE' && (
              <TouchableOpacity
                style={styles.detailPayBtn}
                activeOpacity={0.88}
                onPress={() => {
                  setModalDetalleCobro(null);
                  handleAbrirCobroInmediato(modalDetalleCobro);
                }}
              >
                <Feather name="check" size={17} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.detailPayBtnText}>Cobrar Ahora en Caja</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  heroSection: {
    backgroundColor: '#0047a6',
    paddingTop: 10,
    paddingBottom: 0,
  },
  heroContent: {
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#93c5fd',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
  },
  countPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  countPillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statIconCircleVerde: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#ecfdf5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  statIconCircleAmbar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fffbeb',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  statValVerde: {
    fontSize: 15,
    fontWeight: '900',
    color: '#059669',
  },
  statValAmbar: {
    fontSize: 15,
    fontWeight: '900',
    color: '#d97706',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 24,
    overflow: 'hidden',
  },
  mainContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 4,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tabChipActive: {
    backgroundColor: '#0047a6',
    borderColor: '#0047a6',
  },
  tabChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabChipTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingBottom: 90,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  pacienteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pacienteText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  expedienteBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  expedienteBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0047a6',
  },
  doctorText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  cardTopRight: {
    alignItems: 'flex-end',
  },
  montoPrincipal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0f172a',
  },
  badgeEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 4,
  },
  badgePagado: {
    backgroundColor: '#d1fae5',
  },
  badgePendiente: {
    backgroundColor: '#fef3c7',
  },
  estadoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  dotPagado: {
    backgroundColor: '#059669',
  },
  dotPendiente: {
    backgroundColor: '#d97706',
  },
  badgeEstadoText: {
    fontSize: 10,
    fontWeight: '800',
  },
  badgePagadoText: {
    color: '#047857',
  },
  badgePendienteText: {
    color: '#b45309',
  },
  conceptoText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
    marginVertical: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 10,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reciboText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0047a6',
  },
  horaText: {
    fontSize: 12,
    color: '#94a3b8',
    marginLeft: 4,
  },
  metodoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metodoPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  btnCobrarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d97706',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  btnCobrarPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#334155',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 30,
  },
  fabButton: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0047a6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  modalFullContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalHeaderUnified: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 16 : 14,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalCloseButtonUnified: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderTitleContainerUnified: {
    alignItems: 'center',
  },
  modalHeaderSubtitleUnified: {
    color: '#93c5fd',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  modalHeaderTitleUnified: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalFormScrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  modalCardSection: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  modalCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalCardIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  modalCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalCardSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  formInputGroup: {
    marginBottom: 14,
  },
  formLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  formRequiredAsterisk: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
    marginLeft: 3,
  },
  datePickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  datePickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  datePickerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  datePickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  datePickerPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  modernInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 48,
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  montoPrefixContainer: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
  },
  montoPrefixText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  modernTextInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },
  montoTextInput: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  metodosModernRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metodoModernChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metodoModernChipActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0047a6',
  },
  metodoModernChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  metodoModernChipTextActive: {
    color: '#0047a6',
  },
  modalActionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  modalBtnCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  modalBtnSave: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#0047a6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  modalBtnSaveText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  detailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    width: '100%',
    maxWidth: 400,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailRecibo: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  detailFecha: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  detailDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  detailTotalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  detailTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  detailTotalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0047a6',
  },
  detailPayBtn: {
    flexDirection: 'row',
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  detailPayBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  breakdownQtyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  breakdownQtyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0047a6',
  },
  breakdownUnitBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  breakdownUnitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  breakdownSubtotalBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  breakdownSubtotalText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
  },
  quickProcChip: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    minWidth: 130,
  },
  quickProcChipName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  quickProcChipSub: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
  },
  quickProcChipPrice: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#059669',
    marginTop: 3,
  },
  detailTableCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginVertical: 10,
  },
  detailTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  detailTableTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0047a6',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingBottom: 6,
  },
  tableColHeader: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  tableDataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  tableValueConcepto: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  tableValueText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '600',
  },
  tableValueSubtotal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
  },
  patientPickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  patientPickCardActive: {
    borderColor: '#0047a6',
    backgroundColor: '#eff6ff',
  },
  patientPickAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  patientPickAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0047a6',
  },
  patientPickName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  patientPickExp: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
});
