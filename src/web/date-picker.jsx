import React from 'react';

export default function DateTimePicker({ value = new Date(), mode = 'date', onChange, minimumDate, maximumDate, disabled }) {
  const date = value instanceof Date
    ? value
    : mode === 'time' && typeof value === 'string'
      ? new Date(`1970-01-01T${value.slice(0, 5)}:00`)
      : typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T12:00:00`)
      : new Date(value);
  const type = mode === 'time' ? 'time' : 'date';
  const toLocalDate = (dateValue) => `${dateValue.getFullYear()}-${String(dateValue.getMonth() + 1).padStart(2, '0')}-${String(dateValue.getDate()).padStart(2, '0')}`;
  const min = minimumDate instanceof Date ? toLocalDate(minimumDate) : undefined;
  const max = maximumDate instanceof Date ? toLocalDate(maximumDate) : undefined;
  const dateValue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return (
    <input
      type={type}
      value={type === 'time' ? date.toTimeString().slice(0, 5) : dateValue}
      min={type === 'date' ? min : undefined}
      max={type === 'date' ? max : undefined}
      disabled={disabled}
      onChange={(event) => {
        const next = new Date(date);
        if (type === 'time') {
          const [hours, minutes] = event.target.value.split(':').map(Number);
          next.setHours(hours, minutes, 0, 0);
        } else {
          const [year, month, day] = event.target.value.split('-').map(Number);
          next.setFullYear(year, month - 1, day);
        }
        onChange?.({ type: 'set' }, next);
      }}
    />
  );
}
