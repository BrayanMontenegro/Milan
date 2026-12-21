import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  Platform,
  Alert,
  ActivityIndicator
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { useFocusEffect } from '@web/navigation-hooks';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../database/supabase';

export default function CajaScreen({ navigation, route }) {
  const { perfil, usuario } = useAuth();
  const insets = useSafeAreaInsets();

  const [filtroCobros, setFiltroCobros] = useState('PENDIENTE');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(false);

  const [cobros, setCobros] = useState([]);

  const [modalDetalleCobro, setModalDetalleCobro] = useState(null);
  const [modalConfirmarCobro, setModalConfirmarCobro] = useState(false);
  const [itemParaCobrar, setItemParaCobrar] = useState(null);
  const [metodoCobroRapido, setMetodoCobroRapido] = useState('EFECTIVO');
  const [referenciaCobroRapido, setReferenciaCobroRapido] = useState('');
  const [guardandoCobroRapido, setGuardandoCobroRapido] = useState(false);

  const cargarDatos = async () => {
    try {
      setCargando(true);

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
              especialidades (nombre)
            )
          ),
          usuarios (
            id_usuario,
            nombres,
            apellidos
          )
        `)
        .order('fecha_pago', { ascending: false });

      if (errPagos) console.error('Error al cargar pagos_caja:', errPagos);

      const listaPagos = pagosData || [];

      const mapaPagosPorConsulta = new Map();
      listaPagos.forEach(p => {
        if (p.id_consulta) {
          mapaPagosPorConsulta.set(p.id_consulta, p);
        }
      });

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
              especialidades (nombre)
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (errProc) console.error('Error al cargar procedimientos_consulta:', errProc);

      const procList = procData || [];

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
            concepto: p.consultas?.motivo_consulta ? `Consulta: ${p.consultas.motivo_consulta}` : 'Cobro Directo en Caja',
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

      const todosCobros = [...cobrosProcedimientos, ...pagosDirectos].sort((a, b) => {
        const strA = `${a.fecha || '2000-01-01'} ${a.hora || '00:00'}`;
        const strB = `${b.fecha || '2000-01-01'} ${b.hora || '00:00'}`;
        return strB.localeCompare(strA);
      });
      setCobros(todosCobros);

    } catch (err) {
      console.error('Error cargando datos de CajaScreen:', err);
    } finally {
      setCargando(false);
    }
  };

  // ✅ Sin RNStatusBar.setBarStyle/setBackgroundColor — se maneja con <StatusBar />
  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [])
  );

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

  const cantidadPendientes = useMemo(
    () => cobros.filter(c => c.estado === 'PENDIENTE').length,
    [cobros]
  );

  const cobrosFiltrados = useMemo(() => {
    return cobros.filter(c => {
      const matchEstado = filtroCobros === 'TODOS' || c.estado === filtroCobros;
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
  }, [cobros, filtroCobros, busqueda]);

  const handleAbrirCobroInmediato = (item) => {
    if (!item.id_paciente) {
      Alert.alert('Atención', 'Este registro no tiene un paciente válido asociado para emitir el comprobante.');
      return;
    }
    setItemParaCobrar(item);
    setMetodoCobroRapido('EFECTIVO');
    setReferenciaCobroRapido('');
    setModalConfirmarCobro(true);
  };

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

      if (error) throw error;

      setModalConfirmarCobro(false);
      if (modalDetalleCobro && modalDetalleCobro.id === itemParaCobrar.id) {
        setModalDetalleCobro(null);
      }

      const numRecibo = `REC-${String(data.codigo_comprobante).padStart(4, '0')}`;
      Alert.alert('¡Cobro Exitoso!', `Pago registrado en caja con Comprobante N° ${numRecibo}.`);
      await cargarDatos();
    } catch (err) {
      console.error('Error registrando pago en caja:', err);
      Alert.alert('Error', err?.message || 'No se pudo registrar el pago en caja.');
    } finally {
      setGuardandoCobroRapido(false);
    }
  };

  const renderItemCobro = ({ item }) => {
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

      {/* Hero Header con Safe Area condicional por plataforma */}
      <View
        style={[
          styles.heroSection,
          { paddingTop: Platform.OS === 'ios' ? insets.top + 4 : 12 },
        ]}
      >
        <View style={styles.heroContent}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroSubtitle}>Control Financiero & Facturación</Text>
              <Text style={styles.heroTitle}>Caja General</Text>
            </View>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusPillText}>Caja Abierta</Text>
            </View>
          </View>

          <View style={styles.balanceContainer}>
            <Text style={styles.balanceLabel}>Total Recaudado</Text>
            <Text style={styles.balanceAmount}>
              C$ {totalRecaudado.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statIconCircleIngreso}>
                <Feather name="check-circle" size={13} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.statLabel}>Recaudado</Text>
                <Text style={styles.statValIngreso} numberOfLines={1}>
                  C$ {totalRecaudado.toLocaleString('es-NI', { maximumFractionDigits: 0 })}
                </Text>
              </View>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statIconCircleAmbar}>
                <Feather name="clock" size={13} color="#d97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.statLabel}>Por Cobrar</Text>
                <Text style={styles.statValAmbar} numberOfLines={1}>
                  C$ {totalPendiente.toLocaleString('es-NI', { maximumFractionDigits: 0 })}
                </Text>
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

      <View style={styles.mainContainer}>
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

        <View style={styles.tabsRow}>
          {[
            { id: 'PENDIENTE', label: 'Por Cobrar', count: cobros.filter(c => c.estado === 'PENDIENTE').length },
            { id: 'PAGADO', label: 'Pagados', count: cobros.filter(c => c.estado === 'PAGADO').length },
            { id: 'TODOS', label: 'Todos', count: cobros.length },
          ].map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabChip, filtroCobros === tab.id && styles.tabChipActive]}
              activeOpacity={0.8}
              onPress={() => setFiltroCobros(tab.id)}
            >
              <Text style={[styles.tabChipText, filtroCobros === tab.id && styles.tabChipTextActive]}>
                {tab.label} ({tab.count})
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {cargando ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#0047a6" />
            <Text style={{ marginTop: 10, color: '#64748b', fontSize: 13, fontWeight: '600' }}>
              Actualizando datos de caja...
            </Text>
          </View>
        ) : cobrosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name={filtroCobros === 'PENDIENTE' ? 'check-circle-outline' : 'receipt-text-outline'}
              size={48}
              color={filtroCobros === 'PENDIENTE' ? '#059669' : '#94a3b8'}
            />
            <Text style={styles.emptyTitle}>
              {filtroCobros === 'PENDIENTE'
                ? '¡No hay cobros pendientes!'
                : 'Sin cobros registrados'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filtroCobros === 'PENDIENTE'
                ? 'Todas las atenciones del especialista ya han sido cobradas.'
                : 'No hay procedimientos o atenciones con este filtro.'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={cobrosFiltrados}
            keyExtractor={item => item.id}
            renderItem={renderItemCobro}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: 30 + Math.max(insets.bottom, 10) },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
          />
        )}
      </View>

      {/* MODAL 1: CONFIRMAR COBRO INMEDIATO */}
      <Modal
        visible={modalConfirmarCobro}
        transparent
        animationType="fade"
        onRequestClose={() => !guardandoCobroRapido && setModalConfirmarCobro(false)}
      >
        <View style={[styles.modalOverlayCenter, { paddingTop: Math.max(insets.top, 20) + 10 }]}>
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

      {/* MODAL 2: DETALLE DE COBRO / VOUCHER */}
      <Modal visible={!!modalDetalleCobro} transparent animationType="fade">
        <View style={[styles.modalOverlayCenter, { paddingTop: Math.max(insets.top, 20) + 10 }]}>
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

            {modalDetalleCobro?.referencia && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Referencia / Voucher:</Text>
                <Text style={styles.detailValue}>{modalDetalleCobro.referencia}</Text>
              </View>
            )}

            {modalDetalleCobro?.cajero && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Cajero Responsable:</Text>
                <Text style={styles.detailValue}>{modalDetalleCobro.cajero}</Text>
              </View>
            )}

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

  // Hero Section (paddingTop dinámico aplicado en JSX)
  heroSection: {
    backgroundColor: '#0047a6',
    paddingBottom: 0,
  },
  heroContent: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    paddingTop: 4, // mini-respiro del contenido del hero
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
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34d399',
    marginRight: 6,
  },
  statusPillText: {
    color: '#ecfdf5',
    fontSize: 12,
    fontWeight: '700',
  },
  balanceContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  balanceLabel: {
    fontSize: 12,
    color: '#dbeafe',
    fontWeight: '600',
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statIconCircleIngreso: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ecfdf5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 7,
  },
  statIconCircleAmbar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fffbeb',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 7,
  },
  statLabel: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '600',
  },
  statValIngreso: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  statValAmbar: {
    fontSize: 13,
    fontWeight: '800',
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
    paddingTop: 8,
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
    // paddingBottom dinámico aplicado en JSX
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
    paddingVertical: 50,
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
  /* Modal Overlay — paddingTop dinámico aplicado en JSX */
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
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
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
  modernTextInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },
});