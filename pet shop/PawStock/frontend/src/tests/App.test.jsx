import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import authReducer from '@/features/auth/authSlice';
import AppRoutes from '@/routes/AppRoutes';

function renderWithState(initialEntries = ['/login'], preloadedAuth = {}) {
  const testStore = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: null,
        permissions: [],
        businessSettings: null,
        isAuthenticated: false,
        initializing: false,
        loading: false,
        error: null,
        ...preloadedAuth,
      },
    },
  });

  return render(
    <Provider store={testStore}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </Provider>
  );
}

describe('PawStock Frontend Phase 1 Routing & Auth', () => {
  test('renders login form with email and password fields', () => {
    renderWithState(['/login']);
    expect(screen.getByText(/Sign in to PawStock/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter your password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });

  test('redirects unauthenticated users away from protected dashboard to login', () => {
    renderWithState(['/dashboard']);
    expect(screen.getByText(/Sign in to PawStock/i)).toBeInTheDocument();
  });

  test('renders sidebar navigation for authenticated super_admin user', () => {
    renderWithState(['/employees'], {
      isAuthenticated: true,
      user: { id: '1', name: 'Nadeesha Perera', email: 'owner@pawstock.lk', role: 'super_admin' },
      permissions: ['dashboard:view', 'employees:manage', 'settings:manage'],
    });
    expect(screen.getByText(/Employees & Access Control/i)).toBeInTheDocument();
    expect(screen.getByText(/Nadeesha Perera/i)).toBeInTheDocument();
  });
});
