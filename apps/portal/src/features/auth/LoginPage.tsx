import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';

export function LoginPage() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => api.login(username, password),
    onSuccess: (session) => {
      setPassword('');
      if (session.authenticated) queryClient.setQueryData(['session'], session);
    },
  });
  const rejected = login.data?.authenticated === false;

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <span className="brand">Cyberfuel Cloud</span>
        <label className="field">
          Usuario
          <input
            autoComplete="username"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="field">
          Contraseña
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {(rejected || login.isError) && (
          <p className="notice notice-bad" role="alert">
            {rejected ? 'Usuario o contraseña incorrectos.' : login.error?.message}
          </p>
        )}
        <button type="submit" className="button button-primary" disabled={login.isPending}>
          Entrar
        </button>
      </form>
    </main>
  );
}
