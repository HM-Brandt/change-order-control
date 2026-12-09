import { useState } from 'react';
import {
  DecimalInput,
  SelectInput,
  TextInput,
  type DecimalInputProps,
  type SelectInputProps,
  type TextInputProps,
} from '@/components/atoms';
import { en } from '@/i18n/en';
import { COST_CATEGORIES, type CostCategory } from '@/types';

// Interactive wrappers: the atoms are controlled, so the catalog keeps their value in state.

type DemoProps<P> = Omit<P, 'value' | 'onChange'> & { initialValue?: string };

export function TextInputDemo({ initialValue = '', ...props }: DemoProps<TextInputProps>) {
  const [value, setValue] = useState(initialValue);
  return <TextInput {...props} value={value} onChange={setValue} />;
}

export function DecimalInputDemo({ initialValue = '', ...props }: DemoProps<DecimalInputProps>) {
  const [value, setValue] = useState(initialValue);
  return <DecimalInput {...props} value={value} onChange={setValue} />;
}

const categoryOptions = COST_CATEGORIES.map((category) => ({
  value: category,
  label: en.costs.categories[category],
}));

type CategorySelectDemoProps = Omit<
  SelectInputProps<CostCategory>,
  'value' | 'onChange' | 'options'
> & { initialValue?: CostCategory | '' };

export function CategorySelectDemo({ initialValue = '', ...props }: CategorySelectDemoProps) {
  const [value, setValue] = useState<CostCategory | ''>(initialValue);
  return (
    <SelectInput<CostCategory>
      {...props}
      options={categoryOptions}
      value={value}
      onChange={setValue}
    />
  );
}
