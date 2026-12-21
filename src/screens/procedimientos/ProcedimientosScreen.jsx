import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@web/navigation-hooks';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Platform,
  Keyboard,
  Alert,
  Switch,
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import { useAuth } from '../../context/AuthContext';
import ProcedimientoEspecialistaModal from '../../components/procedimientos/ProcedimientoEspecialistaModal';
import ProcedimientoDetalleModal from '../../components/procedimientos/ProcedimientoDetalleModal';

export default function ProcedimientosScreen({ navigation }) {
  const { usuario, perfil } = useAuth();
  const insets = useSafeAreaInsets();

  const nombreRol = perfil?.roles?.nombre?.toUpperCase() || '';
  const esAdmin = nombreRol === 'ADMINISTRADOR' || nombreRol === 'ADMIN';
  const esEspecialista = nombreRol === 'ESPECIALISTA' || nombreRol === 'MEDICO';

  const [tabActiva, setTabActiva] = useState('CATALOGO');

  const [especialistaActual, setEspecialistaActual] = useState(null);
  const [todosEspecialistas, setTodosEspecialistas] = useState([]);
  const [idEspecialistaFiltro, setIdEspecialistaFiltro] = useState(null);

  const [misProcedimientos, setMisProcedimientos] = useState([]);
  const [procedimientosConsulta, setProcedimientosConsulta] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstadoCatalogo, setFiltroEstadoCatalogo] = useState('TODOS');
  const [filtroTipoRealizados, setFiltroTipoRealizados] = useState('');

  const [modalEspecialistaVisible, setModalEspecialistaVisible] = useState(false);
  const [procedimientoAEditar, setProcedimientoAEditar] = useState(null);
  const [modalDetalleConsultaVisible, setModalDetalleConsultaVisible] = useState(false);
  const [procedimientoConsultaSel, setProcedimientoConsultaSel] = useState(null);

  const normalizarTexto = (texto) => {
    if (!texto) return '';
    return texto
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

  const cargarEspecialistas = async () => {
    try {
      const { data, error } = await supabase
        .from('especialistas')
        .select(`
          id_especialista,
          nombres,
          apellidos,
          id_usuario,
          especialidades (
            id_especialidad,
            nombre
          )
        `)
        .order('nombres', { ascending: true });

      if (error) throw error;
      const list = data || [];
      setTodosEspecialistas(list);

      if (usuario?.id) {
        const miEsp = list.find((e) => e.id_usuario === usuario.id);
        if (miEsp) {
          setEspecialistaActual(miEsp);
          setIdEspecialistaFiltro(miEsp.id_especialista);
          return miEsp;
        }
      }

      if (list.length > 0) {
        setIdEspecialistaFiltro(list[0].id_especialista);
        return list[0];
      }
      return null;
    } catch (err) {
      console.error('Error al cargar especialistas en ProcedimientosScreen:', err);
      return null;
    }
  };

  const cargarCatalogoEspecialistas = async (filtroIdEsp) => {
    try {
      let query = supabase
        .from('procedimientos_especialistas')
        .select(`
          id_procedimiento_especialista,
          id_especialista,
          nombre,
          descripcion,
          precio,
          activo,
          created_at,
          updated_at,
          especialistas (
            id_especialista,
            nombres,
            apellidos,
            especialidades (
              nombre
            )
          )
        `)
        .order('nombre', { ascending: true });

      if (filtroIdEsp && filtroIdEsp !== 'TODOS') {
        query = query.eq('id_especialista', filtroIdEsp);
      }

      const { data, error } = await query;
      if (error) throw error;
      setMisProcedimientos(data || []);
      return data || [];
    } catch (err) {
      console.error('Error al cargar procedimientos_especialistas:', err);
      return [];
    }
  };

  const cargarProcedimientosRealizados = async () => {
    try {
      const { data, error } = await supabase
        .from('procedimientos_consulta')
        .select(`
          id_procedimiento,
          id_consulta,
          nombre,
          descripcion,
          observaciones,
          id_procedimiento_especialista,
          cantidad,
          precio_unitario,
          subtotal,
          created_at,
          procedimientos_especialistas (
            id_procedimiento_especialista,
            nombre,
            precio
          ),
          consultas (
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
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const list = data || [];
      setProcedimientosConsulta(list);
      return list;
    } catch (err) {
      console.error('Error cargando procedimientos_consulta:', err);
      return [];
    }
  };

  const recargarTodo = async (filtroEsp = idEspecialistaFiltro) => {
    try {
      setCargando(true);
      await Promise.all([
        cargarCatalogoEspecialistas(filtroEsp),
        cargarProcedimientosRealizados(),
      ]);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const init = async () => {
        const esp = await cargarEspecialistas();
        const idAUsar = esp?.id_especialista || null;
        if (isMounted) {
          await recargarTodo(idAUsar);
        }
      };
      init();
      return () => {
        isMounted = false;
      };
    }, [usuario?.id])
  );

  const onRefresh = () => {
    setRefrescando(true);
    recargarTodo(idEspecialistaFiltro);
  };

  const handleToggleActivo = async (item) => {
    try {
      const nuevoEstado = !item.activo;
      setMisProcedimientos((prev) =>
        prev.map((p) =>
          p.id_procedimiento_especialista === item.id_procedimiento_especialista
            ? { ...p, activo: nuevoEstado }
            : p
        )
      );

      const { error } = await supabase
        .from('procedimientos_especialistas')
        .update({ activo: nuevoEstado, updated_at: new Date().toISOString() })
        .eq('id_procedimiento_especialista', item.id_procedimiento_especialista);

      if (error) {
        throw error;
      }
    } catch (err) {
      console.error('Error al actualizar estado:', err);
      Alert.alert('Error', 'No se pudo actualizar el estado del procedimiento.');
      recargarTodo(idEspecialistaFiltro);
    }
  };

  const handleEliminarCatalogo = (item) => {
    Alert.alert(
      'Eliminar Procedimiento',
      `¿Deseas eliminar "${item.nombre}" de tu catálogo de procedimientos? Si ya fue usado en consultas anteriores, se recomienda pausarlo en vez de eliminarlo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Pausar (Recomendado)',
          onPress: () => {
            if (item.activo) handleToggleActivo(item);
          },
        },
        {
          text: 'Eliminar permanentemente',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('procedimientos_especialistas')
                .delete()
                .eq('id_procedimiento_especialista', item.id_procedimiento_especialista);

              if (error) {
                if (error.code === '23503' || error.message?.includes('foreign key')) {
                  Alert.alert(
                    'No se puede eliminar',
                    'Este procedimiento ya está registrado en consultas médicas anteriores. Se ha desactivado para que no aparezca en nuevas consultas.'
                  );
                  await supabase
                    .from('procedimientos_especialistas')
                    .update({ activo: false })
                    .eq('id_procedimiento_especialista', item.id_procedimiento_especialista);
                  recargarTodo(idEspecialistaFiltro);
                  return;
                }
                throw error;
              }

              Alert.alert('Éxito', 'Procedimiento eliminado del catálogo.');
              recargarTodo(idEspecialistaFiltro);
            } catch (err) {
              console.error('Error al eliminar procedimiento_especialista:', err);
              Alert.alert('Error', err?.message || 'No se pudo eliminar el procedimiento.');
            }
          },
        },
      ]
    );
  };

  const handleAbrirNuevo = () => {
    setProcedimientoAEditar(null);
    setModalEspecialistaVisible(true);
  };

  const handleAbrirEditar = (item) => {
    setProcedimientoAEditar(item);
    setModalEspecialistaVisible(true);
  };

  const catalogoFiltrado = useMemo(() => {
    let resultado = misProcedimientos;

    if (busqueda.trim()) {
      const q = normalizarTexto(busqueda);
      resultado = resultado.filter((p) => {
        const nom = normalizarTexto(p.nombre || '');
        const desc = normalizarTexto(p.descripcion || '');
        const doc = normalizarTexto(
          `${p.especialistas?.nombres || ''} ${p.especialistas?.apellidos || ''}`
        );
        return nom.includes(q) || desc.includes(q) || doc.includes(q);
      });
    }

    if (filtroEstadoCatalogo === 'ACTIVOS') {
      resultado = resultado.filter((p) => p.activo);
    } else if (filtroEstadoCatalogo === 'INACTIVOS') {
      resultado = resultado.filter((p) => !p.activo);
    }

    return resultado;
  }, [misProcedimientos, busqueda, filtroEstadoCatalogo]);

  const realizadosFiltrados = useMemo(() => {
    let resultado = procedimientosConsulta;

    if (busqueda.trim()) {
      const q = normalizarTexto(busqueda);
      resultado = resultado.filter((p) => {
        const nom = normalizarTexto(p.nombre || '');
        const desc = normalizarTexto(p.descripcion || '');
        const obs = normalizarTexto(p.observaciones || '');
        const pac = normalizarTexto(
          `${p.consultas?.pacientes?.nombres || ''} ${p.consultas?.pacientes?.apellidos || ''}`
        );
        const exp = normalizarTexto(p.consultas?.pacientes?.codigo_expediente || '');
        const doc = normalizarTexto(
          `${p.consultas?.especialistas?.nombres || ''} ${p.consultas?.especialistas?.apellidos || ''}`
        );
        const diag = normalizarTexto(p.consultas?.diagnostico || '');

        return (
          nom.includes(q) ||
          desc.includes(q) ||
          obs.includes(q) ||
          pac.includes(q) ||
          exp.includes(q) ||
          doc.includes(q) ||
          diag.includes(q)
        );
      });
    }

    if (filtroTipoRealizados === 'CON_OBS') {
      resultado = resultado.filter((p) => !!p.observaciones?.trim());
    } else if (filtroTipoRealizados === 'SIN_OBS') {
      resultado = resultado.filter((p) => !p.observaciones?.trim());
    }

    return resultado;
  }, [procedimientosConsulta, busqueda, filtroTipoRealizados]);

  const totalEnCatalogo = misProcedimientos.length;
  const activosEnCatalogo = useMemo(
    () => misProcedimientos.filter((p) => p.activo).length,
    [misProcedimientos]
  );
  const totalFacturadoRealizados = useMemo(() => {
    return procedimientosConsulta.reduce(
      (acc, p) => acc + (Number(p.subtotal) || 0),
      0
    );
  }, [procedimientosConsulta]);

  const formatearFecha = (fecha) => {
    if (!fecha) return 'Sin fecha';
    try {
      return new Date(fecha).toLocaleDateString('es-NI', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return fecha;
    }
  };

  const renderItemCatalogo = ({ item }) => {
    const doctor = item.especialistas;
    const nombreDoc = doctor ? `Dr/a. ${doctor.nombres || ''} ${doctor.apellidos || ''}`.trim() : null;
    const precioNum = Number(item.precio || 0);

    return (
      <View style={styles.cardContainer}>
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={[styles.avatarCircle, !item.activo && styles.avatarCircleInactive]}>
              <MaterialCommunityIcons
                name="needle"
                size={20}
                color={item.activo ? '#0047a6' : '#94a3b8'}
              />
            </View>
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.headerTitleRow}>
              <Text style={[styles.procedimientoTitle, !item.activo && styles.textInactive]} numberOfLines={1}>
                {item.nombre}
              </Text>
              <View style={[styles.badgePrecio, !item.activo && styles.badgePrecioInactive]}>
                <Text style={[styles.badgePrecioText, !item.activo && styles.badgePrecioTextInactive]}>
                  C$ {precioNum.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>

            {nombreDoc ? (
              <View style={styles.doctorBadgeRow}>
                <FontAwesome5 name="user-md" size={11} color="#0047a6" style={{ marginRight: 5 }} />
                <Text style={styles.doctorBadgeText} numberOfLines={1}>
                  {nombreDoc} {doctor.especialidades?.nombre ? `• ${doctor.especialidades.nombre}` : ''}
                </Text>
              </View>
            ) : null}

            {item.descripcion ? (
              <Text style={styles.descriptionSnippet} numberOfLines={2}>
                {item.descripcion}
              </Text>
            ) : null}

            <View style={styles.catalogoFooterRow}>
              <View
                style={[
                  styles.statusBadge,
                  item.activo ? styles.statusBadgeActive : styles.statusBadgeInactive,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    item.activo ? styles.statusDotActive : styles.statusDotInactive,
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    item.activo ? styles.statusBadgeTextActive : styles.statusBadgeTextInactive,
                  ]}
                >
                  {item.activo ? 'Disponible en Consultas' : 'Pausado'}
                </Text>
              </View>

              <View style={styles.actionButtonsRow}>
                <TouchableOpacity
                  style={styles.actionBtnEdit}
                  activeOpacity={0.8}
                  onPress={() => handleAbrirEditar(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Feather name="edit-2" size={14} color="#0047a6" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionBtnDelete}
                  activeOpacity={0.8}
                  onPress={() => handleEliminarCatalogo(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Feather name="trash-2" size={14} color="#ef4444" />
                </TouchableOpacity>

                <Switch
                  value={item.activo}
                  onValueChange={() => handleToggleActivo(item)}
                  trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
                  thumbColor={item.activo ? '#0047a6' : '#f1f5f9'}
                  style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }], marginLeft: 4 }}
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderItemRealizado = ({ item }) => {
    const paciente = item.consultas?.pacientes || {};
    const doctor = item.consultas?.especialistas || {};
    const nombrePaciente = `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim() || 'Consulta médica';
    const nombreDoctor = `${doctor.nombres || ''} ${doctor.apellidos || ''}`.trim();
    const fecha = item.consultas?.fecha_consulta || item.created_at;
    const subtotalItem = Number(
      item.subtotal || ((item.cantidad || 1) * (item.precio_unitario || 0))
    );

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.85}
        onPress={() => {
          setProcedimientoConsultaSel(item);
          setModalDetalleConsultaVisible(true);
        }}
      >
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <MaterialCommunityIcons name="clipboard-check-outline" size={20} color="#0047a6" />
            </View>
          </View>

          <View style={styles.cardInfo}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.procedimientoTitle} numberOfLines={1}>
                {item.nombre}
              </Text>
              <View style={styles.badgePrecio}>
                <Text style={styles.badgePrecioText}>
                  C$ {subtotalItem.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                </Text>
              </View>
            </View>

            <View style={styles.patientRow}>
              <Feather name="user" size={11} color="#0047a6" style={{ marginRight: 5 }} />
              <Text style={styles.patientName} numberOfLines={1}>
                {nombrePaciente}
                {paciente.codigo_expediente ? (
                  <Text style={styles.expedienteText}> • Exp: {paciente.codigo_expediente}</Text>
                ) : null}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.dateBadge}>
                <Feather name="calendar" size={10} color="#64748b" style={{ marginRight: 4 }} />
                <Text style={styles.dateText}>{formatearFecha(fecha)}</Text>
              </View>

              {nombreDoctor ? (
                <View style={styles.doctorBadge}>
                  <FontAwesome5 name="user-md" size={10} color="#0047a6" style={{ marginRight: 4 }} />
                  <Text style={styles.doctorText} numberOfLines={1}>
                    Dr/a. {nombreDoctor}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.pricingMetaRow}>
              <View style={styles.qtyPill}>
                <Text style={styles.qtyPillText}>Cantidad: {item.cantidad || 1}</Text>
              </View>
              {item.precio_unitario ? (
                <Text style={styles.unitPriceText}>
                  Unit: C$ {Number(item.precio_unitario).toLocaleString('es-NI')}
                </Text>
              ) : null}
            </View>

            {item.observaciones ? (
              <View style={styles.obsPill}>
                <Feather name="info" size={11} color="#0284c7" style={{ marginRight: 4 }} />
                <Text style={styles.obsPillText} numberOfLines={1}>
                  {item.observaciones}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.chevronCol}>
            <View style={styles.chevronCircle}>
              <Feather name="chevron-right" size={16} color="#94a3b8" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      {/* ========================================================
          1. HERO HEADER AZUL CLÍNICO (con safe area)
          ======================================================== */}
      <View style={[styles.heroSection, { paddingTop: insets.top + 12 }]}>
        <View style={styles.heroContent}>
          <View style={styles.heroTitleContainer}>
            <View style={styles.heroBadgeRow}>
              <MaterialCommunityIcons name="needle" size={13} color="#93c5fd" style={{ marginRight: 5 }} />
              <Text style={styles.heroSubtitle}>Tarifario Clínico y Procedimientos</Text>
            </View>
            <Text style={styles.heroTitle}>Procedimientos</Text>
          </View>

          {esAdmin && todosEspecialistas.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.especialistasScroll}
            >
              <TouchableOpacity
                style={[
                  styles.espChip,
                  idEspecialistaFiltro === 'TODOS' && styles.espChipActive,
                ]}
                onPress={() => {
                  setIdEspecialistaFiltro('TODOS');
                  cargarCatalogoEspecialistas('TODOS');
                }}
              >
                <Text
                  style={[
                    styles.espChipText,
                    idEspecialistaFiltro === 'TODOS' && styles.espChipTextActive,
                  ]}
                >
                  Todos los especialistas
                </Text>
              </TouchableOpacity>
              {todosEspecialistas.map((esp) => (
                <TouchableOpacity
                  key={esp.id_especialista}
                  style={[
                    styles.espChip,
                    idEspecialistaFiltro === esp.id_especialista && styles.espChipActive,
                  ]}
                  onPress={() => {
                    setIdEspecialistaFiltro(esp.id_especialista);
                    setEspecialistaActual(esp);
                    cargarCatalogoEspecialistas(esp.id_especialista);
                  }}
                >
                  <Text
                    style={[
                      styles.espChipText,
                      idEspecialistaFiltro === esp.id_especialista && styles.espChipTextActive,
                    ]}
                  >
                    Dr/a. {esp.nombres} ({esp.especialidades?.nombre || 'General'})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tabButton, tabActiva === 'CATALOGO' && styles.tabButtonActive]}
              activeOpacity={0.8}
              onPress={() => setTabActiva('CATALOGO')}
            >
              <MaterialCommunityIcons
                name="format-list-checks"
                size={16}
                color={tabActiva === 'CATALOGO' ? '#0047a6' : '#93c5fd'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabButtonText, tabActiva === 'CATALOGO' && styles.tabButtonTextActive]}>
                Mis Procedimientos ({misProcedimientos.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, tabActiva === 'REALIZADOS' && styles.tabButtonActive]}
              activeOpacity={0.8}
              onPress={() => setTabActiva('REALIZADOS')}
            >
              <MaterialCommunityIcons
                name="history"
                size={16}
                color={tabActiva === 'REALIZADOS' ? '#0047a6' : '#93c5fd'}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.tabButtonText, tabActiva === 'REALIZADOS' && styles.tabButtonTextActive]}>
                Historial Realizados ({procedimientosConsulta.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ========================================================
          2. BARRA DE BÚSQUEDA Y FILTROS
          ======================================================== */}
      <View style={styles.searchBarWrapper}>
        <View style={styles.searchCard}>
          <Feather name="search" size={16} color="#0047a6" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder={
              tabActiva === 'CATALOGO'
                ? 'Buscar en catálogo de procedimientos...'
                : 'Buscar por paciente, procedimiento o expediente...'
            }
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

        {tabActiva === 'CATALOGO' ? (
          <View style={styles.subFilterRow}>
            <TouchableOpacity
              style={[
                styles.subFilterChip,
                filtroEstadoCatalogo === 'TODOS' && styles.subFilterChipActive,
              ]}
              onPress={() => setFiltroEstadoCatalogo('TODOS')}
            >
              <Text
                style={[
                  styles.subFilterChipText,
                  filtroEstadoCatalogo === 'TODOS' && styles.subFilterChipTextActive,
                ]}
              >
                Todos ({totalEnCatalogo})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.subFilterChip,
                filtroEstadoCatalogo === 'ACTIVOS' && styles.subFilterChipActive,
              ]}
              onPress={() => setFiltroEstadoCatalogo('ACTIVOS')}
            >
              <Text
                style={[
                  styles.subFilterChipText,
                  filtroEstadoCatalogo === 'ACTIVOS' && styles.subFilterChipTextActive,
                ]}
              >
                Activos ({activosEnCatalogo})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.subFilterChip,
                filtroEstadoCatalogo === 'INACTIVOS' && styles.subFilterChipActive,
              ]}
              onPress={() => setFiltroEstadoCatalogo('INACTIVOS')}
            >
              <Text
                style={[
                  styles.subFilterChipText,
                  filtroEstadoCatalogo === 'INACTIVOS' && styles.subFilterChipTextActive,
                ]}
              >
                Pausados ({totalEnCatalogo - activosEnCatalogo})
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.subFilterRow}>
            <Text style={styles.subFilterInfoText}>
              Total Facturado en Consultas:{' '}
              <Text style={{ fontWeight: '700', color: '#059669' }}>
                C$ {totalFacturadoRealizados.toLocaleString('es-NI')}
              </Text>
            </Text>
          </View>
        )}
      </View>

      {/* ========================================================
          3. LISTA PRINCIPAL
          ======================================================== */}
      {cargando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0047a6" />
          <Text style={styles.loadingText}>Cargando procedimientos...</Text>
        </View>
      ) : tabActiva === 'CATALOGO' ? (
        <FlatList
          data={catalogoFiltrado}
          keyExtractor={(item) => item.id_procedimiento_especialista}
          renderItem={renderItemCatalogo}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 90 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refrescando} onRefresh={onRefresh} colors={['#0047a6']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="needle" size={48} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No hay procedimientos en el catálogo</Text>
              <Text style={styles.emptySubtitle}>
                {busqueda
                  ? 'No se encontraron procedimientos con el término de búsqueda.'
                  : 'Crea tus procedimientos y tarifas para poder seleccionarlos rápidamente al atender consultas médicas.'}
              </Text>
              <TouchableOpacity
                style={styles.btnCrearEmpty}
                onPress={handleAbrirNuevo}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.btnCrearEmptyText}>Crear Primer Procedimiento</Text>
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <FlatList
          data={realizadosFiltrados}
          keyExtractor={(item) => item.id_procedimiento}
          renderItem={renderItemRealizado}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 30 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refrescando} onRefresh={onRefresh} colors={['#0047a6']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="clipboard-text-off-outline" size={48} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>Sin procedimientos realizados</Text>
              <Text style={styles.emptySubtitle}>
                Los procedimientos que selecciones al atender a tus pacientes aparecerán aquí con su detalle y cobro en caja.
              </Text>
            </View>
          }
        />
      )}

      {/* ========================================================
          4. FAB CIRCULAR: NUEVO PROCEDIMIENTO (con safe area)
          ======================================================== */}
      {tabActiva === 'CATALOGO' && (
        <TouchableOpacity
          style={[
            styles.fabButton,
            { bottom: Math.max(insets.bottom, 10) + 16 },
          ]}
          activeOpacity={0.85}
          onPress={handleAbrirNuevo}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="plus" size={28} color="#ffffff" />
        </TouchableOpacity>
      )}

      {/* ========================================================
          5. MODALES
          ======================================================== */}
      <ProcedimientoEspecialistaModal
        visible={modalEspecialistaVisible}
        procedimiento={procedimientoAEditar}
        especialistaActual={especialistaActual}
        todosEspecialistas={todosEspecialistas}
        esAdmin={esAdmin}
        onClose={() => setModalEspecialistaVisible(false)}
        onSaved={() => recargarTodo(idEspecialistaFiltro)}
      />

      <ProcedimientoDetalleModal
        visible={modalDetalleConsultaVisible}
        procedimiento={procedimientoConsultaSel}
        onClose={() => setModalDetalleConsultaVisible(false)}
        onStateChanged={() => recargarTodo(idEspecialistaFiltro)}
      />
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
    paddingHorizontal: 16,
    // paddingTop dinámico aplicado inline con insets.top
    paddingBottom: 14,
  },
  heroContent: {
    gap: 12,
  },
  heroTitleContainer: {},
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  heroSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#93c5fd',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  especialistasScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  espChip: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  espChipActive: {
    backgroundColor: '#ffffff',
  },
  espChipText: {
    fontSize: 12,
    color: '#e2e8f0',
    fontWeight: '600',
  },
  espChipTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#bae6fd',
  },
  tabButtonTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  searchBarWrapper: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
  },
  subFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  subFilterChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
  },
  subFilterChipActive: {
    backgroundColor: '#dbeafe',
  },
  subFilterChipText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  subFilterChipTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  subFilterInfoText: {
    fontSize: 12,
    color: '#475569',
  },
  listContent: {
    padding: 16,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  cardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 3 },
      android: { elevation: 2 },
    }),
  },
  cardMain: {
    flexDirection: 'row',
    padding: 14,
  },
  avatarWrapper: {
    marginRight: 12,
    justifyContent: 'flex-start',
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarCircleInactive: {
    backgroundColor: '#f1f5f9',
  },
  cardInfo: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  procedimientoTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
    marginRight: 8,
  },
  textInactive: {
    color: '#64748b',
  },
  badgePrecio: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  badgePrecioInactive: {
    backgroundColor: '#f1f5f9',
    borderColor: '#e2e8f0',
  },
  badgePrecioText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  badgePrecioTextInactive: {
    color: '#94a3b8',
  },
  doctorBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  doctorBadgeText: {
    fontSize: 12,
    color: '#0047a6',
    fontWeight: '600',
  },
  descriptionSnippet: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 16,
    marginBottom: 8,
  },
  catalogoFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  statusBadgeActive: {
    backgroundColor: '#ecfdf5',
  },
  statusBadgeInactive: {
    backgroundColor: '#fef2f2',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusDotActive: {
    backgroundColor: '#10b981',
  },
  statusDotInactive: {
    backgroundColor: '#ef4444',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadgeTextActive: {
    color: '#059669',
  },
  statusBadgeTextInactive: {
    color: '#dc2626',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtnEdit: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnDelete: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fef2f2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  patientName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  expedienteText: {
    color: '#64748b',
    fontWeight: '400',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 11,
    color: '#64748b',
  },
  doctorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doctorText: {
    fontSize: 11,
    color: '#0047a6',
    fontWeight: '500',
  },
  pricingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  qtyPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  qtyPillText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  unitPriceText: {
    fontSize: 11,
    color: '#64748b',
  },
  obsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 4,
  },
  obsPillText: {
    fontSize: 11,
    color: '#0369a1',
    flex: 1,
  },
  chevronCol: {
    justifyContent: 'center',
    paddingLeft: 8,
  },
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
    marginTop: 30,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  btnCrearEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0047a6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginTop: 16,
  },
  btnCrearEmptyText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  // ✅ FAB Circular (solo icono "+")
  fabButton: {
    position: 'absolute',
    right: 20,
    // bottom dinámico aplicado inline con insets.bottom
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#0047a6',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#0047a6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
});