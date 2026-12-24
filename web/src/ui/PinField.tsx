import { type RefObject, useId } from 'react';

interface Props {
  label: string;
  value: string;
  onChange(value: string): void;
  note?: string;
  required?: boolean;
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}

export function PinField({ label, value, onChange, note, required, autoFocus, inputRef }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={inputRef}
        className="pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="[0-9]{4,8}"
        title="4 to 8 numbers"
        maxLength={8}
        required={required}
        autoFocus={autoFocus}
        aria-describedby={note && `${id}-note`}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
      {note && (
        <small id={`${id}-note`} className="soft">
          {note}
        </small>
      )}
    </div>
  );
}
