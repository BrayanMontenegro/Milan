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
  Modal,
  Platform,
  Keyboard
} from '@web/primitives';
import { useSafeAreaInsets } from '@web/safe-area';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, MaterialCommunityIcons, FontAwesome5 } from '@web/icons';
import { supabase } from '../../database/supabase';
import EspecialistaFormModal from '../../components/especialistas/EspecialistaFormModal';
import EspecialistaDetalleModal from '../../components/especialistas/EspecialistaDetalleModal';

export default function EspecialistasScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [especialistas, setEspecialistas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEspecialidad, setFiltroEspecialidad] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [busquedaEspecialidadModal, setBusquedaEspecialidadModal] = useState('');

  const [especialidadesDisponibles, setEspecialidadesDisponibles] = useState([]);

  const [modalVisible, setModalVisible] = useState(null);
  const [modalFormVisible, setModalFormVisible] = useState(false);
  const [modalDetalleVisible, setModalDetalleVisible] = useState(false);
  const [especialistaSeleccionado, setEspecialistaSeleccionado] = useState(null);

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
          codigo_profesional,
          telefono,
          correo,
          activo,
          created_at,
          updated_at,
          id_especialidad,
          especialidades (
            id_especialidad,
            nombre,
            descripcion
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error cargando especialistas:', error);
        return [];
      }

      const list = data || [];
      setEspecialistas(list);

      const especialidadesSet = new Set();
      list.forEach(e => {
        if (e.especialidades?.nombre) {
          especialidadesSet.add(e.especialidades.nombre);
        }
      });
      setEspecialidadesDisponibles([...especialidadesSet].sort());

      return list;
    } catch (error) {
      console.error('Error en cargarEspecialistas:', error);
      return [];
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarEspecialistas();
    }, [])
  );

  const onRefresh = () => {
    setRefrescando(true);
    cargarEspecialistas();
  };

  const especialistasFiltrados = useMemo(() => {
    let resultado = especialistas;

    if (busqueda.trim()) {
      const q = normalizarTexto(busqueda);
      resultado = resultado.filter(e => {
        const nombreCompleto = normalizarTexto(`${e.nombres || ''} ${e.apellidos || ''}`);
        const codigo = normalizarTexto(e.codigo_profesional || '');
        const esp = normalizarTexto(e.especialidades?.nombre || '');
        const tel = normalizarTexto(e.telefono || '');
        const email = normalizarTexto(e.correo || '');

        return (
          nombreCompleto.includes(q) ||
          codigo.includes(q) ||
          esp.includes(q) ||
          tel.includes(q) ||
          email.includes(q)
        );
      });
    }

    if (filtroEspecialidad) {
      resultado = resultado.filter(e => e.especialidades?.nombre === filtroEspecialidad);
    }

    if (filtroEstado === 'Activo') {
      resultado = resultado.filter(e => e.activo === true);
    } else if (filtroEstado === 'Inactivo') {
      resultado = resultado.filter(e => e.activo === false);
    }

    return resultado;
  }, [busqueda, filtroEspecialidad, filtroEstado, especialistas]);

  const totalEspecialistas = especialistas.length;
  const especialistasActivos = especialistas.filter(e => e.activo === true).length;
  const especialistasInactivos = especialistas.filter(e => e.activo === false).length;

  const hayFiltrosActivos = Boolean(busqueda.trim() || filtroEspecialidad || filtroEstado);

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroEspecialidad('');
    setFiltroEstado('');
    Keyboard.dismiss();
  };

  const obtenerIniciales = (nombres, apellidos) => {
    const n = nombres ? nombres.charAt(0) : '';
    const a = apellidos ? apellidos.charAt(0) : '';
    return (n + a).toUpperCase() || 'DR';
  };

  const especialidadesModalFiltradas = useMemo(() => {
    if (!busquedaEspecialidadModal.trim()) return especialidadesDisponibles;
    const q = normalizarTexto(busquedaEspecialidadModal);
    return especialidadesDisponibles.filter(esp => normalizarTexto(esp).includes(q));
  }, [especialidadesDisponibles, busquedaEspecialidadModal]);

  const renderItem = ({ item }) => {
    const iniciales = obtenerIniciales(item.nombres, item.apellidos);
    const esActivo = item.activo === true;
    const nombreEspecialidad = item.especialidades?.nombre || 'Sin especialidad';

    return (
      <TouchableOpacity
        style={styles.cardContainer}
        activeOpacity={0.85}
        onPress={() => {
          setEspecialistaSeleccionado(item);
          setModalDetalleVisible(true);
        }}
      >
        <View style={styles.cardMain}>
          <View style={styles.avatarWrapper}>
            <View style={[styles.avatarCircle, !esActivo && styles.avatarCircleInactive]}>
              <Text style={[styles.avatarText, !esActivo && styles.avatarTextInactive]}>
                {iniciales}
              </Text>
            </View>
            <View style={[styles.statusDotRing, esActivo ? styles.dotRingActive : styles.dotRingInactive]}>
              <View style={[styles.statusDotCore, esActivo ? styles.dotCoreActive : styles.dotCoreInactive]} />
            </View>
          </View>

          <View style={styles.cardInfo}>
            <Text style={styles.doctorName} numberOfLines={1}>
              Dr/a. {item.nombres} {item.apellidos}
            </Text>

            <View style={styles.specialtyRow}>
              <FontAwesome5 name="stethoscope" size={11} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.specialtyText} numberOfLines={1}>
                {nombreEspecialidad}
              </Text>
            </View>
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

  const renderHeader = () => (
    <View style={styles.listHeaderComponent}>
      <View style={styles.filterBarRow}>
        <TouchableOpacity
          style={[
            styles.filterDropdownPill,
            filtroEspecialidad && styles.filterDropdownPillActive
          ]}
          activeOpacity={0.8}
          onPress={() => {
            setBusquedaEspecialidadModal('');
            setModalVisible('especialidad');
          }}
        >
          <FontAwesome5
            name="stethoscope"
            size={12}
            color={filtroEspecialidad ? "#0047a6" : "#64748b"}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.filterDropdownText,
              filtroEspecialidad && styles.filterDropdownTextActive
            ]}
            numberOfLines={1}
          >
            {filtroEspecialidad || 'Especialidad'}
          </Text>
          <Feather
            name="chevron-down"
            size={14}
            color={filtroEspecialidad ? "#0047a6" : "#94a3b8"}
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterDropdownPill,
            filtroEstado && styles.filterDropdownPillActive
          ]}
          activeOpacity={0.8}
          onPress={() => setModalVisible('estado')}
        >
          <Feather
            name={filtroEstado === 'Inactivo' ? "user-x" : "user-check"}
            size={13}
            color={filtroEstado ? (filtroEstado === 'Activo' ? "#059669" : "#dc2626") : "#64748b"}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.filterDropdownText,
              filtroEstado && (filtroEstado === 'Activo' ? { color: '#059669', fontWeight: '700' } : { color: '#dc2626', fontWeight: '700' })
            ]}
            numberOfLines={1}
          >
            {filtroEstado || 'Estado'}
          </Text>
          <Feather
            name="chevron-down"
            size={14}
            color={filtroEstado ? "#0047a6" : "#94a3b8"}
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>

        {hayFiltrosActivos && (
          <TouchableOpacity
            style={styles.clearFilterButton}
            onPress={limpiarFiltros}
            activeOpacity={0.8}
          >
            <Feather name="rotate-ccw" size={13} color="#dc2626" style={{ marginRight: 4 }} />
            <Text style={styles.clearFilterText}>Limpiar</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.resultsInfoRow}>
        <View style={styles.resultsCountBadge}>
          <Text style={styles.resultsCountText}>
            <Text style={styles.resultsCountBold}>{especialistasFiltrados.length}</Text> {especialistasFiltrados.length === 1 ? 'médico especialista' : 'médicos especialistas'}
          </Text>
        </View>

        <View style={styles.activeTagsWrapper}>
          {filtroEspecialidad ? (
            <TouchableOpacity
              style={styles.activeTagPill}
              onPress={() => setFiltroEspecialidad('')}
              activeOpacity={0.8}
            >
              <Text style={styles.activeTagText} numberOfLines={1}>{filtroEspecialidad}</Text>
              <Feather name="x" size={11} color="#0047a6" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          ) : null}

          {filtroEstado ? (
            <TouchableOpacity
              style={[styles.activeTagPill, filtroEstado === 'Activo' ? styles.activeTagPillGreen : styles.activeTagPillRed]}
              onPress={() => setFiltroEstado('')}
              activeOpacity={0.8}
            >
              <Text style={[styles.activeTagText, filtroEstado === 'Activo' ? { color: '#059669' } : { color: '#dc2626' }]}>
                {filtroEstado}
              </Text>
              <Feather
                name="x"
                size={11}
                color={filtroEstado === 'Activo' ? "#059669" : "#dc2626"}
                style={{ marginLeft: 4 }}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );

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
        <View style={styles.heroGlowWide} pointerEvents="none" />
        <View style={styles.heroGlowRight} pointerEvents="none" />

        <View style={styles.heroContent}>
          <View style={styles.heroTitleContainer}>
            <View style={styles.heroBadgeRow}>
              <Feather name="shield" size={11} color="#93c5fd" style={{ marginRight: 5 }} />
              <Text style={styles.heroSubtitle}>Directorio Médico Clínico</Text>
            </View>
            <Text style={styles.heroTitle}>Especialistas</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.metricsScrollView}
          >
            <TouchableOpacity
              style={[
                styles.metricChip,
                !filtroEstado && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado('')}
            >
              <Feather
                name="users"
                size={13}
                color={!filtroEstado ? "#0047a6" : "#bae6fd"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, !filtroEstado && styles.metricChipCountActive]}>
                {totalEspecialistas}
              </Text>
              <Text style={[styles.metricChipLabel, !filtroEstado && styles.metricChipLabelActive]}>
                Todos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricChip,
                filtroEstado === 'Activo' && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado(filtroEstado === 'Activo' ? '' : 'Activo')}
            >
              <Feather
                name="user-check"
                size={13}
                color={filtroEstado === 'Activo' ? "#059669" : "#86efac"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, filtroEstado === 'Activo' && styles.metricChipCountActive]}>
                {especialistasActivos}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'Activo' && styles.metricChipLabelActive]}>
                Activos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.metricChip,
                filtroEstado === 'Inactivo' && styles.metricChipActive
              ]}
              activeOpacity={0.75}
              onPress={() => setFiltroEstado(filtroEstado === 'Inactivo' ? '' : 'Inactivo')}
            >
              <Feather
                name="user-x"
                size={13}
                color={filtroEstado === 'Inactivo' ? "#dc2626" : "#fca5a5"}
                style={{ marginRight: 6 }}
              />
              <Text style={[styles.metricChipCount, filtroEstado === 'Inactivo' && styles.metricChipCountActive]}>
                {especialistasInactivos}
              </Text>
              <Text style={[styles.metricChipLabel, filtroEstado === 'Inactivo' && styles.metricChipLabelActive]}>
                Inactivos
              </Text>
            </TouchableOpacity>

            <View style={styles.metricChipStatic}>
              <FontAwesome5
                name="stethoscope"
                size={12}
                color="#cbd5e1"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.metricChipCountStatic}>
                {especialidadesDisponibles.length}
              </Text>
              <Text style={styles.metricChipLabelStatic}>
                Especialidades
              </Text>
            </View>
          </ScrollView>
        </View>

        <View style={styles.heroWaveWrapper}>
          <Svg width="100%" height={24} viewBox="0 0 400 24" preserveAspectRatio="none">
            <Path
              fill="#f8fafc"
              d="M 0,12 C 110,4 230,24 400,14 L 400,24 L 0,24 Z"
            />
          </Svg>
        </View>
      </View>

      {/* CONTENIDO PRINCIPAL */}
      <View style={styles.mainContainer}>
        <View style={styles.searchBarContainer}>
          <View style={styles.searchBar}>
            <Feather name="search" size={17} color="#0047a6" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nombre, código o especialidad..."
              placeholderTextColor="#94a3b8"
              value={busqueda}
              onChangeText={setBusqueda}
              returnKeyType="search"
              autoCorrect={false}
            />
            {busqueda.length > 0 && (
              <TouchableOpacity
                onPress={() => setBusqueda('')}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <FlatList
          data={cargando ? [] : especialistasFiltrados}
          keyExtractor={(item) => item.id_especialista.toString()}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[
            styles.listContentContainer,
            { paddingBottom: 90 + Math.max(insets.bottom, 10) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={onRefresh}
              colors={["#0047a6"]}
              tintColor="#0047a6"
            />
          }
          ListEmptyComponent={
            cargando ? (
              <View style={styles.centerLoading}>
                <ActivityIndicator size="large" color="#0047a6" />
                <Text style={styles.loadingText}>Cargando directorio de especialistas...</Text>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <FontAwesome5 name="user-md" size={36} color="#94a3b8" />
                </View>
                <Text style={styles.emptyTitle}>No se encontraron especialistas</Text>
                <Text style={styles.emptySubtitle}>
                  {hayFiltrosActivos
                    ? 'No hay especialistas que coincidan con los criterios de búsqueda o filtros aplicados.'
                    : 'Aún no hay médicos especialistas registrados en el sistema.'}
                </Text>
                {hayFiltrosActivos && (
                  <TouchableOpacity
                    style={styles.resetFiltersBtn}
                    onPress={limpiarFiltros}
                    activeOpacity={0.8}
                  >
                    <Feather name="rotate-ccw" size={14} color="#0047a6" style={{ marginRight: 6 }} />
                    <Text style={styles.resetFiltersBtnText}>Restablecer filtros</Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
        />
      </View>

      {/* FAB con Safe Area dinámica */}
      <TouchableOpacity
        style={[styles.fab, { bottom: Math.max(insets.bottom, 10) + 14 }]}
        activeOpacity={0.85}
        onPress={() => {
          setEspecialistaSeleccionado(null);
          setModalFormVisible(true);
        }}
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </TouchableOpacity>

      {/* MODAL SELECTOR DE ESPECIALIDAD */}
      <Modal
        visible={modalVisible === 'especialidad'}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(null)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalVisible(null)}
        >
          <View style={styles.modalSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />

            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalSheetTitle}>Filtrar por Especialidad</Text>
                <Text style={styles.modalSheetSubtitle}>Selecciona el área clínica médica</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(null)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {especialidadesDisponibles.length > 5 && (
              <View style={styles.modalSearchBox}>
                <Feather name="search" size={15} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalSearchInput}
                  placeholder="Buscar especialidad..."
                  value={busquedaEspecialidadModal}
                  onChangeText={setBusquedaEspecialidadModal}
                  placeholderTextColor="#94a3b8"
                />
                {busquedaEspecialidadModal.length > 0 && (
                  <TouchableOpacity onPress={() => setBusquedaEspecialidadModal('')}>
                    <Feather name="x" size={14} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <ScrollView style={styles.modalOptionsScroll} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={[
                  styles.modalOptionItem,
                  !filtroEspecialidad && styles.modalOptionItemActive
                ]}
                activeOpacity={0.7}
                onPress={() => {
                  setFiltroEspecialidad('');
                  setModalVisible(null);
                }}
              >
                <View style={styles.modalOptionLeft}>
                  <View style={[styles.modalOptionIcon, !filtroEspecialidad && styles.modalOptionIconActive]}>
                    <FontAwesome5 name="th-large" size={13} color={!filtroEspecialidad ? "#0047a6" : "#64748b"} />
                  </View>
                  <Text style={[styles.modalOptionText, !filtroEspecialidad && styles.modalOptionTextActive]}>
                    Todas las especialidades
                  </Text>
                </View>
                {!filtroEspecialidad && (
                  <Feather name="check" size={18} color="#0047a6" />
                )}
              </TouchableOpacity>

              {especialidadesModalFiltradas.map((esp) => {
                const isSelected = filtroEspecialidad === esp;
                return (
                  <TouchableOpacity
                    key={esp}
                    style={[
                      styles.modalOptionItem,
                      isSelected && styles.modalOptionItemActive
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setFiltroEspecialidad(esp);
                      setModalVisible(null);
                    }}
                  >
                    <View style={styles.modalOptionLeft}>
                      <View style={[styles.modalOptionIcon, isSelected && styles.modalOptionIconActive]}>
                        <FontAwesome5 name="stethoscope" size={13} color={isSelected ? "#0047a6" : "#64748b"} />
                      </View>
                      <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextActive]}>
                        {esp}
                      </Text>
                    </View>
                    {isSelected && (
                      <Feather name="check" size={18} color="#0047a6" />
                    )}
                  </TouchableOpacity>
                );
              })}

              {especialidadesModalFiltradas.length === 0 && (
                <View style={styles.modalEmptyOptions}>
                  <Text style={styles.modalEmptyOptionsText}>No se encontraron coincidencias.</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* MODAL SELECTOR DE ESTADO */}
      <Modal
        visible={modalVisible === 'estado'}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(null)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setModalVisible(null)}
        >
          <View style={styles.modalSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />

            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.modalSheetTitle}>Filtrar por Estado</Text>
                <Text style={styles.modalSheetSubtitle}>Disponibilidad laboral del personal</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(null)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={{ paddingVertical: 8 }}>
              {[
                { key: '', label: 'Todos los estados', icon: 'users', color: '#0047a6' },
                { key: 'Activo', label: 'Especialistas Activos', icon: 'user-check', color: '#059669' },
                { key: 'Inactivo', label: 'Especialistas Inactivos', icon: 'user-x', color: '#dc2626' }
              ].map((opt) => {
                const isSelected = filtroEstado === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key || 'todos'}
                    style={[
                      styles.modalOptionItem,
                      isSelected && styles.modalOptionItemActive
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setFiltroEstado(opt.key);
                      setModalVisible(null);
                    }}
                  >
                    <View style={styles.modalOptionLeft}>
                      <View style={[styles.modalOptionIcon, isSelected && styles.modalOptionIconActive]}>
                        <Feather name={opt.icon} size={15} color={isSelected ? opt.color : "#64748b"} />
                      </View>
                      <Text style={[styles.modalOptionText, isSelected && { color: opt.color, fontWeight: '700' }]}>
                        {opt.label}
                      </Text>
                    </View>
                    {isSelected && (
                      <Feather name="check" size={18} color={opt.color} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <EspecialistaDetalleModal
        visible={modalDetalleVisible}
        especialista={especialistaSeleccionado}
        onClose={() => setModalDetalleVisible(false)}
        onStateChanged={async () => {
          const nuevos = await cargarEspecialistas();
          if (nuevos && especialistaSeleccionado) {
            const actualizado = nuevos.find(e => e.id_especialista === especialistaSeleccionado.id_especialista);
            if (actualizado) {
              setEspecialistaSeleccionado(actualizado);
            }
          }
        }}
      />

      <EspecialistaFormModal
        visible={modalFormVisible}
        onClose={() => setModalFormVisible(false)}
        especialista={null}
        onSaved={cargarEspecialistas}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },

  // Hero Header (sin paddingTop fijo; viene de insets en JSX)
  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
  },
  heroGlowWide: {
    position: 'absolute',
    top: -60,
    left: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  heroGlowRight: {
    position: 'absolute',
    bottom: -20,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  heroContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  heroTitleContainer: {
    marginBottom: 12,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#bae6fd',
    letterSpacing: 0.2,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  metricsScrollView: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    gap: 8,
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  metricChipActive: {
    backgroundColor: '#ffffff',
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  metricChipCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
    marginRight: 5,
  },
  metricChipCountActive: {
    color: '#0047a6',
  },
  metricChipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e0f2fe',
  },
  metricChipLabelActive: {
    color: '#0047a6',
  },
  metricChipStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  metricChipCountStatic: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
    marginRight: 5,
  },
  metricChipLabelStatic: {
    fontSize: 12,
    fontWeight: '500',
    color: '#cbd5e1',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 24,
    marginTop: 6,
  },

  mainContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // Search Bar FUERA del FlatList
  searchBarContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#f8fafc',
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
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 0,
  },

  listContentContainer: {
    paddingHorizontal: 16,
    paddingTop: 4,
    // paddingBottom dinámico aplicado inline con insets.bottom
  },
  listHeaderComponent: {
    marginBottom: 8,
  },

  // FILTROS
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    marginTop: 8,
  },
  filterDropdownPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  filterDropdownPillActive: {
    borderColor: '#bfdbfe',
    backgroundColor: '#eff6ff',
  },
  filterDropdownText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterDropdownTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  clearFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },

  resultsInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 6,
  },
  resultsCountBadge: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  resultsCountText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  resultsCountBold: {
    color: '#0f172a',
    fontWeight: '700',
  },
  activeTagsWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    maxWidth: 140,
  },
  activeTagPillGreen: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  activeTagPillRed: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  activeTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0047a6',
  },

  cardContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
    overflow: 'hidden',
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarCircleInactive: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0047a6',
  },
  avatarTextInactive: {
    color: '#64748b',
  },
  statusDotRing: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotRingActive: {
    shadowColor: '#059669',
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  dotRingInactive: {
    shadowColor: '#dc2626',
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  statusDotCore: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotCoreActive: {
    backgroundColor: '#10b981',
  },
  dotCoreInactive: {
    backgroundColor: '#ef4444',
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  doctorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  specialtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  specialtyText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0047a6',
  },
  chevronCol: {
    marginLeft: 8,
  },
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },

  centerLoading: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  emptyIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  resetFiltersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  resetFiltersBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0047a6',
  },

  // FAB (sin bottom fijo; viene de insets en JSX)
  fab: {
    position: 'absolute',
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

  // MODALES BOTTOM SHEET
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    maxHeight: '75%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#cbd5e1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  modalSheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  modalSheetSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  modalOptionsScroll: {
    maxHeight: 320,
  },
  modalOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  modalOptionItemActive: {
    backgroundColor: '#eff6ff',
  },
  modalOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalOptionIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  modalOptionIconActive: {
    backgroundColor: '#dbeafe',
  },
  modalOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#334155',
    flex: 1,
  },
  modalOptionTextActive: {
    color: '#0047a6',
    fontWeight: '700',
  },
  modalEmptyOptions: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  modalEmptyOptionsText: {
    fontSize: 13,
    color: '#94a3b8',
  },
});