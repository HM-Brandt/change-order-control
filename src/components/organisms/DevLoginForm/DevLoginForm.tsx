import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Controller, useForm } from 'react-hook-form';
import { LoadingIndicator, TextInput } from '@/components/atoms';
import { StateMessage } from '@/components/molecules';
import { devLoginFormText } from './text';

export interface DevLoginValues {
  email: string;
  password: string;
}

export interface DevLoginFormProps {
  onSubmit: (values: DevLoginValues) => void | Promise<void>;
  /** E.g. the text/plain body of a 401; DevLoginPage passes it (9.1). */
  error?: string;
  /** Disables the button and shows progress. */
  submitting?: boolean;
}

/** Only spaces count as empty too. */
const notBlank = (message: string) => (value: string) => value.trim() !== '' || message;

export function DevLoginForm({ onSubmit, error, submitting = false }: DevLoginFormProps) {
  const { control, handleSubmit } = useForm<DevLoginValues>({
    defaultValues: { email: '', password: '' },
  });

  return (
    <Paper sx={{ p: 3, maxWidth: 400, width: '100%' }}>
      <Typography component="h1" variant="h2">
        {devLoginFormText.title}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
        {devLoginFormText.hint}
      </Typography>
      <Box
        component="form"
        noValidate
        onSubmit={handleSubmit((values) => onSubmit(values))}
        sx={{ mt: 3 }}
      >
        <Stack spacing={2}>
          <Controller
            control={control}
            name="email"
            rules={{
              required: devLoginFormText.emailRequired,
              validate: notBlank(devLoginFormText.emailRequired),
            }}
            render={({ field, fieldState }) => (
              <TextInput
                label={devLoginFormText.email}
                autoComplete="username"
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            rules={{
              required: devLoginFormText.passwordRequired,
              validate: notBlank(devLoginFormText.passwordRequired),
            }}
            render={({ field, fieldState }) => (
              <TextInput
                label={devLoginFormText.password}
                type="password"
                autoComplete="current-password"
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={fieldState.error?.message}
              />
            )}
          />
          {error && <StateMessage tone="error" title={error} />}
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={submitting}
            startIcon={
              submitting ? (
                // Hidden so the button's name stays "Sign in"; the disabled button shows the wait.
                <Box component="span" aria-hidden="true" sx={{ display: 'inline-flex' }}>
                  <LoadingIndicator size="small" />
                </Box>
              ) : undefined
            }
          >
            {devLoginFormText.submit}
          </Button>
        </Stack>
      </Box>
    </Paper>
  );
}
