import { Eye, EyeOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { TextField } from './fields.tsx';
import { IconButton } from './ui.tsx';

export function PasswordField({ name, label, value, onChange, autoComplete, hint, startsVisible = false }: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  hint?: ReactNode;
  startsVisible?: boolean;
}) {
  const [isVisible, setIsVisible] = useState(startsVisible);
  return (
    <div className="relative">
      <TextField name={name} label={label} type={isVisible ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} hint={hint} className="[&_input]:pr-12" />
      <IconButton icon={isVisible ? EyeOff : Eye} label={isVisible ? 'Fshihe fjalëkalimin' : 'Shfaqe fjalëkalimin'} className="absolute top-6.5 right-1 max-lg:top-6" onClick={() => setIsVisible(!isVisible)} />
    </div>
  );
}
