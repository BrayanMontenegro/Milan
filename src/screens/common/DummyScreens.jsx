import React from 'react';
import { View, Text, StyleSheet } from '@web/primitives';
import { Feather } from '@web/icons';

const createDummyScreen = (title, iconName) => {
  return function DummyScreen() {
    return (
      <View style={styles.container}>
        <Feather name={iconName} size={64} color="#0d6efd" />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>Pantalla en construcción</Text>
      </View>
    );
  };
};

export const CitasScreen = createDummyScreen('Citas', 'calendar');
export const ExpedientesScreen = createDummyScreen('Expedientes', 'file-text');
export const ConfiguracionScreen = createDummyScreen('Configuración', 'settings');
export const HorariosScreen = createDummyScreen('Horarios', 'clock');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f7f9fc',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#212529',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#6c757d',
    marginTop: 8,
  }
});
