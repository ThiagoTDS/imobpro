"use client";

import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type FormInputProps<T extends FieldValues> = {
  // Aceita formulários cujo schema transforma os valores (input != output).
  control: Control<T, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  name: FieldPath<T>;
  label: string;
  description?: string;
} & Omit<React.ComponentProps<typeof Input>, "name" | "value" | "onChange" | "onBlur">;

/** Campo de texto padrão dos formulários: Field do shadcn + Controller do react-hook-form. */
export function FormInput<T extends FieldValues>({ control, name, label, description, ...inputProps }: FormInputProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          <Input {...inputProps} {...field} id={field.name} aria-invalid={fieldState.invalid} />
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}

type FormTextareaProps<T extends FieldValues> = {
  // Aceita formulários cujo schema transforma os valores (input != output).
  control: Control<T, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  name: FieldPath<T>;
  label: string;
  description?: string;
} & Omit<React.ComponentProps<typeof Textarea>, "name" | "value" | "onChange" | "onBlur">;

/** Texto longo (observações, descrição) com o mesmo padrão do FormInput. */
export function FormTextarea<T extends FieldValues>({ control, name, label, description, ...textareaProps }: FormTextareaProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          <Textarea {...textareaProps} {...field} id={field.name} aria-invalid={fieldState.invalid} />
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}

type FormSelectProps<T extends FieldValues> = {
  // Aceita formulários cujo schema transforma os valores (input != output).
  control: Control<T, any, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  name: FieldPath<T>;
  label: string;
  /** Pares [valor, rótulo], como as listas de src/lib/property-options.ts. */
  options: readonly (readonly [string, string])[];
  placeholder?: string;
  description?: string;
};

/** Lista de opções (shadcn Select) com o mesmo padrão do FormInput. */
export function FormSelect<T extends FieldValues>({ control, name, label, options, placeholder, description }: FormSelectProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
          <Select name={field.name} value={field.value || undefined} onValueChange={field.onChange}>
            <SelectTrigger id={field.name} aria-invalid={fieldState.invalid} onBlur={field.onBlur} className="w-full">
              <SelectValue placeholder={placeholder ?? "Selecione"} />
            </SelectTrigger>
            <SelectContent>
              {options.map(([value, optionLabel]) => (
                <SelectItem key={value} value={value}>
                  {optionLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
