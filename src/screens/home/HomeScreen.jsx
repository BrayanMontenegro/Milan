import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
  StatusBar as RNStatusBar
} from '@web/primitives';
import { useFocusEffect } from '@web/navigation-hooks';
import { StatusBar } from '@web/status-bar';
import Svg, { Path } from '@web/svg';
import { Feather, Ionicons, MaterialCommunityIcons } from '@web/icons';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../database/supabase';

export default function HomeScreen({ navigation }) {
  const { perfil, usuario } = useAuth();

  let nombreUsuario = "Profesional";
  let apellidosUsuario = "";
  if (perfil?.nombres) {
    nombreUsuario = perfil.nombres;
    apellidosUsuario = perfil.apellidos || "";
  } else if (usuario?.email) {
    nombreUsuario = usuario.email.split('@')[0];
  }

  const rol = perfil?.roles?.nombre || "Personal de Salud";
  const nombreRol = (perfil?.roles?.nombre || "").toUpperCase();
  const esAdmin = nombreRol === "ADMINISTRADOR";
  const esRecepcionista = nombreRol === "RECEPCION" || nombreRol === "RECEPCIONISTA";
  const esEspecialista = nombreRol === "ESPECIALISTA" || nombreRol === "MEDICO";
  const esEnfermeria = nombreRol === "ENFERMERIA";

  const navegarSeguro = useCallback((ruta, params) => {
    if (!ruta) return;
    try {
      if (params) {
        navigation.navigate(ruta, params);
      } else {
        navigation.navigate(ruta);
      }
    } catch (err) {
      console.warn(`No se pudo navegar a ${ruta}:`, err?.message);
    }
  }, [navigation]);

  const rutaCitas = useMemo(() => {
    if (esEspecialista) return 'CitasDoctor';
    if (esEnfermeria) return 'Enfermeria';
    return 'Citas';
  }, [esEspecialista, esEnfermeria]);

  // Período activo: 'hoy' | 'semana' | 'mes' | 'todos'
  const [periodo, setPeriodo] = useState('hoy');

  const [statsPorPeriodo, setStatsPorPeriodo] = useState({
    hoy: { citas: 0, consultas: 0, pacientes: 0, especialistas: 0, citasPendientes: 0, labelCitas: 'Citas de Hoy', subCitas: 'Agenda del día', labelConsultas: 'Consultas de Hoy', subConsultas: 'Atenciones del día' },
    semana: { citas: 0, consultas: 0, pacientes: 0, especialistas: 0, citasPendientes: 0, labelCitas: 'Citas Semanales', subCitas: 'Esta semana', labelConsultas: 'Consultas Semanales', subConsultas: 'Esta semana' },
    mes: { citas: 0, consultas: 0, pacientes: 0, especialistas: 0, citasPendientes: 0, labelCitas: 'Citas del Mes', subCitas: 'Este mes', labelConsultas: 'Consultas del Mes', subConsultas: 'Este mes' },
    todos: { citas: 0, consultas: 0, pacientes: 0, especialistas: 0, citasPendientes: 0, labelCitas: 'Citas Totales', subCitas: 'Historial general', labelConsultas: 'Consultas Totales', subConsultas: 'Historial general' },
  });

  const [proximasCitas, setProximasCitas] = useState([]);
  const [cargandoCitas, setCargandoCitas] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  // Asegurar que en Home el status bar del sistema tenga texto blanco y fondo #0047a6
  useFocusEffect(
    useCallback(() => {
      RNStatusBar.setBarStyle('light-content', true);
      if (Platform.OS === 'android') {
        RNStatusBar.setBackgroundColor('#0047a6', true);
      }
      return () => {
        RNStatusBar.setBarStyle('dark-content', true);
        if (Platform.OS === 'android') {
          RNStatusBar.setBackgroundColor('#f8fafc', true);
        }
      };
    }, [])
  );

  const obtenerSaludo = () => {
    const hora = new Date().getHours();
    if (hora < 12) return 'Buenos días';
    if (hora < 19) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const obtenerFechaActual = () => {
    const ahora = new Date();
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return `${dias[ahora.getDay()]}, ${ahora.getDate()} de ${meses[ahora.getMonth()]}`;
  };

  const getRangoFechas = () => {
    const ahora = new Date();
    const year = ahora.getFullYear();
    const month = ahora.getMonth();
    const date = ahora.getDate();

    const pad = (n) => String(n).padStart(2, '0');
    const hoyStr = `${year}-${pad(month + 1)}-${pad(date)}`;

    // Semana actual: Lunes a Domingo
    const diaSemana = ahora.getDay();
    const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
    const lunes = new Date(ahora);
    lunes.setDate(date + diffLunes);
    const domingo = new Date(lunes);
    domingo.setDate(lunes.getDate() + 6);

    const lunesStr = `${lunes.getFullYear()}-${pad(lunes.getMonth() + 1)}-${pad(lunes.getDate())}`;
    const domingoStr = `${domingo.getFullYear()}-${pad(domingo.getMonth() + 1)}-${pad(domingo.getDate())}`;

    // Mes actual: 1 al último día
    const primerDiaMes = `${year}-${pad(month + 1)}-01`;
    const ultimoDiaNum = new Date(year, month + 1, 0).getDate();
    const ultimoDiaMes = `${year}-${pad(month + 1)}-${pad(ultimoDiaNum)}`;

    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    return {
      hoyStr,
      lunesStr,
      domingoStr,
      primerDiaMes,
      ultimoDiaMes,
      nombreMes: meses[month],
    };
  };

  const cargarDatos = async () => {
    try {
      const rangos = getRangoFechas();

      const getCount = async (table) => {
        try {
          const { count } = await supabase.from(table).select('*', { count: 'exact', head: true });
          return count || 0;
        } catch { return 0; }
      };

      const getEspecialistasCount = async () => {
        try {
          const { data: roleData } = await supabase
            .from('roles')
            .select('id_rol')
            .eq('nombre', 'ESPECIALISTA')
            .single();

          if (roleData) {
            const { count } = await supabase
              .from('usuarios')
              .select('*', { count: 'exact', head: true })
              .eq('id_rol', roleData.id_rol)
              .eq('activo', true);
            return count || 0;
          }
        } catch { }
        return 0;
      };

      // Consultas en paralelo para TODOS los períodos (carga instantánea al alternar)
      const [
        pacientesTotal,
        especialistasTotal,
        citasHoy,
        citasSemana,
        citasMes,
        citasTodos,
        consultasHoy,
        consultasSemana,
        consultasMes,
        consultasTodos,
        citasPendientesTotal,
      ] = await Promise.all([
        getCount('pacientes'),
        getEspecialistasCount(),
        // Citas por período
        supabase.from('citas').select('*', { count: 'exact', head: true }).eq('fecha_cita', rangos.hoyStr).then(r => r.count || 0).catch(() => 0),
        supabase.from('citas').select('*', { count: 'exact', head: true }).gte('fecha_cita', rangos.lunesStr).lte('fecha_cita', rangos.domingoStr).then(r => r.count || 0).catch(() => 0),
        supabase.from('citas').select('*', { count: 'exact', head: true }).gte('fecha_cita', rangos.primerDiaMes).lte('fecha_cita', rangos.ultimoDiaMes).then(r => r.count || 0).catch(() => 0),
        getCount('citas'),
        // Consultas por período
        supabase.from('consultas').select('*', { count: 'exact', head: true }).gte('created_at', `${rangos.hoyStr}T00:00:00.000Z`).lte('created_at', `${rangos.hoyStr}T23:59:59.999Z`).then(r => r.count || 0).catch(() => 0),
        supabase.from('consultas').select('*', { count: 'exact', head: true }).gte('created_at', `${rangos.lunesStr}T00:00:00.000Z`).lte('created_at', `${rangos.domingoStr}T23:59:59.999Z`).then(r => r.count || 0).catch(() => 0),
        supabase.from('consultas').select('*', { count: 'exact', head: true }).gte('created_at', `${rangos.primerDiaMes}T00:00:00.000Z`).lte('created_at', `${rangos.ultimoDiaMes}T23:59:59.999Z`).then(r => r.count || 0).catch(() => 0),
        getCount('consultas'),
        // Citas pendientes de atención
        supabase.from('citas').select('*', { count: 'exact', head: true }).eq('estado', 'PROGRAMADA').then(r => r.count || 0).catch(() => 0),
      ]);

      setStatsPorPeriodo({
        hoy: {
          citas: citasHoy,
          consultas: consultasHoy,
          pacientes: pacientesTotal,
          especialistas: especialistasTotal,
          citasPendientes: citasPendientesTotal,
          labelCitas: 'Citas de Hoy',
          subCitas: 'Agenda del día',
          labelConsultas: 'Consultas de Hoy',
          subConsultas: 'Atenciones del día'
        },
        semana: {
          citas: citasSemana,
          consultas: consultasSemana,
          pacientes: pacientesTotal,
          especialistas: especialistasTotal,
          citasPendientes: citasPendientesTotal,
          labelCitas: 'Citas Semanales',
          subCitas: 'Lunes a Domingo',
          labelConsultas: 'Consultas Semanales',
          subConsultas: 'Esta semana'
        },
        mes: {
          citas: citasMes,
          consultas: consultasMes,
          pacientes: pacientesTotal,
          especialistas: especialistasTotal,
          citasPendientes: citasPendientesTotal,
          labelCitas: 'Citas del Mes',
          subCitas: `Mes de ${rangos.nombreMes}`,
          labelConsultas: 'Consultas del Mes',
          subConsultas: `Mes de ${rangos.nombreMes}`
        },
        todos: {
          citas: citasTodos,
          consultas: consultasTodos,
          pacientes: pacientesTotal,
          especialistas: especialistasTotal,
          citasPendientes: citasPendientesTotal,
          labelCitas: 'Citas Totales',
          subCitas: 'Historial general',
          labelConsultas: 'Consultas Totales',
          subConsultas: 'Historial general'
        },
      });

      // Citas próximas o recientes
      try {
        setCargandoCitas(true);
        const { data: citasData, error: citasError } = await supabase
          .from('citas')
          .select(`
            id_cita,
            fecha_cita,
            hora_inicio,
            estado,
            motivo,
            pacientes (
              id_paciente,
              nombres,
              apellidos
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
          .order('fecha_cita', { ascending: false })
          .order('hora_inicio', { ascending: true })
          .limit(4);

        if (!citasError && citasData) {
          setProximasCitas(citasData);
        }
      } catch { }
      finally {
        setCargandoCitas(false);
      }
    } catch (err) {
      // Error silencioso
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const onRefresh = async () => {
    setRefrescando(true);
    await cargarDatos();
    setRefrescando(false);
  };

  const getEstadoBadge = (estado) => {
    const est = (estado || '').toUpperCase();
    if (est === 'CONFIRMADA' || est === 'ATENDIDA') {
      return { bg: '#ecfdf5', text: '#059669', label: est };
    }
    if (est === 'CANCELADA') {
      return { bg: '#fef2f2', text: '#dc2626', label: est };
    }
    return { bg: '#fffbeb', text: '#d97706', label: est || 'PENDIENTE' };
  };

  // Estadísticas del período seleccionado actualmente
  const activeStats = statsPorPeriodo[periodo] || statsPorPeriodo.hoy;

  // Configuración de tarjetas métricas adaptadas al rol
  const metricCards = useMemo(() => {
    if (esRecepcionista) {
      return [
        {
          id: 'pacientes',
          conteo: activeStats.pacientes,
          titulo: 'Pacientes',
          subtitulo: 'Expedientes activos',
          ruta: 'Pacientes',
          icono: <Ionicons name="people" size={20} color="#0047a6" />,
          bgIcono: '#eff6ff',
          colorConteo: '#0f172a',
          mostrarIndicador: false,
        },
        {
          id: 'citas',
          conteo: activeStats.citas,
          titulo: activeStats.labelCitas,
          subtitulo: activeStats.subCitas,
          ruta: 'Citas',
          icono: <Feather name="calendar" size={19} color="#059669" />,
          bgIcono: '#ecfdf5',
          colorConteo: '#059669',
          mostrarIndicador: true,
          indicadorBg: '#d1fae5',
          indicadorText: '#047857',
        },
        {
          id: 'caja',
          conteo: 'Flujo',
          titulo: 'Caja General',
          subtitulo: 'Arqueo y movimientos',
          ruta: 'Caja',
          params: { seccion: 'FLUJO' },
          icono: <MaterialCommunityIcons name="cash-register" size={20} color="#0284c7" />,
          bgIcono: '#e0f2fe',
          colorConteo: '#0284c7',
          mostrarIndicador: false,
        },
        {
          id: 'cobro',
          conteo: 'Cobros',
          titulo: 'Cobros a Pacientes',
          subtitulo: 'Facturación del día',
          ruta: 'Caja',
          params: { seccion: 'COBROS' },
          icono: <MaterialCommunityIcons name="receipt-text-outline" size={20} color="#7c3aed" />,
          bgIcono: '#f5f3ff',
          colorConteo: '#7c3aed',
          mostrarIndicador: false,
        },
      ];
    }

    if (esEspecialista) {
      return [
        {
          id: 'citas',
          conteo: activeStats.citas,
          titulo: activeStats.labelCitas,
          subtitulo: activeStats.subCitas,
          ruta: 'CitasDoctor',
          icono: <MaterialCommunityIcons name="calendar-account" size={20} color="#0047a6" />,
          bgIcono: '#eff6ff',
          colorConteo: '#0047a6',
          mostrarIndicador: true,
          indicadorBg: '#dbeafe',
          indicadorText: '#1d4ed8',
        },
        {
          id: 'consultas',
          conteo: activeStats.consultas,
          titulo: activeStats.labelConsultas,
          subtitulo: activeStats.subConsultas,
          ruta: 'Consultas',
          icono: <Feather name="clipboard" size={19} color="#d97706" />,
          bgIcono: '#fffbeb',
          colorConteo: '#d97706',
          mostrarIndicador: true,
          indicadorBg: '#fef3c7',
          indicadorText: '#b45309',
        },
        {
          id: 'expedientes',
          conteo: activeStats.pacientes,
          titulo: 'Expedientes',
          subtitulo: 'Historial clínico',
          ruta: 'Expedientes',
          icono: <Feather name="folder" size={19} color="#7c3aed" />,
          bgIcono: '#f5f3ff',
          colorConteo: '#7c3aed',
          mostrarIndicador: false,
        },
        {
          id: 'procedimientos',
          conteo: 'Clínica',
          titulo: 'Procedimientos',
          subtitulo: 'Intervenciones',
          ruta: 'Procedimientos',
          icono: <MaterialCommunityIcons name="needle" size={20} color="#059669" />,
          bgIcono: '#ecfdf5',
          colorConteo: '#059669',
          mostrarIndicador: false,
        },
      ];
    }

    if (esEnfermeria) {
      return [
        {
          id: 'pacientes',
          conteo: activeStats.pacientes,
          titulo: 'Pacientes',
          subtitulo: 'Directorio clínico',
          ruta: 'Pacientes',
          icono: <Ionicons name="people" size={20} color="#0047a6" />,
          bgIcono: '#eff6ff',
          colorConteo: '#0047a6',
          mostrarIndicador: false,
        },
        {
          id: 'enfermeria',
          conteo: activeStats.citas,
          titulo: 'Triaje / Signos',
          subtitulo: 'Atención del día',
          ruta: 'Enfermeria',
          icono: <MaterialCommunityIcons name="heart-pulse" size={20} color="#e11d48" />,
          bgIcono: '#fff1f2',
          colorConteo: '#e11d48',
          mostrarIndicador: false,
        },
        {
          id: 'registro',
          conteo: activeStats.consultas,
          titulo: 'Registros',
          subtitulo: 'Notas clínicas',
          ruta: 'RegistroEnfermeria',
          icono: <MaterialCommunityIcons name="clipboard-pulse-outline" size={20} color="#059669" />,
          bgIcono: '#ecfdf5',
          colorConteo: '#059669',
          mostrarIndicador: false,
        },
        {
          id: 'procedimientos',
          conteo: 'Asistencial',
          titulo: 'Procedimiento',
          subtitulo: 'Técnicas aplicadas',
          ruta: 'Procedimientos',
          icono: <MaterialCommunityIcons name="needle" size={20} color="#d97706" />,
          bgIcono: '#fffbeb',
          colorConteo: '#d97706',
          mostrarIndicador: false,
        },
      ];
    }

    // Administrador (Default)
    return [
      {
        id: 'pacientes',
        conteo: activeStats.pacientes,
        titulo: 'Pacientes',
        subtitulo: 'Expedientes activos',
        ruta: 'Pacientes',
        icono: <Ionicons name="people" size={20} color="#0047a6" />,
        bgIcono: '#eff6ff',
        colorConteo: '#0f172a',
        mostrarIndicador: false,
      },
      {
        id: 'citas',
        conteo: activeStats.citas,
        titulo: activeStats.labelCitas,
        subtitulo: activeStats.subCitas,
        ruta: 'Citas',
        icono: <Feather name="calendar" size={19} color="#059669" />,
        bgIcono: '#ecfdf5',
        colorConteo: '#059669',
        mostrarIndicador: true,
        indicadorBg: '#d1fae5',
        indicadorText: '#047857',
      },
      {
        id: 'consultas',
        conteo: activeStats.consultas,
        titulo: activeStats.labelConsultas,
        subtitulo: activeStats.subConsultas,
        ruta: 'Consultas',
        icono: <Feather name="clipboard" size={19} color="#d97706" />,
        bgIcono: '#fffbeb',
        colorConteo: '#d97706',
        mostrarIndicador: true,
        indicadorBg: '#fef3c7',
        indicadorText: '#b45309',
      },
      {
        id: 'especialistas',
        conteo: activeStats.especialistas,
        titulo: 'Especialistas',
        subtitulo: 'Cuerpo médico',
        ruta: 'Especialistas',
        icono: <Feather name="user-check" size={19} color="#7c3aed" />,
        bgIcono: '#f5f3ff',
        colorConteo: '#7c3aed',
        mostrarIndicador: false,
      },
    ];
  }, [esAdmin, esRecepcionista, esEspecialista, esEnfermeria, activeStats]);

  // Configuración de accesos directos por rol
  const accesosRapidos = useMemo(() => {
    if (esRecepcionista) {
      return [
        {
          id: 'pacientes',
          titulo: 'Pacientes',
          subtitulo: 'Registro y fichas',
          ruta: 'Pacientes',
          icono: <Ionicons name="person-add-outline" size={20} color="#0047a6" />,
          bgColor: '#eff6ff',
        },
        {
          id: 'citas',
          titulo: 'Citas',
          subtitulo: 'Agenda médica',
          ruta: 'Citas',
          icono: <MaterialCommunityIcons name="calendar-clock" size={22} color="#059669" />,
          bgColor: '#ecfdf5',
        },
        {
          id: 'caja',
          titulo: 'Caja',
          subtitulo: 'Flujo y arqueo',
          ruta: 'Caja',
          params: { seccion: 'FLUJO' },
          icono: <MaterialCommunityIcons name="cash-register" size={22} color="#0284c7" />,
          bgColor: '#e0f2fe',
        },
        {
          id: 'cobro',
          titulo: 'Cobros',
          subtitulo: 'Facturas y recibos',
          ruta: 'Caja',
          params: { seccion: 'COBROS' },
          icono: <MaterialCommunityIcons name="receipt-text-outline" size={22} color="#7c3aed" />,
          bgColor: '#f5f3ff',
        },
      ];
    }

    if (esEspecialista) {
      return [
        {
          id: 'pacientes',
          titulo: 'Pacientes',
          subtitulo: 'Directorio clínico',
          ruta: 'Pacientes',
          icono: <Ionicons name="people-outline" size={20} color="#0047a6" />,
          bgColor: '#eff6ff',
        },
        {
          id: 'citasDoctor',
          titulo: 'Citas Doctor',
          subtitulo: 'Agenda del día',
          ruta: 'CitasDoctor',
          icono: <MaterialCommunityIcons name="calendar-account" size={22} color="#0047a6" />,
          bgColor: '#eff6ff',
        },
        {
          id: 'consultas',
          titulo: 'Consultas',
          subtitulo: 'Atención médica',
          ruta: 'Consultas',
          icono: <MaterialCommunityIcons name="stethoscope" size={22} color="#d97706" />,
          bgColor: '#fffbeb',
        },
        {
          id: 'horarios',
          titulo: 'Horarios',
          subtitulo: 'Mis turnos',
          ruta: 'Horarios',
          icono: <Feather name="clock" size={20} color="#4f46e5" />,
          bgColor: '#eef2ff',
        },
        {
          id: 'expedientes',
          titulo: 'Expedientes',
          subtitulo: 'Historial clínico',
          ruta: 'Expedientes',
          icono: <Feather name="folder" size={20} color="#7c3aed" />,
          bgColor: '#f5f3ff',
        },
        {
          id: 'procedimientos',
          titulo: 'Procedimientos',
          subtitulo: 'Intervenciones',
          ruta: 'Procedimientos',
          icono: <MaterialCommunityIcons name="needle" size={22} color="#059669" />,
          bgColor: '#ecfdf5',
        },
      ];
    }

    if (esEnfermeria) {
      return [
        {
          id: 'pacientes',
          titulo: 'Pacientes',
          subtitulo: 'Directorio clínico',
          ruta: 'Pacientes',
          icono: <Ionicons name="people-outline" size={20} color="#0047a6" />,
          bgColor: '#eff6ff',
        },
        {
          id: 'enfermeria',
          titulo: 'Enfermería',
          subtitulo: 'Triaje y signos',
          ruta: 'Enfermeria',
          icono: <MaterialCommunityIcons name="heart-pulse" size={22} color="#e11d48" />,
          bgColor: '#fff1f2',
        },
        {
          id: 'registroEnfermeria',
          titulo: 'Registro Enfermería',
          subtitulo: 'Notas clínicas',
          ruta: 'RegistroEnfermeria',
          icono: <MaterialCommunityIcons name="clipboard-pulse-outline" size={22} color="#059669" />,
          bgColor: '#ecfdf5',
        },
        {
          id: 'procedimientos',
          titulo: 'Procedimiento',
          subtitulo: 'Técnicas asistenciales',
          ruta: 'Procedimientos',
          icono: <MaterialCommunityIcons name="needle" size={22} color="#d97706" />,
          bgColor: '#fffbeb',
        },
      ];
    }

    // Administrador
    return [
      {
        id: 'pacientes',
        titulo: 'Pacientes',
        subtitulo: 'Registro y catálogo',
        ruta: 'Pacientes',
        icono: <Ionicons name="person-add-outline" size={20} color="#0047a6" />,
        bgColor: '#eff6ff',
      },
      {
        id: 'citas',
        titulo: 'Citas',
        subtitulo: 'Agenda médica',
        ruta: 'Citas',
        icono: <MaterialCommunityIcons name="calendar-clock" size={22} color="#059669" />,
        bgColor: '#ecfdf5',
      },
      {
        id: 'consultas',
        titulo: 'Consultas',
        subtitulo: 'Atención profesional',
        ruta: 'Consultas',
        icono: <MaterialCommunityIcons name="stethoscope" size={22} color="#d97706" />,
        bgColor: '#fffbeb',
      },
      {
        id: 'enfermeria',
        titulo: 'Enfermería',
        subtitulo: 'Signos vitales',
        ruta: 'Enfermeria',
        icono: <MaterialCommunityIcons name="heart-pulse" size={22} color="#e11d48" />,
        bgColor: '#fff1f2',
      },
      {
        id: 'expedientes',
        titulo: 'Expedientes',
        subtitulo: 'Historial clínico',
        ruta: 'Expedientes',
        icono: <Feather name="folder" size={20} color="#7c3aed" />,
        bgColor: '#f5f3ff',
      },
      {
        id: 'horarios',
        titulo: 'Horarios',
        subtitulo: 'Turnos y médicos',
        ruta: 'Horarios',
        icono: <Feather name="clock" size={20} color="#4f46e5" />,
        bgColor: '#eef2ff',
      },
      {
        id: 'especialistas',
        titulo: 'Especialistas',
        subtitulo: 'Cuerpo médico',
        ruta: 'Especialistas',
        icono: <Feather name="user-check" size={20} color="#7c3aed" />,
        bgColor: '#f5f3ff',
      },
      {
        id: 'usuarios',
        titulo: 'Usuarios',
        subtitulo: 'Control de acceso',
        ruta: 'Usuarios',
        icono: <Feather name="users" size={20} color="#0284c7" />,
        bgColor: '#e0f2fe',
      },
    ];
  }, [esAdmin, esRecepcionista, esEspecialista, esEnfermeria]);

  return (
    <View style={styles.screenWrapper}>
      <StatusBar style="light" backgroundColor="#0047a6" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={onRefresh}
            colors={['#0047a6']}
            tintColor="#0047a6"
          />
        }
      >
        {/* ========================================================
            1. HERO HEADER AZUL (Continuación visual del Header)
            ======================================================== */}
        <View style={styles.heroSection}>
          {/* Texturas de fondo translúcidas */}
          <View style={styles.heroGlowWide} pointerEvents="none" />
          <View style={styles.heroGlowRight} pointerEvents="none" />

          <View style={styles.heroContent}>
            {/* Saludo y Nombre */}
            <View style={styles.heroGreetingRow}>
              <View style={styles.heroGreetingTextContainer}>
                <Text style={styles.heroGreetingSub}>{obtenerSaludo()},</Text>
                <Text style={styles.heroGreetingName} numberOfLines={1}>
                  {nombreUsuario} {apellidosUsuario}
                </Text>
              </View>

              {/* Indicador de estado en línea */}
              <View style={styles.statusPill}>
                <View style={styles.statusGreenDot} />
                <Text style={styles.statusPillText}>En turno</Text>
              </View>
            </View>

            {/* Badges de Rol y Fecha */}
            <View style={styles.heroMetaRow}>
              <View style={styles.roleBadge}>
                <Ionicons name="shield-checkmark" size={12} color="#ffffff" style={{ marginRight: 5 }} />
                <Text style={styles.roleBadgeText}>{rol}</Text>
              </View>

              <View style={styles.dateBadge}>
                <Feather name="calendar" size={12} color="#bae6fd" style={{ marginRight: 5 }} />
                <Text style={styles.dateBadgeText}>{obtenerFechaActual()}</Text>
              </View>
            </View>
          </View>

          {/* Transición Ondulada SVG hacia el cuerpo de la pantalla */}
          <View style={styles.heroWaveWrapper}>
            <Svg width="100%" height={26} viewBox="0 0 400 26" preserveAspectRatio="none">
              <Path
                fill="#f8fafc"
                d="M 0,14 C 110,4 230,26 400,16 L 400,26 L 0,26 Z"
              />
            </Svg>
          </View>
        </View>

        {/* ========================================================
            2. CONTENIDO PRINCIPAL (Fondo Slate Suave #f8fafc)
            ======================================================== */}
        <View style={styles.mainContainer}>

          {/* Banner Asistente Clínico IA */}
          <TouchableOpacity
            style={styles.aiBannerCard}
            className="home-ai-banner-card"
            activeOpacity={0.88}
            onPress={() => navegarSeguro('AsistenteIA')}
          >
            <View style={styles.aiBannerLeft}>
              <View style={styles.aiBannerIconWrap}>
                <MaterialCommunityIcons name="robot" size={22} color="#0047a6" />
                <View style={styles.aiBannerDot} />
              </View>
              <View style={styles.aiBannerTextWrap}>
                <View style={styles.aiBannerTagRow}>
                  <Text style={styles.aiBannerTag}>ASISTENTE MÉDICO IA</Text>
                  <Text style={styles.aiBannerModel}>GPT-OSS 120B</Text>
                </View>
                <Text style={styles.aiBannerTitle}>Consultas y Orientación Clínica</Text>
                <Text style={styles.aiBannerSub}>Triaje de síntomas, preparación y servicios</Text>
              </View>
            </View>
            <View style={styles.aiBannerArrowCircle}>
              <Feather name="arrow-right" size={16} color="#0047a6" />
            </View>
          </TouchableOpacity>

          {/* Fila del Título de Sección y Botón de Refresco */}
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderLeft}>
              <View style={styles.sectionIconBadge}>
                <Feather name="bar-chart-2" size={14} color="#0047a6" />
              </View>
              <Text style={styles.sectionTitle}>Resumen Clínico</Text>
            </View>

            <TouchableOpacity
              style={styles.refreshBtnCircle}
              onPress={onRefresh}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="rotate-cw" size={13} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Selector de Período Segmentado (Hoy / Semana / Mes / Histórico) */}
          <View style={styles.periodFilterRow}>
            <View style={styles.periodSegmentContainer}>
              <TouchableOpacity
                style={[styles.periodSegmentBtn, periodo === 'hoy' && styles.periodSegmentBtnActive]}
                onPress={() => setPeriodo('hoy')}
                activeOpacity={0.75}
              >
                <Text style={[styles.periodSegmentText, periodo === 'hoy' && styles.periodSegmentTextActive]}>
                  Hoy
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.periodSegmentBtn, periodo === 'semana' && styles.periodSegmentBtnActive]}
                onPress={() => setPeriodo('semana')}
                activeOpacity={0.75}
              >
                <Text style={[styles.periodSegmentText, periodo === 'semana' && styles.periodSegmentTextActive]}>
                  Semana
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.periodSegmentBtn, periodo === 'mes' && styles.periodSegmentBtnActive]}
                onPress={() => setPeriodo('mes')}
                activeOpacity={0.75}
              >
                <Text style={[styles.periodSegmentText, periodo === 'mes' && styles.periodSegmentTextActive]}>
                  Mes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.periodSegmentBtn, periodo === 'todos' && styles.periodSegmentBtnActive]}
                onPress={() => setPeriodo('todos')}
                activeOpacity={0.75}
              >
                <Text style={[styles.periodSegmentText, periodo === 'todos' && styles.periodSegmentTextActive]}>
                  Histórico
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Grid de Métricas adaptado al rol con actualización inmediata por período */}
          <View style={styles.metricsGrid} className="home-metrics-grid">
            {metricCards.map((card) => (
              <TouchableOpacity
                key={card.id}
                style={styles.metricCard}
                className="home-metric-card"
                activeOpacity={0.85}
                onPress={() => navegarSeguro(card.ruta, card.params)}
              >
                <View style={styles.metricCardHeader}>
                  <View style={[styles.metricIconCircle, { backgroundColor: card.bgIcono }]}>
                    {card.icono}
                  </View>
                  {card.mostrarIndicador ? (
                    <View style={[styles.periodActiveIndicator, card.indicadorBg && { backgroundColor: card.indicadorBg }]}>
                      <Text style={[styles.periodActiveIndicatorText, card.indicadorText && { color: card.indicadorText }]}>
                        {periodo.toUpperCase()}
                      </Text>
                    </View>
                  ) : (
                    <Feather name="arrow-up-right" size={15} color="#94a3b8" />
                  )}
                </View>
                <Text style={[styles.metricCount, card.colorConteo && { color: card.colorConteo }]}>
                  {card.conteo}
                </Text>
                <Text style={styles.metricTitle}>{card.titulo}</Text>
                <Text style={styles.metricSubtitle}>{card.subtitulo}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ========================================================
              3. ACCESOS RÁPIDOS (FILTRADOS POR ROL)
              ======================================================== */}
          <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
            <View style={styles.sectionHeaderLeft}>
              <View style={[styles.sectionIconBadge, { backgroundColor: '#eff6ff' }]}>
                <Feather name="zap" size={14} color="#0047a6" />
              </View>
              <Text style={styles.sectionTitle}>Accesos Rápidos</Text>
            </View>
            <Text style={styles.sectionSubCaption}>Módulos autorizados</Text>
          </View>

          <View
            style={styles.quickGrid}
            className={`home-quick-grid ${accesosRapidos.length <= 4 ? 'home-quick-grid--two' : ''}`}
          >
            {accesosRapidos.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.quickActionTile}
                className="home-quick-card"
                activeOpacity={0.85}
                onPress={() => navegarSeguro(item.ruta, item.params)}
              >
                <View style={[styles.quickTileIcon, { backgroundColor: item.bgColor }]}>
                  {item.icono}
                </View>
                <Text style={styles.quickTileTitle}>{item.titulo}</Text>
                <Text style={styles.quickTileSubtitle}>{item.subtitulo}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ========================================================
              4. PRÓXIMAS CITAS MÉDICAS
              ======================================================== */}
          <View style={[styles.sectionHeaderRow, { marginTop: 26 }]}>
            <View style={styles.sectionHeaderLeft}>
              <View style={[styles.sectionIconBadge, { backgroundColor: '#ecfdf5' }]}>
                <Feather name="calendar" size={14} color="#059669" />
              </View>
              <Text style={styles.sectionTitle}>Próximas Citas</Text>
            </View>
            <TouchableOpacity onPress={() => navegarSeguro(rutaCitas)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.sectionLink}>Ver todas</Text>
            </TouchableOpacity>
          </View>

          {cargandoCitas ? (
            <View style={styles.loadingCard} className="home-content-card">
              <ActivityIndicator size="small" color="#0047a6" />
              <Text style={styles.loadingCardText}>Cargando agenda médica...</Text>
            </View>
          ) : proximasCitas.length > 0 ? (
            <View style={styles.citasListContainer}>
              {proximasCitas.map((cita) => {
                const pacienteNombre = `${cita.pacientes?.nombres || ''} ${cita.pacientes?.apellidos || ''}`.trim() || 'Paciente sin nombre';
                const especialistaNombre = `${cita.especialistas?.nombres || ''} ${cita.especialistas?.apellidos || ''}`.trim() || 'Especialista';
                const especialidad = cita.especialistas?.especialidades?.nombre || 'Consulta General';
                const estadoStyle = getEstadoBadge(cita.estado);

                return (
                  <TouchableOpacity
                    key={cita.id_cita}
                    style={styles.citaCard}
                    className="home-appointment-card"
                    activeOpacity={0.88}
                    onPress={() => navegarSeguro(rutaCitas)}
                  >
                    <View style={styles.citaCardLeft}>
                      <View style={styles.citaAvatarCircle}>
                        <Text style={styles.citaAvatarInitial}>
                          {pacienteNombre.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.citaInfo}>
                        <Text style={styles.citaPacienteName} numberOfLines={1}>
                          {pacienteNombre}
                        </Text>
                        <Text style={styles.citaEspecialidad} numberOfLines={1}>
                          {especialistaNombre} • {especialidad}
                        </Text>
                        <View style={styles.citaTimeRow}>
                          <Feather name="clock" size={11} color="#64748b" style={{ marginRight: 4 }} />
                          <Text style={styles.citaTimeText}>
                            {cita.hora_inicio ? cita.hora_inicio.substring(0, 5) : 'Por definir'} • {cita.fecha_cita}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={[styles.citaStatusBadge, { backgroundColor: estadoStyle.bg }]}>
                      <Text style={[styles.citaStatusText, { color: estadoStyle.text }]}>
                        {estadoStyle.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyCard} className="home-content-card">
              <View style={styles.emptyIconCircle}>
                <Feather name="calendar" size={26} color="#94a3b8" />
              </View>
              <Text style={styles.emptyTitle}>Sin citas recientes</Text>
              <Text style={styles.emptySubtitle}>No hay citas programadas en este momento.</Text>
              <TouchableOpacity
                style={styles.emptyButton}
                activeOpacity={0.85}
                onPress={() => navegarSeguro(rutaCitas)}
              >
                <Feather name="plus" size={15} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.emptyButtonText}>Agendar Cita</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ========================================================
              5. PIE INSTITUCIONAL
              ======================================================== */}
          <View style={styles.footer}>
            <View style={styles.footerBrandRow}>
              <Ionicons name="medical" size={14} color="#0047a6" style={{ marginRight: 6 }} />
              <Text style={styles.footerClinicTitle}>Clínica de Especialidades Milán</Text>
            </View>
            <Text style={styles.footerSub}>Gestión Integral de Especialidades Médicas • v1.0</Text>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    flex: 1,
    backgroundColor: '#0047a6',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 25,
  },

  /* 1. Hero Section */
  heroSection: {
    backgroundColor: '#0047a6',
    position: 'relative',
    overflow: 'hidden',
    paddingTop: 10,
    paddingBottom: 0,
  },
  heroGlowWide: {
    position: 'absolute',
    top: -30,
    left: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGlowRight: {
    position: 'absolute',
    top: 10,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  heroContent: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  heroGreetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  heroGreetingTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  heroGreetingSub: {
    fontSize: 14,
    color: '#bae6fd',
    fontWeight: '500',
    marginBottom: 2,
  },
  heroGreetingName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  statusGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4ade80',
    marginRight: 6,
  },
  statusPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.4,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  dateBadgeText: {
    fontSize: 11,
    color: '#e0f2fe',
    fontWeight: '500',
  },
  heroWaveWrapper: {
    width: '100%',
    height: 26,
    backgroundColor: '#0047a6',
  },

  /* 2. Main Content */
  mainContainer: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  sectionSubCaption: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  sectionLink: {
    fontSize: 13,
    color: '#0047a6',
    fontWeight: '600',
  },
  refreshBtnCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Segmented Period Filter */
  periodFilterRow: {
    marginBottom: 14,
  },
  periodSegmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 3,
  },
  periodSegmentBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  periodSegmentBtnActive: {
    backgroundColor: '#0047a6',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  periodSegmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748b',
  },
  periodSegmentTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Metrics 2x2 Grid */
  metricsGrid: {
    display: 'grid',
    gap: 12,
  },
  metricCard: {
    backgroundColor: '#ffffff',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  metricIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodActiveIndicator: {
    backgroundColor: '#d1fae5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  periodActiveIndicatorText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#065f46',
  },
  metricCount: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.4,
    marginBottom: 5,
  },
  metricTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  metricSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },

  /* Quick Actions Grid */
  quickGrid: {
    display: 'grid',
    gap: 10,
  },
  quickActionTile: {
    backgroundColor: '#ffffff',
    flexDirection: 'column',
    width: '100%',
    minWidth: 0,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  quickTileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickTileTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 5,
    textAlign: 'center',
  },
  quickTileSubtitle: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'center',
    fontWeight: '500',
  },

  /* Próximas Citas List */
  citasListContainer: {
    gap: 10,
  },
  citaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  citaCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  citaAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  citaAvatarInitial: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0047a6',
  },
  citaInfo: {
    flex: 1,
  },
  citaPacienteName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  citaEspecialidad: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 4,
  },
  citaTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  citaTimeText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  citaStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'center',
  },
  citaStatusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },

  /* Estados vacíos y carga */
  loadingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  loadingCardText: {
    marginLeft: 10,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  emptyIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 14,
  },
  emptyButton: {
    backgroundColor: '#0047a6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Footer */
  footer: {
    marginTop: 32,
    paddingBottom: 15,
    alignItems: 'center',
  },
  footerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  footerClinicTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  footerSub: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },

  /* Banner Asistente IA */
  aiBannerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: {
        shadowColor: '#0047a6',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2.5,
      },
    }),
  },
  aiBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  aiBannerIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    position: 'relative',
  },
  aiBannerDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10b981',
    position: 'absolute',
    top: 2,
    right: 2,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  aiBannerTextWrap: {
    flex: 1,
  },
  aiBannerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  aiBannerTag: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#0047a6',
    letterSpacing: 0.5,
  },
  aiBannerModel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  aiBannerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 1,
  },
  aiBannerSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  aiBannerArrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
